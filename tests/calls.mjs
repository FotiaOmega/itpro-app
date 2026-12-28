import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {bench,seller,shop} from './support/shop.mjs';
import {post} from './support/site.mjs';
import {mostCalls,newDesk,smsText,smsLink} from '../app/booking.ts';
import {plainSms,smsSender} from '../lib/sms.ts';

// L'appel raté, tel que Twilio l'annonce. Aucun SMS ne part d'ici : le service d'envoi est remplacé par une liste.
const key='jeton-d-essai',url='https://burodepoche.test/api/calls',line='+33970000001',caller='+33611223344';
const signed=(fields,secret=key,at=url)=>createHmac('sha1',secret).update(at+Object.keys(fields).sort().map(k=>k+fields[k]).join('')).digest('base64');
async function ready({branched=true,value={},open=true}={}){
  const site=bench(),me=await shop(seller,site),{space}=await me.read();
  const saved=await (await me.user.call('/api/desk',post({action:'save',open,value:{...newDesk(),...value}},{'X-App-Space':space}))).json();
  if(branched)site.sqlite.prepare('INSERT INTO lines (number,company) SELECT ?,id FROM companies').run(line);
  let n=0;
  const ring=async(more={},{signature,secret,...headers}={})=>{
    const fields={CallSid:'CA'+(++n),From:caller,To:line,CallStatus:'ringing',...more},body=new URLSearchParams(fields).toString();
    const r=await site.browser()('/api/calls',{method:'POST',body,headers:{'Content-Type':'application/x-www-form-urlencoded','Sec-Fetch-Site':'none','X-Twilio-Signature':signature??signed(fields,secret),...headers}});
    return {status:r.status,type:r.headers.get('content-type'),text:await r.text()};
  };
  return {site,me,ring,desk:saved.desk,calls:async()=>(await me.read()).calls};
}

test('Un appel raté envoie un seul SMS, avec le lien vers les rendez-vous',async()=>{
  const {site,ring,calls,desk}=await ready(),answer=await ring();
  assert.equal(answer.status,200);assert.match(answer.type,/xml/);assert.match(answer.text,/<Say language="fr-FR">[^<]*Martin Plomberie[^<]*SMS[^<]*<\/Say><Hangup\/>/);
  assert.equal(site.sms.length,1);assert.equal(site.sms[0].to,caller);assert.ok(site.sms[0].text.endsWith('https://burodepoche.test/rdv#'+desk.id));
  await ring();assert.equal(site.sms.length,1,'un second appel le même jour n’en envoie pas d’autre');
  const list=await calls();assert.deepEqual(list.map(c=>[c.phone,c.sent]),[[caller,false],[caller,true]]);
});

test('Sans la signature du service, l’appel est refusé',async()=>{
  const {site,ring,calls}=await ready();
  for(const options of [{signature:''},{signature:'AAAA'},{secret:'autre'}])assert.equal((await ring({},options)).status,403);
  site.twilio=null;assert.equal((await ring()).status,404);
  assert.equal(site.sms.length,0);assert.deepEqual(await calls(),[]);
});

test('Le même appel annoncé deux fois ne compte qu’une fois',async()=>{
  const {site,ring,calls}=await ready();await ring({CallSid:'CAmeme'});await ring({CallSid:'CAmeme'});
  assert.equal(site.sms.length,1);assert.equal((await calls()).length,1);
});

test('Un numéro masqué ou fixe ne reçoit pas de SMS, et la voix ne le promet pas',async()=>{
  const {site,ring,calls}=await ready();
  assert.doesNotMatch((await ring({From:'anonymous'})).text,/SMS/);assert.deepEqual(await calls(),[]);
  assert.doesNotMatch((await ring({From:'+33389000000'})).text,/SMS/);
  assert.doesNotMatch((await ring({From:'+12025550100'})).text,/SMS/);
  assert.equal(site.sms.length,0);assert.deepEqual((await calls()).map(c=>c.sent),[false,false]);
});

