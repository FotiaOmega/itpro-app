import {test} from 'node:test';
import assert from 'node:assert/strict';
import {client,seller,shop,work} from './support/shop.mjs';
import {bench} from './support/shop.mjs';
import {post} from './support/site.mjs';
import {bookingRequest} from '../lib/booking-service.ts';
import {freeTimes,newDesk} from '../app/booking.ts';
import {shift,today} from '../app/model.ts';
import {parisStart} from '../app/paris.ts';

// La page de rendez-vous, sur le vrai code du serveur. L'heure est fixée un mercredi matin, à Paris.
const now=parisStart({date:'2027-01-06',time:'09:10'}),wed='2027-01-06',thu='2027-01-07',hour=3_600_000;
async function ready(more={},site=bench(),email='artisan@exemple.fr'){
  site.now=now;
  const me=await shop(seller,site,email),{space}=await me.read(),ask=async(body,headers={})=>{const r=await me.user.call('/api/desk',post(body,{'X-App-Space':space,...headers}));return {status:r.status,...await r.json()}};
  const save=(value={},open=true)=>ask({action:'save',open,value:{...newDesk(),...more,...value}}),{desk,status,message}=await save();
  assert.equal(status,200,message);
  return {me,site,space,ask,save,desk,see:async()=>(await me.read())};
}
function visitor(site,desk){
  const call=site.browser(),go=async(body,headers={})=>{const r=await call('/api/booking',post({desk,...body},{'cf-connecting-ip':'203.0.113.'+(headers.ip??1)}));return {status:r.status,...await r.json()}};
  return {see:()=>go({action:'see'}),ask:(more={},headers)=>go({action:'ask',date:thu,time:'10:00',name:'Paul Durand',phone:'06 11 22 33 44',city:'Colmar',need:'Fuite sous l’évier',human:'ok',...more},headers)};
}

test('Les créneaux libres suivent les horaires, le délai et le planning',()=>{
  const desk={...newDesk(),days:[3,4],from:'09:00',to:'12:00',minutes:60,gap:30,notice:0},free=(busy=[],more={})=>freeTimes({...desk,...more},busy,now);
  const days=free();
  assert.deepEqual(days.map(d=>d.date),[wed,thu,'2027-01-13','2027-01-14','2027-01-20']);
  assert.deepEqual(days[0].times,['09:30','10:00','10:30','11:00']);assert.deepEqual(days[1].times,['09:00','09:30','10:00','10:30','11:00']);
  assert.equal(free([],{notice:1})[0].date,thu);
  // Un travail de 10 h à 10 h 30, avec trente minutes de route de chaque côté.
  const start=parisStart({date:thu,time:'10:00'});
  assert.deepEqual(free([{start,end:start+hour/2}],{notice:1})[0].times,['11:00']);
  // Le jour du passage à l'heure d'été, aucune heure n'est inventée.
  assert.ok(freeTimes({...desk,days:[7],from:'01:00',to:'05:00',notice:0},[],parisStart({date:'2027-03-27',time:'12:00'}))[0].times.every(time=>!time.startsWith('02')));
});

test('Un inconnu voit les créneaux et le nom de l’entreprise, jamais le planning',async()=>{
  const {me,site,desk}=await ready();
  assert.equal((await me.write({...work({state:'plan',date:thu,time:'10:00',minutes:60,label:'Secret chez Mme X'})})).status,200);
  const seen=await visitor(site,desk.id).see();
  assert.equal(seen.status,200);assert.equal(seen.name,'Martin Plomberie');assert.deepEqual(Object.keys(seen).sort(),['days','human','minutes','name','phone','status'].sort());
  assert.ok(!seen.days.find(d=>d.date===thu).times.includes('10:00'));assert.doesNotMatch(JSON.stringify(seen),/Secret|Cliente/);
});

