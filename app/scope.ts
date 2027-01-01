import {newCompany,type Company} from './company';
import {confidential,isKind,kindIds,kindOf,serverOnly} from './kinds';
import type {Entry} from './model';
import {may} from './roles';

// Ce que chacun reçoit de l'entreprise. Le serveur retire le reste avant d'envoyer : l'écran n'a rien à cacher.
export type Mate={id:string;name:string;role:string;branch:string;hourly?:number;email?:string};
export type Former={id:string;name:string};
export type Prefs={hidden:string[];seen:number};
// « id » : le compte de cette personne. « role » : son rôle, avec ses permissions.
export type Me={id:string;name:string;role:string;prefs:Prefs};
export const alone:Me={id:'',name:'',role:'gerant',prefs:{hidden:[],seen:0}};

type Row=Entry&{who?:string|string[];visitId?:string;clientId?:string};
const mine=(row:Row,me:string)=>Array.isArray(row.who)?row.who.includes(me):row.who===me;
// Une personne sans « voir tous les travaux » : ses travaux, les clients de ces travaux, et ce qui en dépend.
export function within(rows:Entry[],me:string):Entry[]{
 const list=rows as Row[],jobs=new Set<string>(),people=new Set<string>(),estates=new Set<string>();
 for(const r of list)if((r.kind==='visit'||r.kind==='task')&&mine(r,me)){if(r.kind==='visit'){jobs.add(r.id);if(r.estate)estates.add(r.estate)}if(r.clientId)people.add(r.clientId)}
 const reach=(id:string|undefined,known:Set<string>)=>!id||known.has(id);
 return list.filter(r=>{
  if(r.kind==='visit')return jobs.has(r.id);
  if(r.kind==='task')return mine(r,me);
  if(r.kind==='person')return people.has(r.id);
  if(!isKind(r.kind))return r.kind!=='expense'&&!!r.clientId&&people.has(r.clientId);
  // Un collègue absent se voit, une fois son absence accordée.
  if(r.kind==='leave')return mine(r,me)||r.state==='ok';
  if(kindOf(r.kind).access==='mine')return mine(r,me);
  // Un papier de l'entreprise, un contrat ou une facture porte ce qu'un technicien n'a pas à lire : il a les documents de ses travaux.
  if(r.kind==='doc')return !!r.visitId&&jobs.has(r.visitId)&&!confidential.includes(r.cat);
  // Un syndic a des dizaines d'adresses : une personne ne reçoit que celles où elle travaille.
  if(r.kind==='estate')return estates.has(r.id);
  return reach(r.visitId,jobs)&&reach(r.clientId,people);
 });
}
// Les cases qui portent un prix d'achat ou un salaire.
const secrets=Object.fromEntries(kindIds.map(id=>[id,Object.entries(kindOf(id).fields).filter(([,f])=>f.secret)]).filter(([,list])=>list.length)) as Record<string,[string,{start:unknown}][]>;
// Sans « voir les prix », ils deviennent zéro. Le motif d'une absence ne se montre qu'à la personne et au bureau.
export const veiled=(kind:string,role:string)=>!may(role,'books')&&(kind==='visit'||!!secrets[kind])||kind==='leave'&&!may(role,'everything');
export function veil<T extends {kind:string}>(row:T,{id,role}:Pick<Me,'id'|'role'>):T{
 const books=may(role,'books');
 return {...row,...(!books&&row.kind==='visit'&&{price:0,travel:0,parts:0}),...(!books&&Object.fromEntries((secrets[row.kind]??[]).map(([name,{start}])=>[name,start]))),
  ...(row.kind==='leave'&&!may(role,'everything')&&(row as {who?:string}).who!==id&&{why:''})};
}
export const veilCompany=(company:Company,role:string):Company=>may(role,'books')?company:{...company,travel:0,pay:newCompany().pay,services:company.services.map(s=>({...s,price:null}))};
// Ce que la base garde de l'ancienne fiche, quoi que cette personne envoie : un prix qu'elle ne voit pas, et à qui le travail est confié.
export const keptFields=(kind:string,role:string)=>[...(may(role,'books')?[]:kind==='visit'?['price','travel','parts']:(secrets[kind]??[]).map(([name])=>name)),...((kind==='visit'||kind==='task')&&!may(role,'everything')?['who']:[]),...(serverOnly[kind]??[])];
// Ce que le serveur écrit lui-même : l'auteur d'un message et son heure, la personne d'un pointage, l'état d'une demande d'absence.
export function signed<T extends Entry>(row:T,{id,role}:Pick<Me,'id'|'role'>,at:string):T{
 if(row.kind==='post')return {...row,who:id,at};
 // Un papier signé porte l'heure du serveur, une seule fois.
 if(row.kind==='intake'&&!row.rev)return {...row,at};
 // Le fichier d'un document arrive après sa fiche, par une autre porte. Une fiche seule ne dit donc jamais qu'il est là.
 if(row.kind==='doc'&&!row.rev)return {...row,size:0,type:'',hash:'',from:'nous',at:''};
 if(row.kind==='dispute'&&!row.rev)return {...row,lre:'',consent:''};
 // Une réponse au client porte l'heure du serveur. Une demande « du client » n'arrive par ici qu'avec une sauvegarde : elle le dit.
 // Un avis vient du client, par le serveur. Celui qui arrive par ici n'est plus vérifié : il ne paraîtra pas sur le site.
 // De même pour un paiement en ligne : seul le prestataire dit ce qui est payé.
 if((row.kind==='review'||row.kind==='online')&&!row.rev)return {...row,restored:at};
 if(row.kind==='ask'&&!row.rev)return row.from==='nous'?{...row,about:'message',who:id,at,restored:''}:{...row,restored:at};
 if(may(role,'everything'))return row.kind==='leave'&&!row.who?{...row,who:id}:row;
 if((row.kind==='visit'||row.kind==='task')&&!row.rev)return {...row,who:[id]};
 if(row.kind==='stint')return {...row,who:id};
 return row.kind==='leave'?{...row,who:id,state:'demande'}:row;
}
