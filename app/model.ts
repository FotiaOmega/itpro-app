import {z} from './zod';
import {isKind,kindOf,kinds,noMore,titleOf,type Extra,type More} from './kinds';
import {lineSchema,maxLines,sums,text} from './lines';
import {parisStart} from './paris';
import type {Payment} from './payments';
import {misrated,sellerSchema,validSiret} from './seller';
import {specsSchema} from './specs';
import {tongueIds} from './tongues';
import {outgoings} from './spending';

const day = z.string().date();
const cents = z.number().int().min(0).max(99999999);
const title = z.string().trim().min(1).max(120);
const base = z.object({id:z.string().guid(), rev:z.number().int().min(0).max(2147483646)});
export const plans = ['Particulier','Professionnel'] as const;
// Un client professionnel qui paie souvent pour une autre adresse que la sienne. Une mairie reçoit ses factures par Chorus Pro.
export const sectors={syndic:'Syndic de copropriété',agence:'Agence immobilière',public:'Mairie ou service public'} as const;
export type Sector=keyof typeof sectors;
export const modes = ['Carte','Virement','Espèces','Chèque','Stripe','Autre'] as const;
export const categories = ['Matériel','Déplacement','Logiciel','Assurance','Communication','Autre'] as const;
export const states = ['devis','plan','actif','fini','annule'] as const;
// Où se passe le travail : chez le client, à distance, ou chez soi. Un trajet ne se compte que chez le client.
export const places=['onsite','remote','workshop'] as const;
export type Place=typeof places[number];
// Avant « à l'atelier », une fiche ou une prestation disait seulement si elle était à distance. Elle s'ouvre encore.
export function withPlace(row:unknown):unknown{
 if(!row||typeof row!=='object'||!('remote' in row)||typeof row.remote!=='boolean')return row;
 const {remote,...rest}=row;
 return {place:remote?'remote':'onsite',...rest};
}
// Avant le journal des règlements, une fiche disait elle-même si elle était réglée. Sans règlement, elle s'ouvre encore.
// Avec un règlement, elle est refusée : il ne doit pas disparaître sans que personne ne le voie.
export function renewed(row:unknown):unknown{
 if(!row||typeof row!=='object'||!('paid' in row)||row.paid!=='')return withPlace(row);
 return withPlace(Object.fromEntries(Object.entries(row).filter(([k])=>k!=='paid'&&k!=='method')));
}
export const personSchema = base.extend({
  kind:z.literal('person'),name:title, plan:z.enum(plans),
  email:z.union([z.literal(''),z.string().email().max(254)]),
  phone:z.string().max(35).regex(/^[0-9+ ().-]*$/),city:z.string().trim().max(100),
  street:z.string().trim().max(180), notes:z.string().max(1500),
  // Le suivi commercial. Facultatif : une fiche d'avant n'en a pas, et reste un client. « quiet » : il ne veut plus être relancé.
  prospect:z.boolean().optional(),origin:text(60).optional(),tags:z.array(text(30).refine(t=>!!t)).max(12).optional(),quiet:z.boolean().optional(),
  // Un professionnel. « siret » : repris sur ses factures. « desk » : le code du service, sur Chorus Pro. « ordered » : pas de facture sans bon de commande.
  siret:z.string().refine(v=>!v||validSiret(v)).optional(),sector:z.enum(Object.keys(sectors) as [Sector,...Sector[]]).optional(),desk:text(100).optional(),ordered:z.literal(true).optional(),
  // La langue qu'il lit, quand ce n'est pas le français.
  lang:z.enum(tongueIds).optional()
}).strict();
const ink=z.string().max(22000).regex(/^[ML0-9 ,]*$/);
const optionalDay=z.union([z.literal(''),day]);
const crewSchema=z.array(z.string().guid()).max(20);
const visitSchema=base.extend({
  kind:z.literal('visit'),clientId:z.string().guid(),label:title,service:z.string().max(50),
  date:day, time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), minutes:z.number().int().min(5).max(1440),
  state:z.enum(states),place:z.enum(places),price:cents,travel:cents,parts:cents,
  work:z.string().trim().max(3000), signature:ink,
  signer:z.string().max(120),
  // Le devis accepté dont ce travail est issu. Absent quand il n'y en a pas.
  quote:z.string().guid().optional(),
  // Les personnes à qui ce travail est confié, et son agence. Absents chez un artisan seul.
  who:crewSchema.optional(),branch:z.string().max(40).optional(),
  // L'adresse du travail quand ce n'est pas celle du client, le lieu enregistré d'où elle vient, et le bon de commande du client.
  site:text(320).optional(),estate:z.string().guid().optional(),po:text(50).optional(),
  // La chose suivie sur laquelle porte le travail, et ce qui y a été relevé ce jour-là (« specs.ts »).
  device:z.string().guid().optional(),specs:specsSchema.optional()
}).strict();
// La preuve de l'accord. Le serveur l'écrit lui-même : son heure, l'empreinte du devis signé, l'appareil et son adresse.
// « restored » date le retour d'un fichier de sauvegarde : le serveur n'a alors pas assisté à l'accord.
const instant=z.string().datetime();
// « remote » : signé dans l'espace client. L'adresse qui a reçu le code, et l'heure où ce code a été tapé.
const proofSchema=z.object({at:instant,hash:z.string().regex(/^[0-9a-f]{64}$/),device:text(300),ip:text(45),restored:z.union([z.literal(''),instant]),
  remote:z.object({to:text(254),at:instant}).strict().optional(),
  // « link » : accepté par le client avec un lien envoyé par l'entreprise, sans code.
  link:z.literal(true).optional()}).strict();
