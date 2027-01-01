import {z} from 'zod';
import {siteOf} from '../app/activity';
import {activeModules,type Company} from '../app/company';
import {codeOf,domainOf,type DomainSeen} from '../app/domain';
import {postal} from '../app/facturx';
import {today,type Person,type Quote,type Visit} from '../app/model';
import type {Row} from '../app/kinds';
import {maxPhoto} from '../app/photos';
import {lockOf,offers as usual,rightsOf,type Counter,type Offers,type Rights} from '../app/plans';
import {proposalFacts,proposedOf,proposeRole} from '../app/proposal';
import {paperOf,readRole} from '../app/reading';
import {may,mayWrite} from '../app/roles';
import {linkedIds,serviceIds,services as known,type Opened,type ServiceId} from '../app/services';
import {mobileOf,mostParts,plainSms,senderOf,smsParts} from '../app/sms';
import {mostStops} from '../app/tour';
import {trades} from '../app/trades';
import {factsOf,taskIds,tasks} from '../app/writing';
import {stillOpen} from '../db/queries';
import {admit,guarded,moved,sameSpace,type Identity} from './gate';
import {failed} from './journal';
import {cleanJpeg} from './jpeg';
import type {Account} from './login';
import {spend,unspend} from './plan-service';
import {readPrices} from './price-service';
import {arrival,arrivals,billState,sendBill} from './flows';
import {flowId} from './platform';
import {closedAccount,error,hasty,notAllowed,reply,rushed} from './requests';
import type {Registry} from './domains';
import type {Address,Mapper} from './map';
import type {Services} from './services';
import {trace} from './trace';
import {countVolume} from './volume';

// Ce qui part chez un prestataire extérieur : un SMS, une proposition de texte, une publication, une lettre recommandée électronique.
// L'ordre des contrôles ne change pas : le service existe, la personne en a le droit, la formule le contient, la fiche est la sienne, le quota suffit. Alors seulement, quelque chose part.
type Db=Pick<D1Database,'prepare'|'batch'>;
type User=Pick<Account,'account'|'email'|'company'|'closed'|'role'|'sub'>;
const id=z.string().guid(),biggest=3_000_000;
const orders=z.discriminatedUnion('do',[
 z.object({do:z.literal('voir')}).strict(),
 z.object({do:z.literal('relier'),service:z.enum(linkedIds as [ServiceId,...ServiceId[]]),account:z.string().trim().max(120)}).strict(),
 z.object({do:z.literal('sms'),client:id,phone:z.string().max(35),text:z.string().trim().min(1).max(1000)}).strict(),
 z.object({do:z.literal('texte'),task:z.enum(taskIds),facts:z.string().trim().min(3).max(3000)}).strict(),
 z.object({do:z.literal('lire'),image:z.string().min(1).max(4*Math.ceil(maxPhoto/3)+8)}).strict(),
 z.object({do:z.literal('lignes'),about:z.string().trim().min(3).max(2000)}).strict(),
 z.object({do:z.literal('google'),text:z.string().trim().min(10).max(1500)}).strict(),
 z.object({do:z.literal('lettre'),dispute:id,rev:z.number().int().min(1),first:z.string().trim().max(60),last:z.string().trim().max(60),company:z.string().trim().max(120),agreed:z.boolean(),file:z.string().max(4*Math.ceil(biggest/3)+8)}).strict(),
 z.object({do:z.literal('suivi'),dispute:id}).strict(),
 z.object({do:z.literal('facture'),bill:z.string().min(1).max(36)}).strict(),
 z.object({do:z.literal('etat'),bill:z.string().min(1).max(36)}).strict(),
 z.object({do:z.literal('recues')}).strict(),
 z.object({do:z.literal('recue'),flow:z.string().regex(flowId)}).strict(),
 z.object({do:z.literal('lieux'),visits:z.array(id).min(1).max(mostStops)}).strict(),
 z.object({do:z.literal('trajet'),points:z.array(z.tuple([z.number().min(-90).max(90),z.number().min(-180).max(180)])).min(2).max(mostStops+2)}).strict(),
 z.object({do:z.literal('prix')}).strict(),
 z.object({do:z.literal('domaine'),name:z.string().max(200)}).strict(),z.object({do:z.literal('domaine-voir')}).strict(),z.object({do:z.literal('domaine-retrait')}).strict()
]);
const shapes:Partial<Record<ServiceId,RegExp>>={google:/^accounts\/\d+\/locations\/\d+$/,lettre:/^\d{1,12}$/,facture:/^[\w.:-]{1,64}$/};
const needs={sms:'sms',texte:'texte',lire:'lecture',lignes:'devis',google:'google',lettre:'lettre',suivi:'lettre',facture:'facture',etat:'facture',recues:'facture',recue:'facture',lieux:'carte',trajet:'carte',prix:'prix',domaine:'domaine','domaine-voir':'domaine','domaine-retrait':'domaine'} as const;
const closed=()=>error('Cette fonction n’est pas ouverte.',404);
type Dispute=Row<'dispute'>;

