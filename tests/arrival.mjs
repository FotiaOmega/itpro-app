import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrivalHours,arrivalText,delays,everySeconds,freshMinutes,givenName} from '../app/arrival.ts';
import {tracker} from '../app/sharing.ts';
import {french as clientWords} from '../app/clientWords.ts';
import {newCompany} from '../app/company.ts';
import {newPerson,newVisit,shift,today} from '../app/model.ts';
import {offers} from '../app/plans.ts';
import {openSite,post} from './support/site.mjs';

// « En route » : le client sait quand on arrive. Sa page montre une heure, et une position seulement si la personne au volant l'a choisi.
const day=today(),firm={...newCompany(),name:'Martin Plomberie',contact:'Paul Martin',address:'12 rue du Test\n68000 Colmar',phone:'0600000000',trade:'plombier',live:true};
test('Le message dit qui arrive et vers quelle heure, avec le lien, et rien du travail',()=>{
  const text=arrivalText(firm,'Léa','14:20','https://arwetowa.test/suivi#abc').replace(/\u00a0/g,' ');
  assert.match(text,/Léa, de Martin Plomberie, est en route/);assert.match(text,/vers 14 h 20\./);assert.deepEqual([clientWords.arrival.head('Léa','19:47'),clientWords.arrival.late('08:00')].map(t=>t.replace(/\u00a0/g,' ')),['Léa arrive vers 19 h 47','L’arrivée était prévue vers 8 h.']);assert.doesNotMatch(clientWords.arrival.map,/ il /);assert.match(text,/suivi#abc/);assert.doesNotMatch(text,/undefined|Colmar/);
  assert.deepEqual([givenName('Paul Martin'),givenName('  Marie-Claude  Durand'),givenName('')],['Paul','Marie-Claude','']);assert.deepEqual(delays,[10,15,20,30,45,60,90]);assert.deepEqual([arrivalHours,freshMinutes],[3,5]);
});

async function shop(profile=firm){
  const site=openSite('patron@exemple.fr voisin@exemple.fr lea@exemple.fr'),boss=await site.enter('patron@exemple.fr');await boss.company({...profile,modules:[...profile.modules,'team']});const {space}=await boss.read();
  const save=async(row,remove)=>{const r=await boss.write(row,space,remove),data=await r.json();assert.equal(r.status,200,data.message);return data.row};
  const alice=await save({...newPerson(),name:'Alice SECRET',phone:'0611111111',street:'2 rue SECRET',city:'68300 Saint-Louis'}),job=await save({...newVisit(day,alice.id),label:'SECRET-TRAVAIL',time:'14:00',price:12000});
  const ask=async(body,{call=boss.call,at=space}={})=>{const r=await call('/api/arrival',post(body,at?{'X-App-Space':at}:{}));return {status:r.status,...await r.json()}};
  const guest=site.browser(),open=token=>ask({action:'open',token},{call:guest,at:''}),go=(more={},who)=>ask({action:'go',visit:job.id,minutes:20,...more},who),passes=()=>site.sqlite.prepare("SELECT * FROM passes WHERE kind='arrival'").all();
  return {site,boss,space,save,alice,job,ask,open,go,passes};
}
test('Le client voit l’heure prévue, le prénom et l’entreprise : ni l’adresse, ni le travail, ni la position',async()=>{
  const me=await shop(),start=Date.parse(day+'T10:00:00.000Z');me.site.now=()=>start;const made=await me.go();assert.equal(made.status,200,made.message);assert.match(made.token,/^[\w-]{32}$/);
  const zone=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'}).format(start+20*60_000);assert.equal(made.eta,zone);
  const seen=await me.open(made.token);assert.deepEqual([seen.status,seen.from.name,seen.from.phone,seen.by,seen.eta,seen.left,seen.total,seen.spot],[200,'Martin Plomberie','0600000000','Paul',zone,20,20,'']);assert.doesNotMatch(JSON.stringify(seen),/SECRET|0611111111|price/);
  me.site.now=()=>start+15*60_000;assert.equal((await me.open(made.token)).left,5);me.site.now=()=>start+30*60_000;assert.equal((await me.open(made.token)).left,0);
  // Un bouchon : l'heure change, le lien reste.
  const late=await me.ask({action:'late',visit:me.job.id,minutes:15});assert.equal(late.status,200);assert.deepEqual([(await me.open(made.token)).left,(await me.open(made.token)).total],[15,45]);
  assert.equal((await me.open('x'.repeat(32))).status,404);assert.ok(!JSON.stringify(me.passes()).includes(made.token));
});
test('Une position à la fois, arrondie, et plus rien après cinq minutes. Aucune n’entre dans une fiche ni dans l’historique',async()=>{
  const me=await shop(),start=Date.parse(day+'T10:00:00.000Z');me.site.now=()=>start;const {token}=await me.go(),here=spot=>me.ask({action:'here',visit:me.job.id,spot}),before=me.site.count('records');
  assert.deepEqual([(await here('47.7494123,7.3391234')).live,(await me.open(token)).spot],[true,'47.749,7.339']);
  me.site.now=()=>start+60_000;await here('47.76,7.35');const kept=JSON.stringify(me.passes());assert.ok(kept.includes('47.760,7.350'));assert.doesNotMatch(kept,/47\.749/,'la position d’avant a disparu');
  assert.deepEqual([(await me.open(token)).spot,(await me.open(token)).ago],['47.760,7.350',0]);me.site.now=()=>start+(1+freshMinutes)*60_000+1000;assert.equal((await me.open(token)).spot,'','trop vieille, elle ne dit plus rien');
  assert.equal(me.site.count('records'),before);assert.doesNotMatch(JSON.stringify(me.site.sqlite.prepare('SELECT * FROM records').all())+JSON.stringify(me.site.sqlite.prepare('SELECT * FROM changes').all()),/47\.7/);
  // Dans l'entreprise, personne ne la lit : ni l'état du trajet, ni les fiches.
  assert.equal((await me.ask({action:'state',visit:me.job.id})).shared,false);await here('47.76,7.35');const state=await me.ask({action:'state',visit:me.job.id});assert.deepEqual([state.status,state.live,state.shared],[200,true,true]);assert.doesNotMatch(JSON.stringify(state),/47\./);
  // La personne arrête la position : l'heure reste.
  await here('47.76,7.35');assert.equal((await me.ask({action:'hide',visit:me.job.id})).status,200);assert.deepEqual([(await me.open(token)).status,(await me.open(token)).spot],[200,'']);assert.doesNotMatch(JSON.stringify(me.passes()),/47\./);
  for(const spot of ['','abc','99,200','47.7'])assert.equal((await here(spot)).status,422,spot);
});
test('Sans le choix de l’entreprise, aucune position n’entre, et le lien marche quand même',async()=>{
  const me=await shop({...firm,live:false}),{token}=await me.go(),sent=await me.ask({action:'here',visit:me.job.id,spot:'47.75,7.33'});assert.equal(sent.status,403);assert.equal((await me.open(token)).status,200);assert.doesNotMatch(JSON.stringify(me.passes()),/47\./);
});
test('Le lien s’éteint à l’arrivée, quel que soit l’appareil qui démarre le travail, et sa position avec lui',async()=>{
  for(const state of ['actif','fini','annule']){
    const me=await shop(),{token}=await me.go();await me.ask({action:'here',visit:me.job.id,spot:'47.75,7.33'});assert.equal((await me.open(token)).status,200);
    await me.save({...me.job,state,...(state==='fini'&&{work:'Fait.'})});assert.equal(me.passes().length,0,state);assert.equal((await me.open(token)).status,404);
    const after=await me.ask({action:'here',visit:me.job.id,spot:'47.75,7.33'});assert.deepEqual([after.status,after.live],[200,false],'le téléphone apprend qu’il peut s’arrêter');assert.equal((await me.go()).status,422);
  }
  const me=await shop(),{token}=await me.go();assert.equal((await me.boss.write({...me.job,rev:9,state:'actif'},me.space)).status,409);assert.equal((await me.open(token)).status,200,'un enregistrement refusé ne coupe rien');
  await me.save(me.job,true);assert.equal(me.passes().length,0,'le travail est effacé');
  // Remis à un autre jour, ou traité à l'atelier : personne n'arrive plus.
  for(const change of [{date:shift(day,1)},{place:'workshop'}]){const other=await shop(),made=await other.go();await other.save({...other.job,label:'Sonner deux fois'});assert.equal((await other.open(made.token)).status,200,'un autre changement ne coupe rien');
    await other.save({...other.job,rev:other.job.rev+1,...change});assert.equal(other.passes().length,0);assert.equal((await other.open(made.token)).status,404);assert.equal((await other.go()).status,422)}
});
test('Trois heures au plus, un seul lien par travail, et l’artisan le coupe quand il veut',async()=>{
  const me=await shop(),start=Date.now();me.site.now=()=>start;const {token}=await me.go(),second=await me.go({minutes:45});assert.equal(me.passes().length,1);assert.equal((await me.open(token)).status,404,'le premier ne sert plus');
  me.site.now=()=>start+arrivalHours*3_600_000-1000;assert.equal((await me.open(second.token)).status,200);me.site.now=()=>start+arrivalHours*3_600_000+1000;assert.equal((await me.open(second.token)).status,404);
  me.site.now=()=>start;assert.equal((await me.ask({action:'stop',visit:me.job.id})).status,200);assert.equal((await me.open(second.token)).status,404);assert.equal(me.passes().length,0);
  for(const minutes of [0,4,181,1.5])assert.equal((await me.go({minutes})).status,422,String(minutes));
});
test('Un technicien le fait pour ses travaux seulement. Une autre entreprise, jamais',async()=>{
  const me=await shop(),other=await me.site.enter('voisin@exemple.fr');await other.company(firm);const there=(await other.read()).space;
  assert.equal((await me.go({},{call:me.site.browser(),at:me.space})).status,401);assert.equal((await me.go({},{call:other.call,at:there})).status,422);assert.equal((await me.go({},{at:there})).status,412);
  await me.boss.call('/api/team',post({action:'invite',email:'lea@exemple.fr',name:'Léa Muller',role:'terrain',rights:''},{'X-App-Space':me.space}));const lea=await me.site.enter('lea@exemple.fr'),{invites}=await lea.read();await lea.call('/api/team',post({action:'join',id:invites[0].id}));const hers={call:lea.call,at:(await lea.read()).space},id=(await lea.read()).me.id;
  assert.equal((await me.go({},hers)).status,422,'pas le sien');const job=await me.save({...newVisit(day,me.alice.id),label:'Le sien',who:[id]}),made=await me.ask({action:'go',visit:job.id,minutes:30},hers);assert.equal(made.status,200,made.message);assert.equal((await me.open(made.token)).by,'Léa');
  // Le patron peut couper le lien, mais pas envoyer une position à la place de Léa.
  assert.equal((await me.ask({action:'here',visit:job.id,spot:'47.75,7.33'})).live,false);assert.equal((await me.ask({action:'here',visit:job.id,spot:'47.75,7.33'},hers)).live,true);assert.equal((await me.ask({action:'stop',visit:job.id})).status,200);assert.equal((await me.open(made.token)).status,404);
});
test('Compte fermé ou formule finie : le lien ne dit plus rien',async()=>{
  const me=await shop(),{token}=await me.go();me.site.offers={...offers,open:true};me.site.sqlite.exec('DELETE FROM subscriptions');assert.equal((await me.open(token)).status,404);assert.equal((await me.go()).status,402);me.site.offers=undefined;
  await me.boss.closing(true,me.space);assert.equal((await me.open(token)).status,404);
});

// Un faux appareil : « move » donne une position, « refuse » dit que la personne a refusé.
function phone(){
  let id=0,watch=null;const cleared=[];
  return {finder:{watchPosition(ok,no){watch={ok,no};return ++id},clearWatch(n){cleared.push(n);watch=null}},cleared,move:(latitude,longitude)=>watch?.ok({coords:{latitude,longitude}}),refuse:code=>watch?.no({code}),get on(){return !!watch}};
}
const settled=()=>new Promise(done=>setTimeout(done,0));
test('L’appareil envoie sa position au plus toutes les trente secondes, et s’arrête dès que le serveur le dit',async()=>{
  let now=1_000_000,live=true;const p=phone(),sent=[],track=tracker(p.finder,()=>now),push=async spot=>{sent.push(spot);return live};
  assert.equal(track.read(),null);track.start('v1','Alice',push);assert.deepEqual(track.read(),{visit:'v1',name:'Alice',problem:''});
  p.move(47.7494123,7.3391234);await settled();now+=10_000;p.move(47.75,7.34);await settled();assert.deepEqual(sent,['47.749,7.339'],'trop tôt');
  now+=everySeconds*1000;p.move(47.76,7.35);await settled();assert.equal(sent.length,2);
  live=false;now+=everySeconds*1000;p.move(47.77,7.36);await settled();assert.equal(track.read(),null);assert.equal(p.on,false);assert.deepEqual(p.cleared,[1]);
});
test('Refusée ou introuvable, la position ne bloque rien. L’arrêter coupe aussi l’appareil',async()=>{
  const p=phone(),track=tracker(p.finder,()=>0),push=async()=>true;track.start('v1','Alice',push);p.refuse(1);assert.match(track.read().problem,/refuse/);assert.equal(p.on,false);
  track.start('v1','Alice',push);p.refuse(3);assert.equal(track.read().problem,'','un tunnel ne l’arrête pas');assert.equal(p.on,true);track.stop();assert.deepEqual([track.read(),p.on],[null,false]);track.stop();
  const none=tracker(undefined);none.start('v1','Alice',push);assert.match(none.read().problem,/ne donne pas/);
  // Le réseau manque un instant : la position suivante repart, sans attendre.
  let fail=true,now=0;const q=phone(),again=tracker(q.finder,()=>now),sent=[];again.start('v2','Bob',async spot=>{if(fail)throw Error('réseau');sent.push(spot);return true});now=60_000;q.move(1,1);await settled();fail=false;now+=2000;q.move(1,2);await settled();assert.deepEqual(sent,['1.000,2.000']);
  // Un écran qui écoute est prévenu, puis plus après.
  let heard=0;const stop=again.subscribe(()=>heard++);again.stop();stop();again.start('v3','Zoé',push);assert.equal(heard,1);again.stop();
});
