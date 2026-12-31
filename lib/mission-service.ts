import {z} from 'zod';
import {daysApart} from '../app/activity';
import {kinds,newRow} from '../app/kinds';
import {required} from '../app/lines';
import {missionCats,missionDays,missionView,sendable,type Mission} from '../app/mission';
import {today,type Person,type Quote,type Visit} from '../app/model';
import type {Doc} from '../app/papers';
import {perCompany,perJob,photoId} from '../app/photos';
import {giga,lockOf,offers as usual,rightsOf,type Offers} from '../app/plans';
import {mayWrite} from '../app/roles';
import {digest} from '../app/seal';
import {stillOpen,weight} from '../db/queries';
import {fileReply} from './file-service';
import {firmOf,logoOf,speaksOf,type Firm} from './firm';
import {guarded,moved,sameSpace,type Identity} from './gate';
import {failed} from './journal';
import {placeOf,tooFast,type Account} from './login';
import type {Post} from './mail';
import {countUp,cutPasses,makePass,newToken,passOf,type Pass} from './pass';
import {guestPicture,here,imageReply,own,type Album} from './photo-service';
import {missionNews} from './public-letters';
import {closedAccount,error,fromApp,notAllowed,readBody,reply,spaceFor} from './requests';
import {trace} from './trace';

// Confier un travail à un confrère qui n'a pas de compte. Un lien lui donne de quoi le faire, sans un seul prix, jusqu'à une semaine après le jour prévu.
// Il accepte ou refuse, envoie ses photos, puis son compte rendu. Le travail de l'artisan, lui, ne change pas : c'est lui qui le termine.
type Db=Pick<D1Database,'prepare'|'batch'>;
type User=Pick<Account,'account'|'company'|'closed'|'role'|'sub'>;
type Tools={post:Post|null;background:(work:Promise<unknown>)=>void;store:Album|null;offers:Offers;now:number;day:string};
const id=z.string().guid(),token=z.string().max(64),oneDay=86_400_000,perDay=30,mostSent=24;
const inside=z.discriminatedUnion('action',[
  z.object({action:z.literal('make'),visit:id,mate:z.union([z.literal(''),id]),what:required(2000),things:kinds.errand.fields.things.schema,shots:z.array(id).max(12),docs:z.array(id).max(10),contact:z.boolean()}).strict(),
  z.object({action:z.enum(['link','cut']),mission:id}).strict()
]);
const outside=z.discriminatedUnion('action',[
  z.object({action:z.enum(['open','take','refuse']),token}).strict(),z.object({action:z.literal('done'),token,report:required(2000)}).strict(),
  z.object({action:z.literal('photo'),token,n:z.number().int().min(0).max(11)}).strict(),z.object({action:z.literal('paper'),token,id}).strict()
]);
// Ce qui peut partir se vérifie dans la même requête que l'écriture : les photos de ce travail, et les documents que « sendable » laisse passer.
const toDo="EXISTS (SELECT 1 FROM records v WHERE v.owner=? AND v.id=? AND v.kind='visit' AND json_extract(v.payload,'$.state') IN ('plan','actif'))";
const itsShots="(SELECT COUNT(DISTINCT s.value) FROM json_each(?) s JOIN records f ON f.owner=? AND f.id=s.value AND f.kind='photo' WHERE json_extract(f.payload,'$.visit')=?)=?";
const itsDocs="(SELECT COUNT(DISTINCT s.value) FROM json_each(?) s JOIN records d ON d.owner=? AND d.id=s.value AND d.kind='doc' WHERE d.client=? AND json_extract(d.payload,'$.visitId') IN ('',?) AND json_extract(d.payload,'$.hash')!='' AND json_extract(d.payload,'$.cat') IN ("+missionCats.map(c=>"'"+c+"'").join()+'))=?';
const setState="UPDATE records SET payload=json_set(payload,'$.state',?,'$.rev',revision+1),revision=revision+1 WHERE owner=? AND id=? AND kind='errand' AND json_extract(payload,'$.state') IN ";