test('Une demande arrive chez l’artisan, sans créer de client, et bloque son créneau',async()=>{
  const {me,site,desk,see}=await ready(),paul=visitor(site,desk.id);site.letters.length=0;
  assert.equal((await paul.ask()).status,201);
  const {asks,rows}=await see();
  assert.equal(asks.length,1);assert.deepEqual([asks[0].name,asks[0].phone,asks[0].date,asks[0].time,asks[0].need],['Paul Durand','06 11 22 33 44',thu,'10:00','Fuite sous l’évier']);
  assert.ok(rows.every(r=>['person','visit'].includes(r.kind)&&r.name!=='Paul Durand'));
  assert.ok(!(await paul.see()).days.find(d=>d.date===thu)?.times.includes('10:00'));
  assert.equal((await paul.ask({name:'Autre'},{ip:2})).status,409);
  // L'e-mail de l'artisan ne dit pas qui a écrit.
  const [letter]=site.letters.filter(l=>l.to==='artisan@exemple.fr');assert.match(letter.subject,/demande de rendez-vous/);assert.doesNotMatch(letter.text+letter.subject,/Durand|évier|06 11/);
  assert.equal((await me.read()).payments.length,0);
});

test('Sur l’ordinateur de développement, sans clé contre les robots, la demande passe quand même',async()=>{
  const {site,desk}=await ready();assert.equal((await visitor(site,desk.id).ask({human:undefined})).status,201);
});

test('Deux demandes au même instant ne prennent pas le même créneau',async()=>{
  const {site,desk,see}=await ready(),answers=await Promise.all([1,2,3].map(ip=>visitor(site,desk.id).ask({},{ip})));
  assert.deepEqual(answers.map(a=>a.status).sort(),[201,409,409]);assert.equal((await see()).asks.length,1);
});

test('Une demande mal remplie, hors horaires ou d’un robot est refusée',async()=>{
  const {site,desk,see}=await ready(),paul=visitor(site,desk.id);
  for(const more of [{name:''},{phone:'12'},{phone:'<b>'},{need:''},{need:'x'.repeat(600)},{date:'hier'},{owner:'autre'}])assert.equal((await paul.ask(more)).status,422,JSON.stringify(more));
  for(const more of [{time:'03:00'},{time:'10:07'},{date:'2027-01-09'},{date:'2026-01-07'},{date:'2027-06-01'}])assert.equal((await paul.ask(more)).status,409,JSON.stringify(more));
  site.human=false;assert.equal((await paul.ask()).status,403);
  assert.equal((await see()).asks.length,0);
});

test('Les demandes sont comptées : cinq par connexion, trente par jour pour une entreprise',async()=>{
  const {site,desk,see}=await ready({minutes:15,gap:0}),{days}=await visitor(site,desk.id).see(),spots=days.flatMap(d=>d.times.map(time=>({date:d.date,time})));
  let i=0;const next=()=>spots[i++];
  const first=[];for(let n=0;n<7;n++)first.push((await visitor(site,desk.id).ask(next(),{ip:9})).status);
  assert.deepEqual(first,[201,201,201,201,201,429,429]);
  const more=[];for(let n=0;n<40;n++)more.push((await visitor(site,desk.id).ask(next(),{ip:100+Math.floor(n/4)})).status);
  assert.equal((await see()).asks.length,30);assert.equal(more.at(-1),429);
});

test('Une page fermée, inconnue ou d’un compte fermé ne répond plus',async()=>{
  const {me,site,desk,save,space}=await ready(),paul=visitor(site,desk.id);
  assert.equal((await save({},false)).status,200);
  assert.equal((await paul.see()).status,404);assert.equal((await paul.ask()).status,404);
  assert.equal((await visitor(site,'abcdefghjk').see()).status,404);assert.equal((await visitor(site,null).see()).status,404);
  const again=await save();assert.equal(again.desk.id,desk.id,'la même adresse revient');assert.equal((await paul.see()).status,200);
  assert.equal((await me.user.closing(true,space)).status,200);assert.equal((await paul.see()).status,404);
});