// Un devis. « seq » à 0 : le serveur lui donne son numéro. « issuer » et les champs « buyer » sont figés le jour de l'accord :
// le devis signé garde l'identité de l'entreprise et du client, même si elles changent ensuite.
const quoteSchema=base.extend({
  kind:z.literal('quote'),clientId:z.string().guid(),seq:z.number().int().min(0).max(999999999),label:title,
  date:day,until:day,place:z.enum(places),address:text(320),lines:z.array(lineSchema).min(1).max(maxLines),
  timing:text(160),waste:text(500),note:text(600),fee:cents,housing:z.boolean(),deposit:z.number().int().min(0).max(100),
  // Ce qu'un particulier peut annuler : une prestation seule, ou une prestation avec du matériel fourni. Vide : aucun formulaire joint.
  withdrawal:z.enum(['','services','goods']),
  // « early » : le client demande par écrit que les travaux commencent avant la fin du délai de rétractation.
  refused:optionalDay,accepted:optionalDay,signer:z.string().trim().max(120),signature:ink,early:z.boolean(),
  issuer:sellerSchema.nullable(),buyer:text(150),buyerAddress:text(320),buyerContact:text(300),
  proof:proofSchema.optional(),
  // Le jour de la dernière relance, absent tant que l'artisan n'en a pas fait.
  chased:day.optional(),
  // Le jour où l'artisan l'a ouvert dans l'espace de son client, pour qu'il le signe à distance.
  shared:day.optional(),
  // Le travail déjà prévu auquel ce devis ajoute quelque chose. Absent pour un devis ordinaire. Son prix s'ajoute à celui du travail à l'accord.
  job:z.string().guid().optional(),
  // Un dépannage urgent, demandé par le client : son prix s'accepte avant de partir, et il n'a pas de délai de rétractation (« rush.ts »).
  urgent:z.literal(true).optional(),
  // Le client bloque cette somme sur sa carte avant le départ. Elle ne s'encaisse qu'à la fin du travail (« checkout.ts »).
  hold:z.literal(true).optional(),
  // Le lieu enregistré d'où vient « address », et le bon de commande du client.
  estate:z.string().guid().optional(),po:text(50).optional(),
  // La langue du client et la traduction de ce que l'artisan a écrit. Celle de chaque ligne est dans la ligne. Le français fait foi.
  tongue:z.enum(tongueIds).optional(),also:z.object({label:text(200),timing:text(240),waste:text(700),note:text(800)}).strict().optional(),
  // La chose suivie dont parle ce devis, et la ligne qui la nomme : elle reste écrite telle quelle, même si sa fiche change.
  device:z.string().guid().optional(),object:text(200).optional(),
  // Une sous-traitance du bâtiment : les prix sont hors taxes, et le client déclare la TVA (« seller.ts »).
  reverse:z.literal(true).optional()
}).strict();
const expenseSchema=base.extend({
  kind:z.literal('expense'),label:title,date:day, category:z.enum(categories),amount:cents.min(1), notes:z.string().max(500),
  // Ajoutés plus tard : une dépense d'avant ne les a pas. Le travail pour lequel l'achat a été fait, et la TVA payée, pour qui la récupère.
  visitId:z.union([z.literal(''),z.string().guid()]).optional(),tax:cents.optional()
}).strict().refine(e=>(e.tax??0)<e.amount,'La TVA est plus petite que le montant payé.');
export const custody=['Chez le client','À l’atelier','En attente de pièce','Prêt à rendre'] as const;
const deviceSchema=base.extend({
  kind:z.literal('device'),clientId:z.string().guid(),label:title,
  family:z.string().trim().min(1).max(40),serial:z.string().trim().max(100),status:z.enum(custody),
  warranty:optionalDay,maintenance:optionalDay,notes:z.string().max(2000),
  // Ses caractéristiques (« specs.ts »), le jour du dernier relevé, et le rythme de son entretien, en mois.
  specs:specsSchema.optional(),seen:day.optional(),every:z.number().int().min(1).max(120).optional()
}).strict();
const taskSchema=base.extend({
  kind:z.literal('task'),clientId:z.union([z.literal(''),z.string().guid()]),label:title,
  date:day,important:z.boolean(),completed:optionalDay,notes:z.string().max(1500),
  who:crewSchema.optional()
}).strict();
function quoteProblems(q:Quote){
  const {issuer}=q,agreed=!!q.accepted,frozen=!!(issuer||q.buyer||q.buyerAddress||q.buyerContact||q.signer||q.signature||q.early||q.proof);
  return [
    q.until<q.date&&'La validité s’arrête avant la date du devis.',
    [q.refused,q.accepted].some(d=>d&&d<q.date)&&'La réponse du client précède le devis.',
    sums(q.lines).gross>99999999&&'Le total dépasse le montant possible pour une fiche.',
    q.job&&q.deposit>0&&'Un ajout à un travail en cours n’a pas d’acompte.',
    q.hold&&!q.urgent&&'Seul un dépannage urgent bloque une somme avant le départ.',
    q.urgent&&(!q.job||!!q.withdrawal)&&'Un dépannage urgent s’attache à un travail, sans formulaire de rétractation.',
    !q.tongue===!!q.also&&'Une traduction va avec sa langue.',
    !q.tongue&&q.lines.some(l=>l.also)&&'Une ligne traduite demande la langue du devis.',
    !agreed&&frozen&&'Un devis en attente ne porte ni signature ni copie figée.',
    agreed&&!q.seq&&'Enregistre le devis avant l’accord du client.',
    agreed&&(!issuer||!q.buyer||!q.signer)&&'L’accord demande le nom du signataire et l’identité légale de l’entreprise.',
    q.reverse&&(q.lines.some(l=>l.rate!==0)||!!q.withdrawal||q.housing)&&'Une sous-traitance sans TVA se facture hors taxes, à un professionnel.',
    agreed&&issuer&&misrated(issuer,q)&&'Les taux des lignes ne correspondent pas au régime de TVA.'
  ].filter(m=>typeof m==='string');
}
export const recordSchema=z.preprocess(renewed,z.discriminatedUnion('kind',[personSchema,visitSchema,quoteSchema,expenseSchema,deviceSchema,taskSchema,
  kinds.deal.schema,kinds.exchange.schema,kinds.supplier.schema,kinds.spot.schema,kinds.item.schema,kinds.move.schema,kinds.order.schema,kinds.kit.schema,kinds.load.schema,kinds.template.schema,kinds.precheck.schema,kinds.fixing.schema,kinds.tool.schema,kinds.theft.schema,kinds.vehicle.schema,kinds.drive.schema,kinds.stint.schema,kinds.contract.schema,kinds.charge.schema,kinds.leave.schema,kinds.post.schema,kinds.ask.schema,kinds.feed.schema,kinds.review.schema,kinds.mate.schema,kinds.relay.schema,kinds.doc.schema,kinds.counsel.schema,kinds.dispute.schema,kinds.errand.schema,kinds.intake.schema,kinds.ticket.schema,kinds.online.schema,kinds.estate.schema,kinds.filing.schema]).superRefine((row,ctx)=>{
  if(isKind(row.kind)){const message=kindOf(row.kind).check?.(row as never);if(message)ctx.addIssue({code:'custom',message});return}
  if(row.kind==='quote'){for(const message of quoteProblems(row))ctx.addIssue({code:'custom',message});return}
  if(row.kind!=='visit')return;
  if(row.signature && row.state!=='fini')ctx.addIssue({code:'custom',message:'Termine d’abord le travail.'});
  if(row.place!=='onsite' && row.travel)ctx.addIssue({code:'custom',message:'Un trajet ne se compte que sur place.'});
  if(row.signature && (!row.signer.trim() || !row.work))ctx.addIssue({code:'custom',message:'Le rapport et le nom du signataire sont requis.'});
}));
export type Person=z.infer<typeof personSchema>;
export type Visit=z.infer<typeof visitSchema>;
export type Quote=z.infer<typeof quoteSchema>;
export type Expense=z.infer<typeof expenseSchema>;
export type Device=z.infer<typeof deviceSchema>;
export type Task=z.infer<typeof taskSchema>;
export type Entry=Person|Visit|Quote|Expense|Task|Device|Extra;
// « payments » est le journal des règlements, de la première ligne à la dernière.
export type Store={people:Person[],visits:Visit[],quotes:Quote[],expenses:Expense[],tasks:Task[],devices:Device[],payments:Payment[],more:More};
export function arrange(rows:Entry[],payments:Payment[]=[]):Store{
  const more=noMore(),lists=more as unknown as Record<string,Entry[]>;
  for(const row of rows)if(isKind(row.kind))lists[row.kind].push(row);
  for(const [id,list] of Object.entries(lists))list.sort(kindOf(id as keyof More).order as unknown as (a:Entry,b:Entry)=>number);
  return {people:rows.filter((r):r is Person=>r.kind==='person').sort((a,b)=>a.name.localeCompare(b.name,'fr')),
  visits:rows.filter((r):r is Visit=>r.kind==='visit').sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)),
  quotes:rows.filter((r):r is Quote=>r.kind==='quote').sort((a,b)=>(b.seq||1e12)-(a.seq||1e12)),
  tasks:rows.filter((r):r is Task=>r.kind==='task').sort((a,b)=>a.date.localeCompare(b.date)||Number(b.important)-Number(a.important)||a.label.localeCompare(b.label,'fr')),
  devices:rows.filter((r):r is Device=>r.kind==='device').sort((a,b)=>a.label.localeCompare(b.label,'fr')),
  expenses:rows.filter((r):r is Expense=>r.kind==='expense').sort((a,b)=>b.date.localeCompare(a.date)),payments,more};
}
// Cet espace contient quelque chose à garder.
export const filled=({more,...rows}:Store)=>[...Object.values(rows),...Object.values(more)].some(list=>list.length>0);
// Le nom d'une fiche, quelle qu'elle soit.
export const nameOf=(row:Entry)=>row.kind==='person'?row.name:isKind(row.kind)?titleOf(row as Extra):(row as Visit).label;
export function total(v:Visit){return v.price+v.parts+v.travel}
// Le plus grand numéro qu'un devis peut apporter lui-même, depuis une sauvegarde. Au-delà, le fichier a été modifié : le numéro suivant
// finirait par dépasser la limite de la fiche, et ce devis ne s'enregistrerait plus.
export const seqMost=999_999;
export const quoteNumber=(q:Pick<Quote,'seq'>)=>q.seq?'D-'+String(q.seq).padStart(6,'0'):'';
// Une recette compte le jour où l'argent est reçu. Une annulation ou un remboursement compte en moins.
export function monthStats(s:Store,month:string){
 const income=s.payments.filter(p=>p.day.startsWith(month)).reduce((n,p)=>n+p.amount,0);
 const spend=outgoings(s).filter(e=>e.date.startsWith(month)).reduce((n,e)=>n+e.amount,0);
 return {income,spend,net:income-spend,count:s.visits.filter(v=>v.date.startsWith(month)&&v.state==='fini').length};
}
export function conflict(a:Visit,b:Visit){
 const active=(v:Visit)=>v.state==='plan'||v.state==='actif';
 // En équipe, deux personnes travaillent à la même heure. Seule la même personne ne le peut pas.
 const mine=a.who??[],others=b.who??[];
 if((mine.length||others.length)&&!mine.some(id=>others.includes(id)))return false;
 if(a.id===b.id||!active(a)||!active(b)||Math.abs(Date.parse(a.date)-Date.parse(b.date))>2*86400000)return false;
 const x=parisStart(a)/60000,y=parisStart(b)/60000;
 return x<y+b.minutes&&y<x+a.minutes;
}
// « 4 500 » et « 4 500 € » s'acceptent comme ils se disent. Une espace ailleurs qu'entre les milliers reste une erreur.
export function parseMoney(value:string){const s=value.trim().replace(/\s*€$/,'').replace(/(?<=\d)\s(?=\d{3}(\D|$))/g,'').replace(',','.');return /^\d{1,6}(\.\d{0,2})?$/.test(s)?Math.round(Number(s)*100):NaN}
export function euros(value:number){
 return (value/100).toLocaleString('fr-FR',{minimumFractionDigits:value%100?2:0,maximumFractionDigits:2})+'\u00a0€'
}
const parisDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',day:'2-digit',month:'2-digit',year:'numeric'});
export const today=(d=new Date())=>parisDay.format(d);
function asDate(day:string){return new Date(day+'T12:00:00Z')}
export function pretty(d:string,options:Intl.DateTimeFormatOptions={day:'numeric', month:'long',year:'numeric'}){
 // En français, le premier jour du mois s'écrit « 1er ».
 return asDate(d).toLocaleDateString('fr-FR',{...options,timeZone:'UTC'}).replace(/(^|\s)1 (?=\p{L})/u,'$11er ')
}
export function shift(d:string,n:number){return new Date(asDate(d).valueOf()+n*86400000).toISOString().slice(0,10)}
export function slide(month:string,n:number){const d=asDate(month+'-01');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,7)}
export function week(d:string){const mon=shift(d,-((asDate(d).getUTCDay()+6)%7));return Array.from({length:7},(_,i)=>shift(mon,i))}
export const cap=(s:string)=>s?s[0].toLocaleUpperCase('fr-FR')+s.slice(1):'';
export const shortDate=(d:string)=>pretty(d,{day:'numeric',month:'short'}).replace(' ','\u00a0');
export const readable=(n:number)=>n<60?n+' min':Math.floor(n/60)+' h'+(n%60?' '+String(n%60).padStart(2,'0'):'');
export const normalized=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/[- ]/g,'');
export const initials=(s:string)=>s.split(' ').map(part=>part.charAt(0)).slice(0,2).join('').toUpperCase();
export const blankId=()=>({id:crypto.randomUUID(),rev:0});
export const newPerson=():Person=>({...blankId(),kind:'person',name:'',phone:'',email:'',plan:'Particulier',street:'',city:'',notes:''});
export const newVisit=(d:string,id=''):Visit=>({...blankId(),kind:'visit',clientId:id,service:'custom',label:'',date:d,time:'09:00',minutes:60,state:'plan',place:'onsite',price:0,travel:0,parts:0,work:'',signature:'',signer:''});
export const newExpense=(d:string):Expense=>({...blankId(),kind:'expense',date:d,category:'Matériel',amount:0,label:'',notes:''});
export const newDevice=(clientId=''):Device=>({...blankId(),kind:'device',clientId,label:'',family:'Autre',serial:'',status:'Chez le client',warranty:'',maintenance:'',notes:''});
export const newTask=(date:string,clientId='',label=''):Task=>({...blankId(),kind:'task',clientId,label:label.slice(0,120),date,important:false,completed:'',notes:''});
// Un texte qui commence comme une formule est neutralisé. Un montant négatif reste un nombre.
export const csvCell=(s:string)=>'"'+(/^\s*[=+@-]/.test(s)&&!/^-\d+(,\d+)?$/.test(s)?"'":'')+s.replace(/"/g,'""')+'"';
