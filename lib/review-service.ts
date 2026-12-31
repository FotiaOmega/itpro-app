import {z} from 'zod';
import {newRow,type Row} from '../app/kinds';
import {required,text} from '../app/lines';
import {today,type Person,type Visit} from '../app/model';
import {lockOf,offers as usual,rightsOf,type Offers} from '../app/plans';
import {digest} from '../app/seal';
import {askPath,sponsorLinkDays} from '../app/site';
import {stillOpen} from '../db/queries';
import {firmOf,logoOf,speaksOf,type Firm} from './firm';
import {guarded} from './gate';
import {failed} from './journal';
import {placeOf,tooFast} from './login';
import type {Letter,Post} from './mail';
import {countUp,newToken,passOf} from './pass';
import {reviewNews,sponsorLetter} from './public-letters';
import {error,fromApp,readBody,reply,spaceFor} from './requests';

// L'avis d'un client. Il vient d'un travail terminé et d'un lien personnel, ou de l'espace du client : c'est ce qui le rend vérifiable.
// Un avis paraît tel quel, bon ou mauvais. L'artisan ne le choisit pas et ne le corrige pas.
type Db=Pick<D1Database,'prepare'|'batch'>;
const oneDay=86_400_000,newsPerDay=10,mailsPerDay=60,token=z.string().max(64);
export const words=z.object({stars:z.number().int().min(1).max(5),text:text(1500),name:required(60)});
export type Words=z.infer<typeof words>;
const orders=z.discriminatedUnion('action',[z.object({action:z.literal('open'),token}).strict(),words.extend({action:z.literal('give'),token}).strict()]);
const gone=()=>error('Ce lien n’est plus valable. Demandez-en un nouveau à l’entreprise.',404);
const theirs="kind='review' AND json_extract(payload,'$.visitId')=? AND json_extract(payload,'$.restored')=''";

type Options={post:Post|null;background:(work:Promise<unknown>)=>void;pace?:Pick<RateLimit,'limit'>;offers?:Offers;now?:number};
export function reviewRequest(request:Request,db:Db,{post,background,pace,offers=usual,now=Date.now()}:Options){
  return guarded('review_failed','Le service est momentanément indisponible. Réessayez dans un instant.',async()=>{
    if(!fromApp(request))return error('Requête refusée.',403);
    const data=await readBody(request,10_000,'Votre avis est trop long.');
    if(data instanceof Response)return data;
    const parsed=orders.safeParse(data.value);
    if(!parsed.success)return error('Choisissez une note et écrivez votre nom, puis réessayez.',422);
    if(await tooFast(pace,await placeOf(request)))return error('Trop de demandes. Attendez une minute, puis réessayez.',429);
    const order=parsed.data,pass=await passOf(db,'review',order.token,now),shop=pass&&await firmOf(db,pass.company);
    const row=pass&&await db.prepare("SELECT payload FROM records WHERE owner=? AND id=? AND kind='visit'").bind(pass.company,pass.target).first<{payload:string}>();
    if(!pass||!shop||!row||shop.closed||lockOf(rightsOf(shop.sub,now,offers),'site'))return gone();
    const job=JSON.parse(row.payload) as Visit;
    if(order.action==='give'){
      const refused=await giveReview(request,db,{owner:pass.company,shop,job,said:order,post,background,now});
      if(refused)return refused;
    }
    const mine=await db.prepare('SELECT payload FROM records WHERE owner=? AND '+theirs).bind(pass.company,job.id).first<{payload:string}>(),review=mine&&JSON.parse(mine.payload) as Row<'review'>,{company}=shop;
    return reply({...await speaksOf(db,shop,pass.company,{now,offers},job.clientId),firm:{name:company.name,phone:company.phone,tint:company.tint,logo:await logoOf(db,pass.company,company.logo)},job:{label:job.label,date:job.date},review:review&&{stars:review.stars,text:review.text,name:review.name,hidden:!!review.motive}});
  });
}

