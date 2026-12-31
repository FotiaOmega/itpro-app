import {z} from 'zod';
import {newCompany,type Company} from '../app/company';
import {motives,newRow,type Row} from '../app/kinds';
import {today,type Person,type Visit} from '../app/model';
import {parisTime} from '../app/paris';
import {offers as usual,lockOf,rightsOf,type Offers} from '../app/plans';
import {linkDays,spokenHours} from '../app/portal';
import {may,mayRead,mayWrite} from '../app/roles';
import {digest} from '../app/seal';
import {reviewLinkDays} from '../app/site';
import {stillOpen} from '../db/queries';
import {admit,guarded,moved,sameSpace,type Identity} from './gate';
import {answerLetter,feedLetter} from './guest-letters';
import {failed} from './journal';
import {newCode,type Account} from './login';
import type {Letter,Post} from './mail';
import {hiddenLetter} from './public-letters';
import {countUp,cutPasses,fewPasses,makePass,newToken} from './pass';
import {closedAccount,error,notAllowed,reply,spaceFor} from './requests';
import {trace} from './trace';

// Les accès que l'artisan donne à ses clients. Il envoie lui-même le lien : ce service le fabrique, le compte et le coupe.
type Db=Pick<D1Database,'prepare'|'batch'>;
const id=z.string().guid(),oneDay=86_400_000,perDay=100,mailsPerDay=60;
type Motive=Exclude<keyof typeof motives,''>;
const orders=z.discriminatedUnion('action',[
  z.object({action:z.literal('see')}).strict(),
  // « spoken » : le code se donne de vive voix, à un client sans adresse e-mail.
  z.object({action:z.literal('link'),client:id,spoken:z.boolean().default(false)}).strict(),
  z.object({action:z.literal('cut'),client:id}).strict(),
  // Un mot de l'artisan, et une nouvelle du chantier : c'est lui qui appuie, et l'e-mail part alors à son client.
  z.object({action:z.literal('answer'),client:id,text:z.string().trim().min(1).max(2000)}).strict(),
  z.object({action:z.literal('tell'),feed:id}).strict(),
  // Inviter à donner un avis, et en retirer un pour un motif de la liste : son auteur est prévenu.
  z.object({action:z.literal('review'),visit:id}).strict(),
  z.object({action:z.literal('hide'),review:id,motive:z.enum(Object.keys(motives).filter(m=>m) as [Motive,...Motive[]])}).strict()
]);
export type Door={client:string;links:number;until:number;seen:number};