export function missionRequest(request:Request,identity:Identity<User>,db:Db,{post=null,background=()=>{},store=null,pace,offers=usual,now=Date.now()}:{post?:Post|null;background?:(work:Promise<unknown>)=>void;store?:Album|null;pace?:Pick<RateLimit,'limit'>;offers?:Offers;now?:number}={}){
  return guarded('mission_failed','Le service est momentanément indisponible. Réessayez dans un instant.',async()=>{
    if(!fromApp(request))return error('Requête refusée.',403);
    const tools:Tools={post,background,store,offers,now,day:today(new Date(now))},{searchParams}=new URL(request.url);
    if(searchParams.has('t'))return picture(request,db,searchParams,tools);
    const data=await readBody(request,20_000,'Demande trop longue.');
    if(data instanceof Response)return data;
    if(data.value&&typeof data.value==='object'&&'token' in data.value){
      const open=outside.safeParse(data.value);
      if(!open.success)return error('Écrivez en quelques mots ce que vous avez fait.',422);
      // Une photo ou un plan ne compte pas dans la limite de débit : la page en ouvre plusieurs d'un coup, et le lien est déjà le bon.
      if(!['photo','paper'].includes(open.data.action)&&await tooFast(pace,await placeOf(request)))return error('Trop de demandes. Attendez une minute, puis réessayez.',429);
      return door(db,open.data,tools);
    }
    const user=await identity(),company=user?.company,parsed=inside.safeParse(data.value);
    if(!user)return error('Connexion requise.',401);
    if(!company||!await sameSpace(request,company))return moved();
    if(!parsed.success)return error('Écris ce que ton confrère doit faire, puis recommence.',422);
    if(!mayWrite(user.role,'errand'))return notAllowed();
    return manage(request,db,parsed.data,{...user,company},tools);
  });
}

async function manage(request:Request,db:Db,order:z.infer<typeof inside>,user:User&{company:string},{offers,now,day}:Tools){
  const {company}=user;
  // Couper reste possible sur un compte fermé ou une formule finie : c'est une protection.
  if(order.action==='cut'){
    const [done]=await db.batch([db.prepare(setState+"('envoye','pris','refuse','rendu')").bind('coupe',company,order.mission),cutPasses(db,company,'mission',order.mission)]);
    return done.meta.changes?reply({}):error('Ce lien est déjà coupé. Actualise les données.',409);
  }
  if(user.closed)return closedAccount();
  const lock=lockOf(rightsOf(user.sub,now,offers),'mission');
  if(lock)return error(lock,402);
  if(await countUp(db,'missions:'+await spaceFor(company),oneDay,now)>perDay)return error('Tu as déjà préparé '+perDay+' liens aujourd’hui. Réessaie demain.',429);
  const again=order.action==='link'?await db.prepare("SELECT client,payload FROM records WHERE owner=? AND id=? AND kind='errand'").bind(company,order.mission).first<{client:string;payload:string}>():null;
  if(order.action==='link'&&(!again||!['envoye','pris','rendu'].includes((JSON.parse(again.payload) as Mission).state)))return error('Cet ordre de mission ne sert plus. Prépares-en un autre.',409);
  const visitId=order.action==='make'?order.visit:again!.client,kept=await db.prepare("SELECT payload FROM records WHERE owner=? AND id=? AND kind='visit'").bind(company,visitId).first<{payload:string}>(),v=kept&&JSON.parse(kept.payload) as Visit;
  const late=()=>error('Ce travail est terminé, annulé ou n’existe plus. Actualise les données.',422);
  if(!v)return late();
  const secret=newToken(),pass={id:await digest(secret),company,kind:'mission' as const,parent:'errand',days:Math.max(0,daysApart(v.date,day))+missionDays,now};
  if(order.action!=='make'){
    const [,made]=await db.batch([cutPasses(db,company,'mission',order.mission),makePass(db,{...pass,target:order.mission})]);
    return made.meta.changes?reply({token:secret,id:order.mission}):late();
  }
  if(v.state!=='plan'&&v.state!=='actif')return late();
  const {mate:mateId,what,things,shots,docs,contact}=order,row:Mission={...newRow('errand',{visitId,mateId,what,things,shots,docs,contact,date:day}),rev:1};
  const [made]=await db.batch([
    db.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'errand',?,1,? WHERE "+[stillOpen,toDo,itsShots,itsDocs].join(' AND ')).bind(company,row.id,visitId,JSON.stringify(row),company,company,visitId,JSON.stringify(shots.map(photoId)),company,visitId,shots.length,JSON.stringify(docs),company,v.clientId,visitId,docs.length),
    trace(db,request,user,'mission',now),
    makePass(db,{...pass,target:row.id})
  ]);
  return made.meta.changes?reply({token:secret,id:row.id}):error('Une photo ou un document choisi n’est plus celui de ce travail. Actualise les données.',422);
}

