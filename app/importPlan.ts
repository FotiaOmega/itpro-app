import {z} from 'zod';
import {recordSchema, type Entry, type Store, euros, total} from './model';

const packet=z.object({
  format:z.literal(1),source:z.literal('itpro68-ios'),day:z.string().date(),
  people:z.array(recordSchema),visits:z.array(recordSchema),expenses:z.array(recordSchema),
  changed:z.array(z.string().guid()), demo:z.literal(false).optional()
}).strict();

export function previewMobileImport(json:unknown, local:Store, limitDay?:string, erased:string[]=[]){
 const file=packet.parse(json);
 const input=[...file.people,...file.visits,...file.expenses];
 const changes=new Set(file.changed);
 const ids=new Set(input.map(row=>row.id));
 if(input.length!==ids.size || changes.size!==file.changed.length ||
     Array.from(changes).some(id=>!ids.has(id)) || file.people.some(p=>p.kind!=='person') ||
     file.visits.some(v=>v.kind!=='visit') || file.expenses.some(e=>e.kind!=='expense')){
  throw Error('Fichier incohérent.');
 }
 const current=new Map([...local.people,...local.visits,...local.expenses,...local.devices,...local.tasks].map(r=>[r.id,r]));
 const clients=new Map(local.people.map(p=>[p.id,p.name]));
 const blocked=new Set<string>();
 const result:{row:Entry;title:string;problem:string}[]=[];
 let identical=0;
 for(const incoming of input){
  if(!changes.has(incoming.id))continue;
  const previous=current.get(incoming.id);
  let problem='';
  if(previous){
   const before=recordSchema.parse(previous);
   if(JSON.stringify({...before,rev:0})===JSON.stringify({...incoming,rev:0})){identical++;continue}
   if(before.kind!==incoming.kind||incoming.rev!==before.rev)problem='Version différente';
   else if(before.kind==='visit' && incoming.kind==='visit' && (before.paid||before.signature)){
    const compare=(v:typeof before)=>JSON.stringify({...v,paid:'',method:''});
    if(compare(before)!==compare(incoming))problem='Rapport signé ou payé';
   }
  }else if(erased.includes(incoming.id))problem='Client supprimé';
  else if(incoming.rev!==0)problem='Fiche web absente';
  let title:string;
  if(incoming.kind==='person'){
   title=incoming.name+' · '+(incoming.city||incoming.plan);
   if(problem)blocked.add(incoming.id);else clients.set(incoming.id,incoming.name);
  }else if(incoming.kind==='visit'){
   if(!clients.has(incoming.clientId)||blocked.has(incoming.clientId))problem='Client absent ou en conflit';
   if(limitDay && incoming.paid>limitDay)problem='Règlement daté dans le futur';
   title=[incoming.date,clients.get(incoming.clientId),incoming.label,euros(total(incoming)),incoming.paid?'Payé le '+incoming.paid:''].filter(Boolean).join(' · ');
  }else if(incoming.kind==='expense')title=[incoming.date,incoming.label,euros(incoming.amount)].join(' · ');
  else throw Error('Fichier incompatible.');
  result.push({row:incoming,title,problem});
 }
 return {items:result, identical, day:file.day}
}
