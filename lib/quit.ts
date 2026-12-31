import type {Row} from '../app/kinds';
import {newRow} from '../app/kinds';
import type {Person,Quote,Visit} from '../app/model';
import {parisTime} from '../app/paris';
import {withdrawable} from '../app/portal';
import {stillOpen} from '../db/queries';
import type {Firm} from './firm';
import {newsLetters,receiptLetter} from './guest-letters';
import {validEmail} from './login';
import type {Letter} from './mail';
import {error} from './requests';

type Part={sql:string;params:(string|number)[]};
// Une ligne pour l'artisan, au nom de son client. Elle n'entre que si « when » est vrai dans la base au même instant.
export function tellBoss(db:Pick<D1Database,'prepare'>,owner:string,client:string,at:string,day:string,said:Partial<Row<'ask'>>,when:Part={sql:'1',params:[]}){
  const row:Row<'ask'>={...newRow('ask',{clientId:client,from:'client',date:day,time:parisTime(at),at,...said}),rev:1};
  return db.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'ask',?,1,? WHERE "+stillOpen+" AND EXISTS (SELECT 1 FROM records p WHERE p.owner=? AND p.id=? AND p.kind='person') AND "+when.sql).bind(owner,row.id,client,JSON.stringify(row),owner,owner,client,...when.params);
}
// Seulement si le devis écrit juste avant est bien celui-ci.
export const onceKept=(owner:string,q:Quote):Part=>({sql:'EXISTS (SELECT 1 FROM records d WHERE d.owner=? AND d.id=? AND d.payload=?)',params:[owner,q.id,JSON.stringify(q)]});
const already="SELECT 1 FROM records a WHERE a.owner=? AND a.client=? AND a.kind='ask' AND json_extract(a.payload,'$.about')='retractation' AND json_extract(a.payload,'$.quoteId')=?";
export const hasQuit=async(db:Pick<D1Database,'prepare'>,owner:string,q:Quote)=>!!await db.prepare(already).bind(owner,q.clientId,q.id).first();

// Renoncer au contrat en ligne : depuis l'espace client, ou depuis le lien qui a servi à accepter. Rend le refus, ou rien quand c'est fait.
// Rien n'est annulé à la place de l'artisan. La déclaration, elle, part toujours : même si la fiche ne peut plus s'écrire, les deux e-mails la portent.
export async function quit(db:Pick<D1Database,'prepare'>,{shop,q,job,person,name,mail,at,day,send,warn}:{shop:Firm&{owner:string};q:Quote;job?:Visit;person:Person;name:string;mail:string;at:string;day:string;send:(to:string,letter:Letter)=>void;warn:(letter:Letter)=>Promise<void>}):Promise<Response|null>{
  const {company,owner}=shop;
  if(!validEmail(mail.toLowerCase()))return error('Vérifiez l’adresse e-mail où envoyer l’accusé de réception.',422);
  if(await hasQuit(db,owner,q))return null;
  if(!withdrawable(q,day,job))return error(q.accepted?'Le délai pour renoncer en ligne est passé. Écrivez à '+company.name+'.':'Ce devis n’est pas signé.',422);
  await tellBoss(db,owner,q.clientId,at,day,{about:'retractation',text:name+' renonce au contrat. Accusé de réception envoyé à '+mail+'.',quoteId:q.id},{sql:'NOT EXISTS ('+already+')',params:[owner,q.clientId,q.id]}).run();
  send(mail,receiptLetter(company,q,name,at,q.tongue??(person.lang&&company.tongues.includes(person.lang)?person.lang:'')));
  await warn(newsLetters.retractation(person.name,q,name,at));
  return null;
}
