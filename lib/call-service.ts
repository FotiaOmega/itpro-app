import {bookingLink,mostCalls,newDesk,smsText} from '../app/booking';
import {digest} from '../app/seal';
import {stillOpen} from '../db/queries';
import {allow} from './limits';
import {same} from './login';
import {privacyHeaders} from './private-response';
import {readText} from './requests';
import type {Sms} from './sms';
import {countVolume} from './volume';

// Un appel que l'artisan n'a pas pris arrive sur une ligne Twilio. Elle le dit ici, puis lit la réponse à celui qui appelle.
// Le numéro appelé désigne l'entreprise. Il ne vaut que signé par Twilio, et Guillaume seul le relie à une entreprise.
const day=86_400_000,perDay=30,maxBytes=10_000;
const escape=(text:string)=>text.replace(/[&<>"']/g,sign=>'&#'+sign.charCodeAt(0)+';');
function speak(text:string){
  const headers=privacyHeaders(true);
  headers.set('Content-Type','text/xml; charset=utf-8');
  return new Response('<?xml version="1.0" encoding="UTF-8"?><Response><Say language="fr-FR">'+escape(text)+'</Say><Hangup/></Response>',{headers});
}
const refuse=(status:number)=>new Response(null,{status,headers:privacyHeaders(true)});
// La méthode publiée par Twilio : l'adresse entière, puis chaque champ dans l'ordre, signés avec le jeton du compte.
export async function signatureOf(key:string,url:string,fields:URLSearchParams){
  const text=url+[...new Set(fields.keys())].sort().map(name=>name+fields.getAll(name).join('')).join(''),bytes=new TextEncoder();
  const secret=await crypto.subtle.importKey('raw',bytes.encode(key),{name:'HMAC',hash:'SHA-1'},false,['sign']);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC',secret,bytes.encode(text)))));
}

export async function callRequest(request:Request,{db,key,sms,background,now=Date.now()}:{db:Pick<D1Database,'prepare'|'batch'>;key:string|null|undefined;sms:Sms|null;background:(work:Promise<unknown>)=>void;now?:number}){
  if(!key)return refuse(404);
  try{
    if(!/^application\/x-www-form-urlencoded/i.test(request.headers.get('content-type')??'')||Number(request.headers.get('content-length')??0)>maxBytes)return refuse(415);
    const raw=await readText(request,maxBytes);
    if(raw===null)return refuse(413);
    const fields=new URLSearchParams(raw);
    if(!same(request.headers.get('x-twilio-signature')??'',await signatureOf(key,request.url,fields)))return refuse(403);
    const from=fields.get('From')??'',sid=fields.get('CallSid')??'';
    const found=await db.prepare('SELECT c.id AS owner,json_extract(c.payload,\'$.name\') AS name,d.id AS desk,d.open AS open,d.payload AS payload FROM lines l JOIN companies c ON c.id=l.company LEFT JOIN desks d ON d.company=c.id WHERE l.number=? AND c.closed IS NULL')
      .bind(fields.get('To')??'').first<{owner:string;name:string;desk:string|null;open:number|null;payload:string|null}>();
    if(!found)return speak('Bonjour. Ce numéro n’est pas en service.');
    const {owner,name}=found,away='Bonjour. '+name+' ne peut pas répondre pour le moment. ',later=speak(away+'Rappelez un peu plus tard.');
    if(!/^\+\d{8,15}$/.test(from)||!sid)return later;
    // Twilio peut annoncer deux fois le même appel : son numéro donne toujours le même identifiant.
    const mark=await digest('appel/v1/'+sid),id='call:'+[mark.slice(0,8),mark.slice(8,12),mark.slice(12,16),mark.slice(16,20),mark.slice(20,32)].join('-');
    const payload=JSON.stringify({kind:'call',id,phone:from,at:new Date(now).toISOString(),sent:false});
    if(!await countVolume(db,owner,payload.length,now))return later;
    const noted=await db.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'call',NULL,1,? WHERE "+stillOpen+" AND (SELECT COUNT(*) FROM records c WHERE c.owner=? AND c.kind='call')<? ON CONFLICT(owner,id) DO NOTHING")
      .bind(owner,id,payload,owner,owner,mostCalls).run();
    const settings={...newDesk(),...JSON.parse(found.payload??'{}')};
    // Un mobile français, une page ouverte, un envoi voulu. Un fixe ne lit pas de SMS, et un numéro lointain coûterait cher.
    if(!noted.meta.changes||!sms||!found.open||!settings.auto||!/^\+33[67]\d{8}$/.test(from))return later;
    const who=await digest('sms/v1/'+owner+'/'+from),company=await digest('sms/v1/'+owner);
    if(!await allow(db,[{id:'sms:'+who,life:day,max:1},{id:'sms-jour:'+company,life:day,max:perDay}],now))return later;
    background(sms(from,smsText(settings,name,bookingLink(new URL(request.url).origin,found.desk!))).catch(()=>false).then(async sent=>{
      if(sent)await db.prepare("UPDATE records SET payload=json_set(payload,'$.sent',json('true')) WHERE owner=? AND id=? AND kind='call'").bind(owner,id).run();
      else console.error(JSON.stringify({event:'sms_failed'}));
    }).catch(()=>{}));
    return speak(away+'Vous allez recevoir un SMS pour demander un rendez-vous.');
  }catch{return refuse(503)}
}
