import {z} from 'zod';
import {parisStart} from './paris';

const day = z.string().date();
const cents = z.number().int().min(0).max(99999999);
const title = z.string().trim().min(1).max(120);
const base = z.object({id:z.string().guid(), rev:z.number().int().min(0).max(2147483646)});
export const plans = ['Particulier','Professionnel'] as const;
export const modes = ['Carte','Virement','Espèces','Chèque','Stripe','Autre'] as const;
export const categories = ['Matériel','Déplacement','Logiciel','Assurance','Communication','Autre'] as const;
export const states = ['devis','plan','actif','fini','annule'] as const;
export const statusLabel = {devis:'Devis',plan:'Planifiée',actif:'En cours',fini:'Terminée',annule:'Annulée'};
// Où se passe une intervention. Un trajet ne se compte que sur place, chez le client.
export const placeLabel={onsite:'Sur place',remote:'À distance',workshop:'À l’atelier'} as const;
export type Place=keyof typeof placeLabel;
export const places=Object.keys(placeLabel) as [Place,...Place[]];
// Avant « à l'atelier », une fiche ou une prestation disait seulement si elle était à distance. Elle s'ouvre encore.
export function withPlace(row:unknown):unknown{
 if(!row||typeof row!=='object'||!('remote' in row)||typeof row.remote!=='boolean')return row;
 const {remote,...rest}=row;
 return {place:remote?'remote':'onsite',...rest};
}
export const personSchema = base.extend({
  kind:z.literal('person'),name:title, plan:z.enum(plans),
  email:z.union([z.literal(''),z.string().email().max(254)]),
  phone:z.string().max(35).regex(/^[0-9+ ().-]*$/),city:z.string().trim().max(100),
  street:z.string().trim().max(180), notes:z.string().max(1500)
}).strict();
const visitSchema=base.extend({
  kind:z.literal('visit'),clientId:z.string().guid(),label:title,service:z.string().max(50),
  date:day, time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), minutes:z.number().int().min(5).max(1440),
  state:z.enum(states),place:z.enum(places),price:cents,travel:cents,parts:cents,
  work:z.string().trim().max(3000), signature:z.string().max(22000).regex(/^[ML0-9 ,]*$/),
  signer:z.string().max(120),paid:z.union([z.literal(''),day]),method:z.enum(modes)
}).strict();
const expenseSchema=base.extend({
  kind:z.literal('expense'),label:title,date:day, category:z.enum(categories),amount:cents.min(1), notes:z.string().max(500)
}).strict();
const optionalDay=z.union([z.literal(''),day]);
export const custody=['Chez le client','À l’atelier','En attente de pièce','Prêt à rendre'] as const;
const deviceSchema=base.extend({
  kind:z.literal('device'),clientId:z.string().guid(),label:title,
  family:z.string().trim().min(1).max(40),serial:z.string().trim().max(100),status:z.enum(custody),
  warranty:optionalDay,maintenance:optionalDay,notes:z.string().max(2000)
}).strict();
const taskSchema=base.extend({
  kind:z.literal('task'),clientId:z.union([z.literal(''),z.string().guid()]),label:title,
  date:day,important:z.boolean(),completed:optionalDay,notes:z.string().max(1500)
}).strict();
export const recordSchema=z.preprocess(withPlace,z.discriminatedUnion('kind',[personSchema,visitSchema,expenseSchema,deviceSchema,taskSchema]).superRefine((row,ctx)=>{
  if(row.kind!=='visit')return;
  if((row.paid||row.signature) && row.state!=='fini')ctx.addIssue({code:'custom',message:'Termine d’abord l’intervention.'});
  if(row.place!=='onsite' && row.travel)ctx.addIssue({code:'custom',message:'Un trajet ne se compte que pour une intervention sur place.'});
  if(row.signature && (!row.signer.trim() || !row.work))ctx.addIssue({code:'custom',message:'Le rapport et le nom du signataire sont requis.'});
}));
export type Person=z.infer<typeof personSchema>;
export type Visit=z.infer<typeof visitSchema>;
export type Expense=z.infer<typeof expenseSchema>;
export type Device=z.infer<typeof deviceSchema>;
export type Task=z.infer<typeof taskSchema>;
export type Entry=Person|Visit|Expense|Task|Device;
export type Store={people:Person[],visits:Visit[],expenses:Expense[],tasks:Task[],devices:Device[]};
export function arrange(rows:Entry[]):Store{
  return {people:rows.filter((r):r is Person=>r.kind==='person').sort((a,b)=>a.name.localeCompare(b.name,'fr')),
  visits:rows.filter((r):r is Visit=>r.kind==='visit').sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)),
  tasks:rows.filter((r):r is Task=>r.kind==='task').sort((a,b)=>a.date.localeCompare(b.date)||Number(b.important)-Number(a.important)||a.label.localeCompare(b.label,'fr')),
  devices:rows.filter((r):r is Device=>r.kind==='device').sort((a,b)=>a.label.localeCompare(b.label,'fr')),
  expenses:rows.filter((r):r is Expense=>r.kind==='expense').sort((a,b)=>b.date.localeCompare(a.date))};
}
export function total(v:Visit){return v.price+v.parts+v.travel}
export function due(v:Visit){return v.state==='fini'&&!v.paid&&total(v)>0}
export function monthStats(s:Store,month:string){
 const income=s.visits.filter(v=>v.paid.startsWith(month)&&v.paid!=='').reduce((n,v)=>n+total(v),0);
 const spend=s.expenses.filter(e=>e.date.startsWith(month)).reduce((n,e)=>n+e.amount,0);
 return {income,spend,net:income-spend,count:s.visits.filter(v=>v.date.startsWith(month)&&v.state==='fini').length};
}
export function conflict(a:Visit,b:Visit){
 const active=(v:Visit)=>v.state==='plan'||v.state==='actif';
 if(a.id===b.id||!active(a)||!active(b)||Math.abs(Date.parse(a.date)-Date.parse(b.date))>2*86400000)return false;
 const x=parisStart(a)/60000,y=parisStart(b)/60000;
 return x<y+b.minutes&&y<x+a.minutes;
}
export function parseMoney(value:string){const s=value.trim().replace(',','.');return /^\d{1,6}(\.\d{0,2})?$/.test(s)?Math.round(Number(s)*100):NaN}
export function euros(value:number){
 return (value/100).toLocaleString('fr-FR',{minimumFractionDigits:value%100?2:0,maximumFractionDigits:2})+'\u00a0€'
}
export function today(d=new Date()){
 return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',day:'2-digit',month:'2-digit',year:'numeric'}).format(d)
}
function asDate(day:string){return new Date(day+'T12:00:00Z')}
export function pretty(d:string,options:Intl.DateTimeFormatOptions={day:'numeric', month:'long',year:'numeric'}){
 return asDate(d).toLocaleDateString('fr-FR',{...options,timeZone:'UTC'})
}
export function shift(d:string,n:number){return new Date(asDate(d).valueOf()+n*86400000).toISOString().slice(0,10)}
export function slide(month:string,n:number){const d=asDate(month+'-01');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,7)}
export function week(d:string){const mon=shift(d,-((asDate(d).getUTCDay()+6)%7));return Array.from({length:7},(_,i)=>shift(mon,i))}
export const cap=(s:string)=>s?s[0].toLocaleUpperCase('fr-FR')+s.slice(1):'';
export const shortDate=(d:string)=>pretty(d,{day:'numeric',month:'short'});
export const readable=(n:number)=>n<60?n+' min':Math.floor(n/60)+' h'+(n%60?' '+String(n%60).padStart(2,'0'):'');
export const normalized=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/[- ]/g,'');
export const initials=(s:string)=>s.split(' ').map(part=>part.charAt(0)).slice(0,2).join('').toUpperCase();
export const blankId=()=>({id:crypto.randomUUID(),rev:0});
export const newPerson=():Person=>({...blankId(),kind:'person',name:'',phone:'',email:'',plan:'Particulier',street:'',city:'',notes:''});
export const newVisit=(d:string,id=''):Visit=>({...blankId(),kind:'visit',clientId:id,service:'custom',label:'',date:d,time:'09:00',minutes:60,state:'plan',place:'onsite',price:0,travel:0,parts:0,work:'',paid:'',method:'Carte',signature:'',signer:''});
export const newExpense=(d:string):Expense=>({...blankId(),kind:'expense',date:d,category:'Matériel',amount:0,label:'',notes:''});
export const newDevice=(clientId=''):Device=>({...blankId(),kind:'device',clientId,label:'',family:'Autre',serial:'',status:'Chez le client',warranty:'',maintenance:'',notes:''});
export const newTask=(date:string,clientId='',label=''):Task=>({...blankId(),kind:'task',clientId,label:label.slice(0,120),date,important:false,completed:'',notes:''});
export const csvCell=(s:string)=>'"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replace(/"/g,'""')+'"';