test('Rien ne part si l’artisan a coupé l’envoi, fermé sa page ou son compte',async()=>{
  const off=await ready({value:{auto:false}});await off.ring();assert.equal(off.site.sms.length,0);assert.equal((await off.calls()).length,1);
  const shut=await ready({open:false});await shut.ring();assert.equal(shut.site.sms.length,0);
  const none=await ready({branched:false});assert.equal((await none.ring()).status,200);assert.equal(none.site.sms.length,0);assert.deepEqual(await none.calls(),[]);
});

test('Trente SMS par jour au plus : au-delà, l’appel est noté sans rien envoyer',async()=>{
  const {site,ring,calls}=await ready();
  for(let i=0;i<33;i++)await ring({From:'+336'+String(11000000+i)});
  assert.equal(site.sms.length,30);assert.equal((await calls()).length,33);
});

test('Un envoi raté se voit : l’appel reste à rappeler',async()=>{
  const {site,ring,calls}=await ready();site.sendSms=async()=>false;await ring();
  assert.deepEqual((await calls()).map(c=>c.sent),[false]);
});

test('Un appel s’efface au bout de trente jours',async()=>{
  const {site,ring,calls}=await ready();await ring();assert.equal((await calls()).length,1);
  const kept=()=>site.sqlite.prepare("SELECT COUNT(*) AS n FROM records WHERE kind='call'").get().n;
  await site.night(Date.now()+29*86_400_000);assert.equal(kept(),1);await site.night(Date.now()+31*86_400_000);assert.equal(kept(),0);
});

test('Le SMS reste court : les signes de l’imprimerie deviennent ceux d’un téléphone',()=>{
  const text=smsText({...newDesk()},'Martin Plomberie','https://burodepoche.fr/rdv#abcdefghjk');
  assert.ok(plainSms(text).length<=160,plainSms(text).length+' : '+plainSms(text));
  assert.doesNotMatch(plainSms('L’essai «\u00a0ici\u00a0»… – œuvre'),/[’«»\u00a0…–œ]/);
  assert.equal(smsLink('06 11 22 33 44','a & b'),'sms:0611223344?&body=a%20%26%20b');
});

test('Sans les trois réglages du service, aucun envoi n’existe',()=>{
  assert.equal(smsSender({}),null);assert.equal(smsSender({TWILIO_COMPTE:'AC1',TWILIO_JETON:'x'}),null);assert.equal(typeof smsSender({TWILIO_COMPTE:'AC1',TWILIO_JETON:'x',TWILIO_EXPEDITEUR:'Burodepoche'}),'function');
});

test('Un robot qui appelle sans arrêt ne remplit pas la base',async()=>{
  const {site,ring,calls}=await ready();
  site.sqlite.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<?) SELECT (SELECT id FROM companies),'call:plein-'||i,'call',NULL,1,json_object('kind','call','id','call:plein-'||i,'phone','+33611223344','at','2026-12-28T08:00:00.000Z','sent',json('false')) FROM n").run(mostCalls-1);
  assert.equal((await ring()).status,200);assert.equal((await calls()).length,mostCalls);
  const answer=await ring({From:'+33655443322'});
  assert.equal(answer.status,200);assert.match(answer.text,/Rappelez/);assert.equal((await calls()).length,mostCalls);assert.equal(site.sms.length,1);
  assert.ok(site.sqlite.prepare("SELECT count FROM limits WHERE id LIKE 'ecritures:%'").get().count>0,'les appels comptent dans les écritures du jour');
});

test('Un envoi trop gros s’arrête en route, sans être lu en entier',async()=>{
  const {site}=await ready();let sent=0;
  const body=new ReadableStream({pull(to){if(sent>=5_000)return to.close();sent++;to.enqueue(new Uint8Array(1_000))}});
  const r=await site.browser()('/api/calls',{method:'POST',body,duplex:'half',headers:{'Content-Type':'application/x-www-form-urlencoded','X-Twilio-Signature':'AAAA'}});
  assert.equal(r.status,413);assert.ok(sent<20,sent+' ko lus');
});