export function outsideRequest(request:Request,identity:Identity<User>,db:Db,{services={},offers=usual,now=Date.now(),pace}:{services?:Services;offers?:Offers;now?:number;pace?:Pick<RateLimit,'limit'>}={}){
 return guarded('outside_failed','Ce service ne répond pas. Rien n’est parti\u00a0: réessaie dans un instant.',async()=>{
  const asked=await admit(request,identity,{most:4*Math.ceil(biggest/3)+2_000});
  if(asked instanceof Response)return asked;
  const {user:{account,email,company:owner,role,sub,closed:shut},value}=asked,parsed=orders.safeParse(value),day=today(new Date(now));
  if(!owner||!await sameSpace(request,owner))return moved();
  if(!parsed.success)return error('Vérifie les champs du formulaire.',422);
  const order=parsed.data,office=may(role,'everything');
  if(!Object.keys(services).length)return closed();
  if(order.do==='voir'){
   const {results}=await db.prepare('SELECT service,account FROM links WHERE company=?').bind(owner).all<{service:ServiceId;account:string}>(),{results:used}=await db.prepare('SELECT kind,count FROM usage WHERE company=? AND month=?').bind(owner,day.slice(0,7)).all<{kind:string;count:number}>();
   return office?reply({links:Object.fromEntries(results.map(({service,account})=>[service,account])),used:Object.fromEntries(used.map(({kind,count})=>[kind,count]))}):notAllowed();
  }
  if(shut)return closedAccount();
  if(order.do==='relier'){
   if(!may(role,'plan'))return notAllowed();
   if(!services[order.service])return closed();
   if(order.account&&!shapes[order.service]?.test(order.account))return error('Ce numéro de compte ne se lit pas. Recopie-le depuis le site du prestataire.',422);
   // L'adresse de connexion est vérifiée à chaque entrée : elle prouve que ce compte est le sien. Sans cela, ses lettres partiraient au nom et aux frais d'un autre.
   if(order.account&&order.service==='lettre'&&!await services.lettre!.owns(order.account,email))return error('Ce compte n’a pas ton adresse de connexion, '+email+'. Relie celui de ton entreprise, avec la même adresse.',422);
   await (order.account?db.prepare('INSERT INTO links (company,service,account,at) VALUES (?,?,?,?) ON CONFLICT(company,service) DO UPDATE SET account=excluded.account,at=excluded.at').bind(owner,order.service,order.account,now):db.prepare('DELETE FROM links WHERE company=? AND service=?').bind(owner,order.service)).run();
   return reply({});
  }
  const service=needs[order.do],rights=rightsOf(sub,now,offers),lock=lockOf(rights,known[service].feature);
  if(!services[service])return closed();
  if(order.do==='sms'||service==='carte'?!mayWrite(role,'visit'):order.do==='texte'?!mayWrite(role,'visit')&&!office:service==='lecture'?!mayWrite(role,'drive')&&!mayWrite(role,'expense'):service==='devis'?!mayWrite(role,'quote'):service==='facture'||service==='prix'?!may(role,'money'):service==='domaine'?!may(role,'profile'):!office)return notAllowed();
  // Retirer son nom de domaine reste possible, même quand la formule ne contient plus le site.
  if(order.do==='domaine-retrait')return dropDomain(request,db,{account,company:owner},services.domaine!,now);
  if(lock)return error(lock,402);
  const hurried=()=>rushed(pace,'outside:'+owner);
  if(order.do!=='etat'&&await hurried())return hasty();
  const linked=async()=>(await db.prepare('SELECT account FROM links WHERE company=? AND service=?').bind(owner,service).first<{account:string}>())?.account;
  // Le quota se prend avant l'appel. Un refus net du prestataire le rend : rien n'est parti. Un silence ne le rend pas, car le message est peut-être passé.
  async function counted(kind:'sms'|'ai',count:number,most:number,many:string,run:()=>Promise<object>){
   if(!await spend(db,owner!,kind,count,most,day.slice(0,7)))return error(most?'Tu as utilisé tes '+most+' '+many+' de ce mois. Ils reviennent le mois prochain.':'Cette fonction n’a pas encore de quota\u00a0: elle reste fermée.',402);
   try{
    const done=await run(),used=(await db.prepare('SELECT count FROM usage WHERE company=? AND kind=? AND month=?').bind(owner,kind,day.slice(0,7)).first<{count:number}>())?.count??0;
    return reply({...done,left:Math.max(0,most-used)});
   }catch(cause){if(/_4\d\d$/.test((cause as Error).message))await unspend(db,owner!,kind,count,day.slice(0,7));throw cause}
  }
  if(order.do==='sms'){
   // Le numéro écrit dans la demande doit être sur la fiche du client, ou sur un de ses lieux : personne ne se sert d'Arwetowa pour écrire à n'importe qui.
   const {results}=await db.prepare("SELECT kind,payload FROM records WHERE owner=?1 AND ((id=?2 AND kind='person') OR (kind='estate' AND client=?2)) AND (?3='' OR EXISTS (SELECT 1 FROM records v JOIN json_each(v.payload,'$.who') w WHERE v.owner=?1 AND v.kind='visit' AND v.client=?2 AND w.value=?3))").bind(owner,order.client,office?'':account).all<{kind:string;payload:string}>();
   if(!results.some(r=>r.kind==='person'))return error('Ce client n’est pas dans tes fiches. Actualise les données.',404);
   const to=mobileOf(order.phone),text=plainSms(order.text),parts=smsParts(text);
   if(!to||!results.some(r=>mobileOf((JSON.parse(r.payload) as Person).phone)===to))return error('Il faut un numéro de mobile, écrit sur la fiche de ce client.',422);
   if(/\bstop\b/i.test(text))return error('Un message commercial ne part pas par ici. Ces SMS servent à un rendez-vous, un devis ou un travail en cours.',422);
   if(parts>mostParts)return error('Ce message compte pour '+parts+' SMS. Raccourcis-le\u00a0: '+mostParts+' au plus.',422);
   const firm=await db.prepare("SELECT json_extract(payload,'$.name') AS name FROM companies WHERE id=?").bind(owner).first<{name:string}>();
   return counted('sms',parts,rights.limits.sms,'SMS',async()=>{await services.sms!.send({to,from:senderOf(firm?.name??''),text});return {parts}});
  }
  if(order.do==='texte'){
   const {role:said,most}=tasks[order.task];
   return counted('ai',1,rights.limits.ai,'textes',async()=>({text:(await services.texte!.write({role:said+' '+most+' signes au plus.',facts:factsOf(order.facts),most})).slice(0,most*2)}));
  }
  if(order.do==='lignes'){
   // Le catalogue vient de la base, pas de la demande. Masqué par l'artisan, il ne sert pas.
   const firm=JSON.parse((await db.prepare('SELECT payload FROM companies WHERE id=?').bind(owner).first<{payload:string}>())!.payload) as Company,listed=activeModules(firm).includes('rates')?firm.services:[];
   return counted('ai',1,rights.limits.ai,'textes',async()=>({lines:proposedOf(await services.devis!.write({role:proposeRole,facts:proposalFacts(order.about,listed,trades[firm.trade].name),most:2000}),listed)}));
  }
  if(order.do==='lire'){
   const image=pictureOf(order.image);
   if(!image)return error('Ce fichier n’est pas une photo. Choisis une image JPEG, PNG ou WebP.',422);
   return counted('ai',1,rights.limits.ai,'textes',async()=>({paper:paperOf(await services.lecture!.read({image,role:readRole}),day)}));
  }
  if(order.do==='prix')return readPrices(db,owner);
  if(order.do==='domaine-voir')return seeDomain(db,owner,services.domaine!);
  if(order.do==='domaine')return linkDomain(request,db,{account,company:owner},services.domaine!,order.name,now);
  if(order.do==='trajet')return reply({legs:await services.carte!.legs(order.points)});
  if(order.do==='lieux')return findPlaces(db,owner,order.visits,office?'':account,services.carte!);
  const own=await linked();
  if(!own)return error('Relie d’abord ton compte chez '+known[service].by+', dans «\u00a0Réglages\u00a0», «\u00a0Services reliés\u00a0».',422);
  const at={db,owner,platform:services.facture!,account:own,now,hurried};
  if(order.do==='facture')return sendBill(at,order.bill);
  if(order.do==='etat')return billState(at,order.bill);
  if(order.do==='recues')return arrivals(at);
  if(order.do==='recue')return arrival(at,order.flow);
  if(order.do==='google'){await services.google!.publish({account:own,text:order.text});return reply({})}
  const found=await db.prepare("SELECT d.payload AS dispute,p.payload AS person FROM records d JOIN records p ON p.owner=d.owner AND p.id=json_extract(d.payload,'$.clientId') AND p.kind='person' WHERE d.owner=? AND d.id=? AND d.kind='dispute'").bind(owner,order.dispute).first<{dispute:string;person:string}>();
  if(!found)return error('Ce litige n’existe plus. Actualise les données.',404);
  const row=JSON.parse(found.dispute) as Dispute,person=JSON.parse(found.person) as Person;
  // La fiche ne change que si personne n'y a touché entre-temps.
  const keep=async(patch:Partial<Dispute>)=>{const next={...row,...patch,rev:row.rev+1},{meta}=await db.prepare("UPDATE records SET payload=?,revision=revision+1 WHERE owner=? AND id=? AND kind='dispute' AND revision=? AND "+stillOpen).bind(JSON.stringify(next),owner,row.id,row.rev,owner).run();return meta.changes?next:null};
  if(order.do==='suivi'){
   if(!row.lre)return error('Aucune lettre électronique n’est partie pour ce litige.',422);
   const {state,at}=await services.lettre!.state(own,row.lre);
   return reply({state,at,row:state==='accepte'&&!row.received?await keep({received:at||day})??row:row});
  }
  if(row.rev!==order.rev||row.lre)return error(row.lre?'Une lettre électronique est déjà partie pour ce litige.':'Cette fiche a changé ailleurs. Actualise les données.',409);
  if(!person.email)return error('L’adresse e-mail de ton client manque sur sa fiche\u00a0: une lettre électronique arrive par e-mail.',422);
  // Un particulier doit avoir accepté de recevoir des recommandés électroniques (code des postes, article L100).
  const pro=person.plan==='Professionnel';
  if(!pro&&!order.agreed)return error('Il faut l’accord de ton client pour lui envoyer un recommandé par e-mail. Sans lui, envoie la lettre par la poste.',422);
  if(pro?!order.company:!order.first||!order.last)return error(pro?'Écris le nom de l’entreprise.':'Écris le prénom et le nom de ton client, comme sur sa pièce d’identité.',422);
  const bytes=pdfOf(order.file);
  if(!bytes)return error('La lettre ne se lit pas. Prépare-la de nouveau.',422);
  if(!await countVolume(db,owner,bytes.length,now))return error('Tu as enregistré trop de données en une journée. Réessaie demain.',429);
  const key=await services.lettre!.send({account:own,to:{first:pro?'':order.first,last:pro?'':order.last,company:pro?order.company:'',email:person.email},text:'Vous trouverez cette lettre en pièce jointe.',ref:row.visitId.slice(0,8),file:{name:'mise-en-demeure.pdf',bytes}});
  // La lettre est partie : même si la fiche a changé pendant l'envoi, son numéro ne se perd pas.
  const sent={state:row.state==='ouvert'?'lettre' as const:row.state,sent:day,tracking:('Électronique n° '+key).slice(0,40),lre:key,consent:pro?'':day},done=await keep(sent);
  if(!done){failed('lre_kept_late',Error('conflit'));await db.prepare("UPDATE records SET payload=json_set(payload,'$.lre',?,'$.tracking',?,'$.sent',?,'$.rev',revision+1),revision=revision+1 WHERE owner=? AND id=? AND kind='dispute'").bind(key,sent.tracking,day,owner,row.id).run()}
  return reply({row:done??JSON.parse((await db.prepare('SELECT payload FROM records WHERE owner=? AND id=?').bind(owner,row.id).first<{payload:string}>())?.payload??found.dispute)});
 });
}
// Le nom de domaine du site (« app/domain.ts »). Il ne se garde qu'une fois la ligne posée chez l'hébergeur : elle prouve qu'il est à cette entreprise.
type Who={account:string;company:string};
const aim=async(owner:string,registry:Registry)=>await codeOf(owner)+'.'+registry.target;
const domainNow=(db:Db,owner:string)=>db.prepare('SELECT domain,site FROM sites WHERE company=?').bind(owner).first<{domain:string|null;site:number}>();
async function seeDomain(db:Db,owner:string,registry:Registry){
 const name=(await domainNow(db,owner))?.domain??'';
 return reply({name,target:await aim(owner,registry),state:name?await registry.add(name):''} satisfies DomainSeen);
}
async function linkDomain(request:Request,db:Db,who:Who,registry:Registry,typed:string,now:number){
 const {name,problem}=domainOf(typed,registry.target),target=await aim(who.company,registry),row=await domainNow(db,who.company);
 if(problem)return error(problem,422);
 if(!row?.site)return error('Publie d’abord ton site. Ton nom de domaine y mènera ensuite.',422);
 if(!await registry.points(name,target))return reply({found:false,name,target});
 const state=await registry.add(name);
 // L'ancien propriétaire perd ce nom : la ligne ne mène plus chez lui.
 if(row.domain!==name)await db.batch([db.prepare('UPDATE sites SET domain=NULL WHERE domain=? AND company!=?').bind(name,who.company),db.prepare('UPDATE sites SET domain=? WHERE company=?').bind(name,who.company),trace(db,request,who,'domainOn',now)]);
 if(row.domain&&row.domain!==name)await registry.remove(row.domain);
 return reply({found:true,name,target,state});
}
async function dropDomain(request:Request,db:Db,who:Who,registry:Registry,now:number){
 const name=(await domainNow(db,who.company))?.domain;
 if(name){await db.batch([db.prepare('UPDATE sites SET domain=NULL WHERE company=?').bind(who.company),trace(db,request,who,'domainOff',now)]);await registry.remove(name)}
 return reply({});
}
// Une vraie photo JPEG, sans le lieu ni l'appareil : personne d'autre n'a besoin de savoir où le ticket a été pris.
function pictureOf(text:string){
 try{const bytes=cleanJpeg(Uint8Array.from(atob(text),c=>c.charCodeAt(0)));let out='';for(let i=0;bytes&&i<bytes.length;i+=8192)out+=String.fromCharCode(...bytes.subarray(i,i+8192));return out&&btoa(out)}catch{return ''}
}
// Où se trouvent les travaux d'une journée. Les adresses viennent de la base, sans le nom du client ni celui de l'immeuble.
async function findPlaces(db:Db,owner:string,visits:string[],only:string,map:Mapper){
 const marks=visits.map(()=>'?').join(),{results}=await db.prepare("SELECT v.payload AS visit,p.payload AS person,q.payload AS quote FROM records v LEFT JOIN records p ON p.owner=v.owner AND p.id=v.client AND p.kind='person' LEFT JOIN records q ON q.owner=v.owner AND q.id=json_extract(v.payload,'$.quote') AND q.kind='quote' WHERE v.owner=? AND v.kind='visit' AND v.id IN ("+marks+") AND (?='' OR EXISTS (SELECT 1 FROM json_each(v.payload,'$.who') w WHERE w.value=?))").bind(owner,...visits,only,only).all<{visit:string;person:string|null;quote:string|null}>();
 const firm=await db.prepare("SELECT json_extract(payload,'$.address') AS address FROM companies WHERE id=?").bind(owner).first<{address:string|null}>(),part=(text:string):Address|null=>{const {code,city,lines}=postal(text);return code?{street:lines.at(-1)??'',code,city}:null};
 const spots=results.map(r=>{const visit=JSON.parse(r.visit) as Visit;return {id:visit.id,address:part(siteOf(visit,r.quote?[JSON.parse(r.quote) as Quote]:[],r.person?JSON.parse(r.person) as Person:undefined).join('\n'))}}).sort((a,b)=>visits.indexOf(a.id)-visits.indexOf(b.id)),home=part(firm?.address??'');
 const asked=[...spots.flatMap(s=>s.address?[s.address]:[]),...(home?[home]:[])],found=asked.length?await map.find(asked):[];let next=0;
 return reply({places:Object.fromEntries(spots.map(s=>[s.id,s.address?found[next++]??null:null])),home:home?found[next]??null:null});
}
function pdfOf(file:string){
 try{const all=Uint8Array.from(atob(file.replace(/^data:/,'')),c=>c.charCodeAt(0));return all.length<=biggest&&String.fromCharCode(...all.slice(0,5))==='%PDF-'?all:null}catch{return null}
}
// Ce que l'écran peut proposer : le service existe, la formule le contient, et son quota est décidé. Le nombre est ce quota du mois, ou zéro quand il n'y en a pas.
export function openServices(services:Services,{features,limits}:Pick<Rights,'features'|'limits'>):Opened|undefined{
 const list=serviceIds.flatMap(id=>{const {feature}=known[id],counter='counter' in known[id]?(known[id] as {counter:Counter}).counter:null;return services[id]&&features.has(feature)&&(!counter||limits[counter]>0)?[[id,counter?limits[counter]:0]]:[]});
 return list.length?Object.fromEntries(list):undefined;
}