test('L’artisan classe une demande, et personne d’autre',async()=>{
  const {site,desk,ask,see}=await ready();await visitor(site,desk.id).ask();
  const [one]=(await see()).asks,near=await ready({},site,'voisin@exemple.fr');
  assert.notEqual(near.desk.id,desk.id);
  await near.ask({action:'drop',id:one.id});assert.equal((await see()).asks.length,1);assert.deepEqual((await near.see()).asks,[]);
  assert.equal((await ask({action:'drop',id:client.id})).status,422,'une fiche ne s’efface pas par là');
  assert.equal((await ask({action:'drop',id:one.id})).status,200);assert.equal((await see()).asks.length,0);
  assert.equal((await site.browser()('/api/desk',post({action:'drop',id:one.id}))).status,401);
  assert.equal((await ask({action:'drop',id:one.id},{'Sec-Fetch-Site':'cross-site'})).status,403);
});

test('Des horaires impossibles sont refusés',async()=>{
  const {save}=await ready();
  for(const value of [{from:'18:00',to:'08:00'},{days:[]},{days:[8]},{days:[1,1]},{minutes:0},{minutes:600},{gap:-1},{notice:99},{text:''},{text:'x'.repeat(400)},{from:'25:00'}])assert.equal((await save(value)).status,422,JSON.stringify(value));
});

test('Une demande s’efface au bout de trente jours, et tout part avec le compte',async()=>{
  const {site,desk,see}=await ready();await visitor(site,desk.id).ask();
  const waiting=()=>site.sqlite.prepare("SELECT COUNT(*) AS n FROM records WHERE kind='ask'").get().n;
  assert.equal((await see()).asks.length,1);
  await site.night(now+29*24*hour);assert.equal(waiting(),1);await site.night(now+31*24*hour);assert.equal(waiting(),0);
  site.sqlite.prepare('UPDATE companies SET closed=?').run(Date.now()-40*24*hour);await site.night(Date.now());assert.equal(site.count('desks'),0);assert.equal(site.count('companies'),0);
});
test('Une demande faite aujourd’hui se lit avec la vraie heure',async()=>{
  const {site,save,desk}=await ready();site.now=undefined;await save({days:[1,2,3,4,5,6,7],notice:1});
  const {days}=await visitor(site,desk.id).see();assert.equal(days[0].date,shift(today(),1));
});

test('Un artisan qui n’est plus invité ne reçoit plus de demande : sa page se ferme',async()=>{
  const {site,desk}=await ready(),call=body=>bookingRequest(new Request('https://burodepoche.test/api/booking',{...post({desk:desk.id,...body}),headers:{...post({}).headers,'Sec-Fetch-Site':'same-origin'}}),{db:site.db,allowed:'autre@exemple.fr',post:site.post,guard:{site:'',human:async()=>true},background:()=>{},now});
  assert.equal((await call({action:'see'})).status,404);assert.equal(site.sqlite.prepare("SELECT COUNT(*) AS n FROM records WHERE kind='ask'").get().n,0);
});

test('La page publique ne relit ni les travaux finis, ni les signatures',async()=>{
  const {me,site,desk}=await ready(),read=[],prepare=site.db.prepare.bind(site.db);
  assert.equal((await me.write(work({state:'plan',date:thu,time:'10:00',minutes:60,work:'Longue note '.repeat(50)}))).status,200);
  site.db.prepare=sql=>{const made=prepare(sql),bind=made.bind.bind(made);made.bind=(...a)=>{const b=bind(...a),all=b.all.bind(b);b.all=async()=>{const r=await all();read.push(...r.results);return r};return b};return made};
  assert.equal((await visitor(site,desk.id).see()).status,200);
  assert.ok(read.length);assert.doesNotMatch(JSON.stringify(read),/Longue note/);
});
