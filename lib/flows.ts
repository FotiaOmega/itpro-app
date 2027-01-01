import {channelOf,type Channel} from '../app/einvoice';
import {facturxXml} from '../app/facturx';
import {billFile,type Bill} from '../app/invoicing';
import type {Person} from '../app/model';
import {digest} from '../app/seal';
import {failed} from './journal';
import type {FlowState,Platform,Rule} from './platform';
import {error,hasty,reply} from './requests';

// L'envoi d'une facture à la plateforme agréée, et les factures qu'elle a reçues. La facture part telle qu'elle est en base : l'écran n'en donne que le numéro.
// La place se réserve avant l'envoi, et un silence ne la rend pas : la facture est peut-être arrivée. « Où en est l'envoi » le vérifie, avec notre référence.
type Db=Pick<D1Database,'prepare'>;
type At={db:Db;owner:string;platform:Platform;account:string;now:number;hurried:()=>Promise<boolean>};
type Flow={flow:string;state:'envoi'|'doute'|FlowState['state'];at:number;note:string};
const rules:Record<Channel,Rule>={pro:'B2B',public:'B2G',etranger:'B2BInt',particulier:'B2C'},inFlight=120_000,recent=60*864e5;
const referenceOf=async(owner:string,number:string)=>(await digest(owner)).slice(0,12)+'-'+number;
const rowOf=(db:Db,owner:string,number:string)=>db.prepare('SELECT flow,state,at,note FROM flows WHERE company=? AND bill=?').bind(owner,number).first<Flow>();
const write=(db:Db,owner:string,number:string,{flow,state,note}:Omit<Flow,'at'>)=>db.prepare('UPDATE flows SET flow=?,state=?,note=? WHERE company=? AND bill=?').bind(flow,state,note,owner,number).run();
const forget=(db:Db,owner:string,number:string)=>db.prepare('DELETE FROM flows WHERE company=? AND bill=?').bind(owner,number).run();
const shown=(f:Flow|null)=>reply({flow:f&&{state:f.state,at:f.at,note:f.note}});

export async function sendBill({db,owner,platform,account,now}:At,number:string){
 const found=await db.prepare("SELECT payload FROM records WHERE owner=? AND kind IN ('invoice','credit') AND json_extract(payload,'$.number')=?").bind(owner,number).first<{payload:string}>();
 if(!found)return error('Cette facture n’existe pas. Actualise les données.',404);
 const bill=JSON.parse(found.payload) as Bill,buyer=await db.prepare("SELECT payload FROM records WHERE owner=? AND id=? AND kind='person'").bind(owner,bill.draft.clientId).first<{payload:string}>(),xml=facturxXml(bill),rule=rules[channelOf(bill,buyer?JSON.parse(buyer.payload) as Person:undefined)];
 // Une facture refusée par la plateforme se renvoie. Une autre, non : un double envoi serait une double facture.
 const {meta}=await db.prepare("INSERT INTO flows (company,bill,flow,state,at,note) VALUES (?1,?2,'','envoi',?3,'') ON CONFLICT(company,bill) DO UPDATE SET flow='',state='envoi',at=?3,note='' WHERE flows.state='erreur'").bind(owner,number,now).run();
 if(!meta.changes)return error('Cette facture est déjà partie, ou son envoi n’est pas confirmé. Regarde où il en est avant de recommencer.',409);
 try{
  const flow=await platform.send({account,name:billFile(bill)+'.xml',xml,rule,ref:await referenceOf(owner,number)});
  await write(db,owner,number,{flow,state:'attente',note:''});
 }catch(cause){
  failed('flow_send',cause as Error);
  if(/_(connexion_\w+|4\d\d)$/.test((cause as Error).message)){await forget(db,owner,number);return error('Ta plateforme a refusé l’envoi. Vérifie ton numéro de compte, dans «\u00a0Réglages\u00a0», «\u00a0Services reliés\u00a0».',503)}
  await write(db,owner,number,{flow:'',state:'doute',note:''});
  return error('Ta plateforme n’a pas répondu. La facture est peut-être arrivée\u00a0: regarde où en est l’envoi avant de recommencer.',503);
 }
 return shown(await rowOf(db,owner,number));
}
export async function billState({db,owner,platform,account,now,hurried}:At,number:string){
 const row=await rowOf(db,owner,number);
 if(!row||row.state==='ok'||row.state==='erreur'||row.state==='envoi'&&now-row.at<inFlight)return shown(row);
 // Relire une facture ne coûte rien. Interroger la plateforme compte dans la limite de débit.
 if(await hurried())return hasty();
 let flow=row.flow;
 if(!flow){
  flow=await platform.find(account,await referenceOf(owner,number));
  // La plateforme ne la connaît pas : elle n'est jamais arrivée, et peut repartir.
  if(!flow){await forget(db,owner,number);return shown(null)}
 }
 const {state,note}=await platform.state(account,flow);
 await write(db,owner,number,{flow,state,note});
 return shown({...row,flow,state,note});
}
export const arrivals=async({platform,account,now}:At)=>reply({list:await platform.inbox(account,new Date(now-recent).toISOString())});
export async function arrival({platform,account}:At,flow:string){
 const bytes=await platform.read(account,flow);let text='';
 for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return reply({file:btoa(text)});
}
