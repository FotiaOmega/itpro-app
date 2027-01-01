import type {Company} from '../app/company';
import {stagesOf} from '../app/deals';
import {newRow,type Row} from '../app/kinds';
import {newPerson,today,type Person} from '../app/model';
import {parisTime} from '../app/paris';
import {digest} from '../app/seal';
import type {Tongue} from '../app/tongues';
import {stillOpen} from '../db/queries';
import {firmOf} from './firm';
import {failed} from './journal';
import type {Letter,Post} from './mail';
import {countUp} from './pass';
import {leadLetter} from './public-letters';
import {spaceFor} from './requests';

// Une demande venue du dehors : par le site, par un autre logiciel, ou par la secrétaire téléphonique. Elle s'écrit toujours de la même façon :
// la personne si elle est nouvelle, la demande, et une affaire quand le suivi commercial est ouvert. Tout, ou rien.
type Db=Pick<D1Database,'prepare'|'batch'>;
type Ask=Row<'ask'>;
export type Incoming={name:string;phone:string;email:string;city:string}&Pick<Ask,'text'|'wish'|'part'|'hour'|'minutes'|'urgent'|'wait'|'sponsorId'>&{via:Exclude<Ask['via'],''|'confrere'>;lang?:Tongue};
const origins:Record<Incoming['via'],string>={site:'Site internet',carte:'Carte de visite',parrain:'Parrainage',logiciel:'Autre logiciel',appel:'Téléphone'};
const oneDay=86_400_000,newsPerDay=10;
export const digits=(phone:string)=>phone.replace(/\D/g,'').replace(/^(0033|33)(?=\d{9}$)/,'0');

// Le numéro que le programme a choisi devient toujours le même numéro de fiche : une demande renvoyée se reconnaît.
export async function sameId(text:string){
  const hex=await digest(text);
  return [hex.slice(0,8),hex.slice(8,12),'4'+hex.slice(13,16),'8'+hex.slice(17,20),hex.slice(20,32)].join('-');
}
export const once=(owner:string,id:string)=>({sql:' AND NOT EXISTS (SELECT 1 FROM records x WHERE x.owner=? AND x.id=?)',params:[owner,id]});

// « id » : le numéro de la demande, quand celui qui l'envoie peut la renvoyer. « room » : ce que la base vérifie en plus, pendant l'écriture.
export async function writeLead(db:Db,owner:string,firm:Company,{name,phone,email,city,lang,...o}:Incoming,{now,id:asked,room={sql:'',params:[]}}:{now:number;id?:string;room?:{sql:string;params:(string|number)[]}}):Promise<Ask|null>{
  const stamp=new Date(now).toISOString(),day=today(new Date(now));
  // Le même téléphone ou la même adresse : c'est sans doute ce client. Sa fiche ne change pas, et personne ne l'apprend dehors.
  const known=await db.prepare("SELECT id FROM records WHERE owner=?1 AND kind='person' AND (?2!='' AND lower(json_extract(payload,'$.email'))=?2 OR ?3!='' AND replace(replace(replace(replace(json_extract(payload,'$.phone'),' ',''),'.',''),'-',''),'+33','0')=?3) LIMIT 2").bind(owner,email.toLowerCase(),digits(phone)).all<{id:string}>();
  const person:Person={...newPerson(),rev:1,name,phone,email,city,prospect:true,origin:origins[o.via],...(lang&&{lang})},id=known.results.length===1?known.results[0].id:person.id,fresh=id===person.id;
  const contact=[name,[phone,email].filter(Boolean).join(' · '),city].filter(Boolean).join('\n');
  const row:Ask={...newRow('ask',{clientId:id,about:'besoin',from:'client',date:day,time:parisTime(stamp),at:stamp,contact,...o,...(asked&&{id:asked})}),rev:1};
  const parent="EXISTS (SELECT 1 FROM records p WHERE p.owner=? AND p.id=? AND p.kind='person')",insert='INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,?,?,1,? WHERE '+stillOpen;
  const deal=firm.modules.includes('pipeline')?{...newRow('deal',{clientId:id,label:(o.text||'Rendez-vous demandé').split('\n')[0].slice(0,120),stage:stagesOf(firm)[0].id,date:day,notes:o.text}),rev:1}:null;
  const results=await db.batch([
    ...(fresh?[db.prepare(insert+room.sql).bind(owner,id,'person',null,JSON.stringify(person),owner,...room.params)]:[]),
    db.prepare(insert+' AND '+parent+room.sql).bind(owner,row.id,'ask',id,JSON.stringify(row),owner,owner,id,...room.params),
    // Juste après la demande : si elle n'a rien écrit, l'affaire non plus.
    ...(deal?[db.prepare(insert+' AND changes()>0').bind(owner,deal.id,'deal',id,JSON.stringify(deal),owner)]:[])
  ]);
  return results[fresh?1:0].meta.changes?row:null;
}

const arrived:Record<Incoming['via'],string>={site:'Une demande est arrivée par ton site.',carte:'Une demande est arrivée par ta carte de visite.',parrain:'Une demande est arrivée grâce à un parrainage.',logiciel:'Une demande est arrivée par un autre logiciel.',appel:'Ta secrétaire téléphonique a pris un appel.'};
export const sent=(post:Post|null,to:string,letter:Letter)=>(post?post(to,letter):Promise.resolve(false)).catch(()=>false).then(done=>{if(!done)failed('guest_mail_failed');return done});
// Dix e-mails par jour à l'artisan, trois fois plus si c'est urgent : au-delà, les demandes l'attendent sur son accueil. « more » : une phrase de plus.
export async function tellBosses(db:Db,owner:string,row:Ask,{post,background,now,more=''}:{post:Post|null;background:(work:Promise<unknown>)=>void;now:number;more?:string}){
  if(await countUp(db,'nouvelles:'+await spaceFor(owner),oneDay,now)>newsPerDay*(row.urgent?3:1))return;
  background(firmOf(db,owner).then(f=>Promise.all((f?.bosses??[]).map(to=>sent(post,to,leadLetter(row,arrived[row.via as Incoming['via']]+(more&&' '+more)))))));
}