export function portalRequest(request:Request,identity:Identity<Account>,db:Db,{post=null,offers=usual,now=Date.now()}:{post?:Post|null;offers?:Offers;now?:number}={}){
  return guarded('portal_failed','L’espace client est momentanément indisponible. Réessaie dans un instant.',async()=>{
    const asked=await admit(request,identity);
    if(asked instanceof Response)return asked;
    const {user}=asked,parsed=orders.safeParse(asked.value);
    if(!parsed.success)return error('Vérifie les champs du formulaire.',422);
    if(!await sameSpace(request,user.company))return moved();
    const order=parsed.data,company=user.company!;
    const office=mayRead(user.role,'ask')&&mayWrite(user.role,'person');
    // Une nouvelle s'annonce aussi par qui travaille sur le chantier. Le reste est au bureau.
    if(!(order.action==='tell'?mayWrite(user.role,'feed'):office))return notAllowed();
    // Les clients qui ont un lien valable, ou un navigateur déjà reconnu, avec leur dernière visite.
    const see=async()=>{
      const [links,visits]=await db.batch<{client:string;links:number;until:number;seen:number}>([
        db.prepare("SELECT target AS client,COUNT(*) AS links,MAX(expires) AS until FROM passes WHERE company=? AND kind='client' AND expires>? GROUP BY target").bind(company,now),
        db.prepare('SELECT client,MAX(expires) AS until,MAX(seen) AS seen FROM guests WHERE company=? AND checked IS NOT NULL AND expires>? GROUP BY client').bind(company,now)
      ]);
      const doors=new Map<string,Door>(links.results.map(({client,links:n,until})=>[client,{client,links:n,until,seen:0}]));
      for(const {client,until,seen} of visits.results){const door=doors.get(client);doors.set(client,door?{...door,until:Math.max(door.until,until),seen}:{client,links:0,until,seen})}
      return reply({doors:[...doors.values()].sort((a,b)=>b.seen-a.seen||b.until-a.until)});
    };
    if(order.action==='see')return see();
    if(order.action==='cut'){
      await db.batch([
        db.prepare('DELETE FROM guests WHERE company=? AND client=?').bind(company,order.client),
        cutPasses(db,company,'client',order.client),trace(db,request,user,'portalCut',now,true)
      ]);
      return see();
    }
    if(user.closed)return closedAccount();
    const lock=lockOf(rightsOf(user.sub,now,offers),order.action==='review'||order.action==='hide'?'site':'portal');
    if(lock)return error(lock,402);
    if(order.action==='hide')return hide(db,request,order,{user,company,post,now});
    if(order.action==='answer'||order.action==='tell')return write(db,order,{user,company,post,now,offers});
    if(await countUp(db,'liens:'+await spaceFor(company),oneDay,now)>perDay)return error('Tu as déjà fait '+perDay+' liens aujourd’hui. Réessaie demain.',429);
    const token=newToken();
    if(order.action==='review'){
      // Un lien par travail terminé. Il sert deux mois, et le client peut corriger son avis pendant ce temps.
      const [made]=await db.batch([
        db.prepare("INSERT INTO passes (id,company,kind,target,payload,proof,tries,created,expires) SELECT ?,?,'review',?,'{}','',0,?,? WHERE EXISTS (SELECT 1 FROM records WHERE owner=? AND id=? AND kind='visit' AND json_extract(payload,'$.state')='fini')").bind(await digest(token),company,order.visit,now,now+reviewLinkDays*oneDay,company,order.visit),
        fewPasses(db,company,'review',order.visit)
      ]);
      return made.meta.changes?reply({token}):error('Termine d’abord ce travail, puis demande son avis à ton client.',422);
    }
    const code=order.spoken?newCode():'';
    const [made]=await db.batch([
      makePass(db,{id:await digest(token),company,kind:'client',target:order.client,parent:'person',days:linkDays,now,
        ...(code&&{proof:await digest(token+':'+code),tries:5,payload:{spoken:now+spokenHours*3_600_000}})}),
      trace(db,request,user,'portalLink',now),
      fewPasses(db,company,'client',order.client)
    ]);
    return made.meta.changes?reply({token,...(code&&{code})}):error('Cette fiche client n’existe plus. Actualise les données.',422);
  });
}