// Écrit l'avis d'un travail, ou le remplace : un seul par travail. Rend un refus, ou rien quand c'est fait.
export async function giveReview(request:Request,db:Db,{owner,shop,job,said,post,background,now}:{owner:string;shop:Firm;job:Visit;said:Words;post:Post|null;background:(work:Promise<unknown>)=>void;now:number}):Promise<Response|null>{
  if(job.state!=='fini')return error('Vous pourrez donner votre avis une fois le travail terminé.',422);
  const {stars,text:message,name}=said,day=today(new Date(now)),at=new Date(now).toISOString();
  const row:Row<'review'>={...newRow('review',{clientId:job.clientId,visitId:job.id,stars,text:message,name,date:job.date,at}),rev:1};
  const [made,changed]=await db.batch([
    db.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'review',?,1,? WHERE "+stillOpen+" AND EXISTS (SELECT 1 FROM records v WHERE v.owner=? AND v.id=? AND v.kind='visit' AND v.client=?) AND NOT EXISTS (SELECT 1 FROM records WHERE owner=? AND "+theirs+')')
      .bind(owner,row.id,job.clientId,JSON.stringify(row),owner,owner,job.id,job.clientId,owner,job.id),
    // La note passe par « json » : liée telle quelle, SQLite l'écrirait « 4.0 » et la fiche ne se reconnaîtrait plus.
    // Un avis déjà donné se corrige : la date du changement s'affiche. Un avis retiré ne revient pas par là.
    db.prepare("UPDATE records SET payload=json_set(payload,'$.stars',json(?),'$.text',?,'$.name',?,'$.edited',?,'$.rev',revision+1),revision=revision+1 WHERE changes()=0 AND owner=? AND "+theirs+" AND json_extract(payload,'$.motive')='' AND "+stillOpen).bind(String(stars),message,name,day,owner,job.id,owner)
  ]);
  if(!made.meta.changes&&!changed.meta.changes)return error('Cet avis ne peut plus être modifié. Écrivez à l’entreprise.',409);
  const send=(to:string,letter:Letter)=>(post?post(to,letter):Promise.resolve(false)).catch(()=>false).then(sent=>{if(!sent)failed('guest_mail_failed');return sent}),space=await spaceFor(owner);
  const found=await db.prepare("SELECT payload FROM records WHERE owner=? AND id=? AND kind='person'").bind(owner,job.clientId).first<{payload:string}>(),person=found&&JSON.parse(found.payload) as Person;
  if(await countUp(db,'nouvelles:'+space,oneDay,now)<=newsPerDay)background(Promise.all(shop.bosses.map(to=>send(to,reviewNews(person?.name??name,stars,message,!made.meta.changes)))));
  await thank(request,db,{owner,shop,person,stars,send,background,space,now});
  return null;
}
// Le lien de parrainage : après l'avis, une seule fois par client, et jamais à qui ne veut plus de messages. Il n'est annoncé nulle part avant.
async function thank(request:Request,db:Db,{owner,shop,person,stars,send,background,space,now}:{owner:string;shop:Firm;person:Person|null;stars:number;send:(to:string,letter:Letter)=>Promise<boolean>;background:(work:Promise<unknown>)=>void;space:string;now:number}){
  const {referral}=shop.company;
  if(!referral.on||stars<4||!person?.email||person.quiet)return;
  const page=await db.prepare('SELECT slug FROM sites WHERE company=? AND (site=1 OR card=1)').bind(owner).first<{slug:string}>();
  if(!page||await countUp(db,'mots-client:'+space,oneDay,now)>mailsPerDay)return;
  const secret=newToken(),made=await db.prepare("INSERT INTO passes (id,company,kind,target,payload,proof,tries,created,expires) SELECT ?,?,'sponsor',?,'{}','',0,?,? WHERE NOT EXISTS (SELECT 1 FROM passes WHERE company=? AND kind='sponsor' AND target=?)")
    .bind(await digest(secret),owner,person.id,now,now+sponsorLinkDays*oneDay,owner,person.id).run();
  if(made.meta.changes)background(send(person.email,sponsorLetter(shop.company,referral.gift,new URL(request.url).origin+askPath+'?a='+page.slug+'&p='+secret)));
}