type Found={pass:Pass;mission:Mission;visit:Visit;person:Person;quote?:Quote;mate:string;shop:Firm};
// Le lien, ce qu'il montre, et l'entreprise. Rien quand il est coupé, périmé, ou que le travail est annulé.
async function find(db:Db,secret:string|null,{offers,now}:Pick<Tools,'offers'|'now'>):Promise<Found|null>{
  const pass=await passOf(db,'mission',secret,now),row=pass&&await db.prepare("SELECT m.payload AS mission,v.payload AS visit,p.payload AS person,q.payload AS quote,k.payload AS mate FROM records m JOIN records v ON v.owner=m.owner AND v.id=m.client AND v.kind='visit' JOIN records p ON p.owner=v.owner AND p.id=v.client AND p.kind='person' LEFT JOIN records q ON q.owner=v.owner AND q.id=json_extract(v.payload,'$.quote') AND q.kind='quote' LEFT JOIN records k ON k.owner=m.owner AND k.id=json_extract(m.payload,'$.mateId') AND k.kind='mate' WHERE m.owner=? AND m.id=? AND m.kind='errand'")
    .bind(pass.company,pass.target).first<{mission:string;visit:string;person:string;quote:string|null;mate:string|null}>(),shop=row&&await firmOf(db,pass.company);
  if(!pass||!row||!shop||shop.closed||lockOf(rightsOf(shop.sub,now,offers),'mission'))return null;
  const mission=JSON.parse(row.mission) as Mission,visit=JSON.parse(row.visit) as Visit;
  if(mission.state==='coupe'||visit.state==='annule')return null;
  return {pass,mission,visit,person:JSON.parse(row.person) as Person,...(row.quote&&{quote:JSON.parse(row.quote) as Quote}),mate:row.mate?(JSON.parse(row.mate) as {label:string}).label:'Ton confrère',shop};
}
const gone=()=>error('Ce lien ne sert plus. Demandez à votre confrère de vous en envoyer un autre.',404);
async function door(db:Db,order:z.infer<typeof outside>,tools:Tools){
  const {post,background,store,day,now,offers}=tools,found=await find(db,order.token,tools);
  if(!found)return gone();
  const {pass,visit,person,quote,mate,shop}=found,{company:owner}=pass;let {mission}=found;
  // Les photos données, dans leur ordre : une photo effacée depuis ne laisse pas de trou.
  const shots=async()=>{
    if(!store||!mission.shots.length)return [];
    const {results}=await db.prepare("SELECT id FROM records WHERE owner=? AND kind='photo' AND id IN (SELECT value FROM json_each(?)) AND json_extract(payload,'$.visit')=?").bind(owner,JSON.stringify(mission.shots.map(photoId)),visit.id).all<{id:string}>(),there=new Set(results.map(r=>r.id));
    return mission.shots.filter(s=>there.has(photoId(s)));
  };
  const papers=async()=>{
    if(!store||!mission.docs.length)return [];
    const {results}=await db.prepare("SELECT payload FROM records WHERE owner=? AND kind='doc' AND id IN (SELECT value FROM json_each(?))").bind(owner,JSON.stringify(mission.docs)).all<{payload:string}>(),all=results.map(r=>JSON.parse(r.payload) as Doc);
    return mission.docs.flatMap(one=>all.filter(d=>d.id===one&&sendable(d,visit)));
  };
  if(order.action==='photo'){const shot=(await shots())[order.n];return shot&&await imageReply(store!,owner+'/'+shot)||error('Photo introuvable.',404)}
  if(order.action==='paper'){const paper=(await papers()).find(d=>d.id===order.id);return paper&&await fileReply(store!,owner,paper,null)||error('Document introuvable.',404)}
  if(order.action!=='open'&&!(order.action==='take'&&mission.state==='pris')){
    const {action}=order,next=action==='take'?'pris':action==='refuse'?'refuse':'rendu',from=action==='done'?'pris':'envoye',seen={state:next,...(action==='done'?{done:day,report:order.report}:{answered:day})} as Partial<Mission>;
    if(mission.state!==from)return error(action==='done'&&mission.state==='envoye'?'Acceptez d’abord le travail.':'Vous avez déjà répondu à cette demande.',409);
    const done=await db.prepare("UPDATE records SET payload=json_patch(payload,json_set(?,'$.rev',revision+1)),revision=revision+1 WHERE owner=? AND id=? AND kind='errand' AND json_extract(payload,'$.state')=?").bind(JSON.stringify(seen),owner,mission.id,from).run();
    if(!done.meta.changes)return error('Cette demande a changé. Rouvrez le lien.',409);
    mission={...mission,...seen};
    if(post)background(Promise.all(shop.bosses.map(to=>post(to,missionNews(mate,next,visit.label,action==='done'?order.report:'')).catch(()=>false).then(sent=>{if(!sent)failed('guest_mail_failed')}))));
  }
  const {company}=shop,taken=store?(await db.prepare('SELECT '+here+' AS here').bind(owner,visit.id).first<{here:number}>())!.here:perJob;
  return reply({...missionView({mission,visit,person,quote,company,logo:await logoOf(db,owner,company.logo),papers:await papers(),photos:(await shots()).length,room:Math.max(0,perJob-taken),until:today(new Date(pass.expires))}),...await speaksOf(db,shop,owner,{now,offers})});
}