type Word=Extract<z.infer<typeof orders>,{action:'answer'|'tell'}>;
async function write(db:Db,order:Word,{user,company,post,now,offers}:{user:Account;company:string;post:Post|null;now:number;offers:Offers}){
  const {results}=await db.prepare(order.action==='answer'?"SELECT payload FROM records WHERE owner=?1 AND id=?2 AND kind='person'"
    // La nouvelle, son travail, puis son client.
    :"SELECT f.payload AS payload,v.payload AS job,p.payload AS person FROM records f JOIN records v ON v.owner=f.owner AND v.id=f.client AND v.kind='visit' JOIN records p ON p.owner=v.owner AND p.id=v.client AND p.kind='person' WHERE f.owner=?1 AND f.id=?2 AND f.kind='feed'")
    .bind(company,order.action==='answer'?order.client:order.feed).all<{payload:string;job:string;person:string}>(),[found]=results;
  if(!found)return error('Cette fiche n’existe plus. Actualise les données.',422);
  const firm={...newCompany(),...JSON.parse((await db.prepare('SELECT payload FROM companies WHERE id=?').bind(company).first<{payload:string}>())!.payload)} as Company;
  // La langue notée sur la fiche, si l'entreprise la propose encore et que sa formule la contient.
  const spoken=lockOf(rightsOf(user.sub,now,offers),'languages')?[]:firm.tongues,tongueOf=({lang}:Person)=>lang&&spoken.includes(lang)?lang:'';
  const mail=async(to:string,letter:Letter)=>{const sent=!!post&&!!to&&await post(to,letter).catch(()=>false);if(post&&to&&!sent)failed('guest_mail_failed');return sent};
  // Ces e-mails partagent leur réserve avec les codes de connexion : leur nombre est compté.
  const room=async()=>await countUp(db,'mots-client:'+await spaceFor(company),oneDay,now)<=mailsPerDay;
  if(order.action==='tell'){
    const job=JSON.parse(found.job) as Visit,person=JSON.parse(found.person) as Person,news=JSON.parse(found.payload) as Row<'feed'>;
    if(!may(user.role,'everything')&&!job.who?.includes(user.account))return notAllowed();
    if(!person.email)return reply({sent:false});
    return await room()?reply({sent:await mail(person.email,feedLetter(firm,job.label,news.text,tongueOf(person)))}):error('Tu as déjà envoyé '+mailsPerDay+' e-mails à tes clients aujourd’hui. La nouvelle se lit quand même dans son espace.',429);
  }
  const person=JSON.parse(found.payload) as Person,at=new Date(now).toISOString(),day=today(new Date(now));
  const row:Row<'ask'>={...newRow('ask',{clientId:order.client,from:'nous',text:order.text,date:day,time:parisTime(at),done:day,at,who:user.account}),rev:1};
  const [kept]=await db.batch([
    db.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'ask',?,1,? WHERE "+stillOpen).bind(company,row.id,order.client,JSON.stringify(row),company),
    // Répondre traite les messages en attente. Une demande de rendez-vous attend encore sa date.
    db.prepare("UPDATE records SET payload=json_set(payload,'$.done',?,'$.rev',revision+1),revision=revision+1 WHERE owner=? AND client=? AND kind='ask' AND json_extract(payload,'$.about')='message' AND json_extract(payload,'$.done')='' AND changes()>0").bind(day,company,order.client)
  ]);
  if(!kept.meta.changes)return closedAccount();
  return reply({sent:!!person.email&&await room()&&await mail(person.email,answerLetter(firm,order.text,tongueOf(person)))});
}

// Un avis retiré quitte le site tout de suite. Le motif reste écrit, et le site dit combien d'avis ont été retirés.
async function hide(db:Db,request:Request,{review,motive}:Extract<z.infer<typeof orders>,{action:'hide'}>,{user,company,post,now}:{user:Account;company:string;post:Post|null;now:number}){
  const found=await db.prepare("SELECT p.payload AS person,c.payload AS firm FROM records r JOIN records p ON p.owner=r.owner AND p.id=r.client AND p.kind='person' JOIN companies c ON c.id=r.owner WHERE r.owner=? AND r.id=? AND r.kind='review' AND json_extract(r.payload,'$.motive')=''").bind(company,review).first<{person:string;firm:string}>();
  if(!found)return error('Cet avis est déjà retiré, ou n’existe plus. Actualise les données.',422);
  // Son auteur a changé d'avis : ses mots et son nom s'effacent aussi de la fiche.
  const [done]=await db.batch([
    db.prepare("UPDATE records SET payload=json_set(payload,'$.motive',?,'$.removed',?,"+(motive==='auteur'?"'$.text','','$.name','',":'')+"'$.rev',revision+1),revision=revision+1 WHERE owner=? AND id=? AND kind='review' AND json_extract(payload,'$.motive')='' AND "+stillOpen).bind(motive,today(new Date(now)),company,review,company),
    trace(db,request,user,'reviewHidden',now)
  ]);
  if(!done.meta.changes)return closedAccount();
  const {email}=JSON.parse(found.person) as Person,sent=!!post&&!!email&&await post(email,hiddenLetter({...newCompany(),...JSON.parse(found.firm)},motive)).catch(()=>false);
  return reply({sent});
}