// Une photo du confrère. Elle rejoint celles du travail, à « Après », avec l'heure du serveur.
async function picture(request:Request,db:Db,params:URLSearchParams,tools:Tools){
  const {store,offers,now}=tools,photo=params.get('id')??'',cut=Number(params.get('mini')),none=()=>error('Cette photo ne peut plus être ajoutée.',404);
  if(!store||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(photo)||!Number.isInteger(cut)||cut<1)return none();
  const found=await find(db,params.get('t'),tools);
  if(!found)return none();
  const {pass:{company:owner},mission,visit,shop}=found,said=(sent:number,room:number)=>reply({sent,room:Math.max(0,room)});
  if(mission.state!=='pris'&&mission.state!=='rendu')return error('Acceptez d’abord le travail.',409);
  const count=async()=>(await db.prepare('SELECT '+here+' AS here').bind(owner,visit.id).first<{here:number}>())!.here,before=await count();
  // La réponse d'un premier envoi s'est perdue : la photo est déjà là.
  if(mission.sent.includes(photo))return said(mission.sent.length,perJob-before);
  const full=()=>error('Ce travail a déjà ses '+perJob+' photos. Envoyez les autres directement à votre confrère.',422);
  if(before>=perJob)return full();
  const put=await guestPicture(request,db,store,{owner,id:photo,cut,now,late:'Trop de photos sont arrivées aujourd’hui. Réessayez demain.'});
  if(put instanceof Response)return put;
  const at=new Date(now).toISOString(),most=rightsOf(shop.sub,now,offers).limits.storage*giga;
  const [made]=await db.batch([
    db.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'photo',NULL,1,? WHERE "+stillOpen+" AND EXISTS (SELECT 1 FROM records m JOIN records v ON v.owner=m.owner AND v.id=m.client WHERE m.owner=? AND m.id=? AND m.kind='errand' AND json_extract(m.payload,'$.state') IN ('pris','rendu') AND json_array_length(m.payload,'$.sent')<? AND json_extract(v.payload,'$.state')!='annule') AND "+here+'<? AND '+own+'<? AND '+weight+'+?<=? ON CONFLICT(owner,id) DO NOTHING')
      .bind(owner,photoId(photo),JSON.stringify({kind:'photo',id:photoId(photo),visit:visit.id,when:'after',at,got:at,...put}),owner,owner,mission.id,mostSent,owner,visit.id,perJob,owner,perCompany,owner,put.size,most),
    db.prepare("UPDATE records SET payload=json_set(json_insert(payload,'$.sent[#]',?),'$.rev',revision+1),revision=revision+1 WHERE owner=? AND id=? AND kind='errand' AND changes()>0").bind(photo,owner,mission.id)
  ]);
  if(made.meta.changes)return said(mission.sent.length+1,perJob-before-1);
  return await count()>=perJob?full():error('Votre confrère n’a plus de place pour des photos. Envoyez-les-lui directement.',422);
}
