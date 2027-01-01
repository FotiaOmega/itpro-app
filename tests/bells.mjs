import assert from 'node:assert/strict';
import test from 'node:test';
import {newCompany} from '../app/company.ts';
import {newRow} from '../app/kinds.ts';
import {newPerson,newVisit,shift,today} from '../app/model.ts';
import {newsLetters} from '../lib/guest-letters.ts';
import {leadLetter,missionNews,relayNews,reviewNews} from '../lib/public-letters.ts';
import {openSite,post} from './support/site.mjs';

// Prévenir un appareil. Chacun choisit le sien, il se tait dès qu'il se déconnecte, et rien de ce qui s'affiche sur un téléphone verrouillé ne nomme un client.
const day=today(),firm={...newCompany(),name:'Martin Plomberie',contact:'Léa Martin',phone:'03 89 00 00 00',trade:'plombier'},keys={p256dh:'B'+'a'.repeat(86),auth:'c'.repeat(22)};
const device=(name,host='web.push.apple.com')=>({endpoint:'https://'+host+'/'+name,...keys});
async function team({gone=[],broken=[]}={}){
  const site=openSite('lea@exemple.fr tom@exemple.fr zoe@exemple.fr autre@exemple.fr'),rung=[],errors=[];site.services={alerte:{by:'essai',key:'cle',ring:async(to,text)=>{const name=to.endpoint.split('/').at(-1);if(broken.includes(name))throw Error('push_500');if(gone.includes(name))return false;rung.push([name,text]);return true}}};
  const enter=async email=>{const user=await site.enter(email),me={user,bell:body=>user.call('/api/bells',post(body,{'X-App-Space':me.space})).then(async r=>({status:r.status,...await r.json()})),write:async(row,remove=false)=>{const r=await user.write(row,me.space,remove),said=await r.json();assert.equal(r.status,200,said.message);return said.row},refresh:async()=>{const all=await user.read();me.space=all.space;me.id=all.me?.id;return all}};return me};
  const lea=await enter('lea@exemple.fr');assert.equal((await lea.user.company(firm)).status,200);await lea.refresh();
  const join=async(email,role,name)=>{const r=await lea.user.call('/api/team',post({action:'invite',email,name,role,rights:'',branch:''},{'X-App-Space':lea.space}));assert.equal(r.status,200);const one=await enter(email),{invites}=await one.user.read();await one.user.call('/api/team',post({action:'join',id:invites[0].id}));await one.refresh();return one};
  const said=()=>rung.splice(0),on=async(one,name)=>assert.equal((await one.bell({do:'on',bell:device(name)})).status,200);
  return {site,enter,lea,join,rung,said,on,errors,count:()=>site.count('bells')};
}
test('Un appareil s’inscrit, reçoit un essai, et se tait dès qu’il se déconnecte',async()=>{
  const {site,enter,lea,said,on,count}=await team();assert.deepEqual((({status,key,on})=>({status,key,on}))(await lea.bell({do:'voir',endpoint:device('tel').endpoint})),{status:200,key:'cle',on:false});
  await on(lea,'tel');await on(lea,'tel');assert.equal(count(),1,'le même appareil ne compte qu’une fois');assert.equal((await lea.bell({do:'voir',endpoint:device('tel').endpoint})).on,true);
  assert.equal((await lea.bell({do:'essai'})).status,200);const [[name,text]]=said();assert.equal(name,'tel');assert.match(text,/cet appareil/);
  // Une autre connexion de la même personne ne perd pas le sien quand celle-ci se ferme.
  site.now=()=>Date.now()+120_000;const desk=await enter('lea@exemple.fr');await desk.refresh();await on(desk,'bureau');await lea.user.call('/api/logout',post({}));assert.equal(count(),1);await desk.bell({do:'essai'});assert.deepEqual(said().map(([n])=>n),['bureau']);
  await desk.user.call('/api/logout',post({everywhere:true}));assert.equal(count(),0);assert.equal(site.count('accounts'),1);
});
test('Personne n’inscrit une adresse inconnue, ne coupe l’appareil d’un autre, ni n’en inscrit sans fin',async()=>{
  const {site,lea,join,on,count,said}=await team(),tom=await join('tom@exemple.fr','terrain','Tom');
  for(const bell of [device('x','evil.fr'),{...device('x'),endpoint:'http://web.push.apple.com/x'},{...device('x'),endpoint:'https://localhost/x'},{...device('x'),p256dh:'court'},{...device('x'),de:'plus'}])assert.equal((await lea.bell({do:'on',bell})).status,422,JSON.stringify(bell));
  await on(lea,'tel');assert.equal((await tom.bell({do:'off',endpoint:device('tel').endpoint})).status,200);assert.equal(count(),1,'un autre compte ne l’enlève pas');assert.equal((await tom.bell({do:'voir',endpoint:device('tel').endpoint})).on,false);
  for(let i=0;i<9;i++)await on(lea,'tel'+i);assert.equal((await lea.bell({do:'on',bell:device('de-trop')})).status,409);await on(tom,'le-sien');assert.equal((await lea.bell({do:'off',endpoint:device('tel').endpoint})).status,200);assert.equal(count(),10);
  // Le téléphone change de mains : celui qui s'y connecte et l'active le reprend, l'ancien ne reçoit plus rien dessus.
  await on(tom,'tel0');await lea.bell({do:'essai'});assert.ok(!said().some(([name])=>name==='tel0'));
  const open=site.services;site.services={};assert.equal((await lea.bell({do:'voir',endpoint:''})).status,404,'sans clé, rien n’est ouvert');assert.equal((await lea.refresh()).services,undefined);site.services=open;assert.equal('alerte' in (await lea.refresh()).services,true);
});
test('Une demande du public sonne chez l’administrateur, sans le nom de la personne',async()=>{
  const {site,lea,join,said,on}=await team({gone:['perdu'],broken:['panne']}),tom=await join('tom@exemple.fr','terrain','Tom');for(const name of ['tel','perdu','panne'])await on(lea,name);await on(tom,'tom');
  const key=await lea.user.call('/api/keys',post({action:'make',label:'Mon formulaire',scope:'add',who:'',full:false},{'X-App-Space':lea.space})).then(r=>r.json());
  const sent=await lea.user.call('/api/v1/leads',{method:'POST',body:JSON.stringify({name:'Alice Muller',phone:'06 12 34 56 78',text:'Fuite sous l’évier'}),headers:{Authorization:'Bearer '+key.key,'Content-Type':'application/json'}});
  assert.ok(sent.status<300,'la demande est prise : '+sent.status);const rung=said();assert.deepEqual(rung.map(([name])=>name),['tel'],'ni le technicien, ni un appareil disparu');assert.doesNotMatch(rung[0][1],/Alice|Muller|06 12|Fuite/);assert.match(rung[0][1],/demande/);
  assert.equal(site.letters.length>0,true,'l’e-mail part aussi');assert.equal(site.sqlite.prepare("SELECT COUNT(*) AS n FROM bells WHERE payload LIKE '%perdu%'").get().n,0,'un appareil qui n’existe plus sort de la liste');assert.equal(site.sqlite.prepare("SELECT COUNT(*) AS n FROM bells WHERE payload LIKE '%panne%'").get().n,1,'une panne passagère ne l’enlève pas');
});
test('Un travail confié, déplacé, repris ou annulé sonne chez celui qui doit le faire, et chez lui seul',async()=>{
  const {site,lea,join,said,on}=await team(),tom=await join('tom@exemple.fr','terrain','Tom'),zoe=await join('zoe@exemple.fr','terrain','Zoé');await on(lea,'lea');await on(tom,'tom');await on(zoe,'zoe');
  const client=await lea.write({...newPerson(),name:'Alice Muller'}),next=shift(day,3);let job=await lea.write({...newVisit(day),clientId:client.id,label:'Chaudière de Mme Muller',date:next,time:'10:00',who:[tom.id,lea.id]});
  const only=(name,words)=>{const rung=said();assert.deepEqual(rung.map(([n])=>n),name);for(const [,text] of rung){assert.match(text,words);assert.doesNotMatch(text,/Muller|Chaudière/)}};
  only(['tom'],/^Nouveau travail pour toi le .*, à 10/);job=await lea.write({...job,minutes:90});only([],/./);
  job=await lea.write({...job,time:'14:30'});only(['tom'],/passe au .*, à 14/);job=await lea.write({...job,who:[zoe.id]});{const rung=said().sort();assert.deepEqual(rung.map(([n])=>n),['tom','zoe']);assert.match(rung[0][1],/^Tu n’as plus le travail/);assert.match(rung[1][1],/^Nouveau travail/)}
  job=await lea.write({...job,state:'annule'});only(['zoe'],/annulé/);job=await lea.write({...job,state:'plan'});said();await lea.write(job,true);only(['zoe'],/annulé/);
  // Un travail passé ne dérange personne, et un identifiant inventé ne fait pas sonner un inconnu.
  await lea.write({...newVisit(day),clientId:client.id,label:'Vieux travail',date:shift(day,-5),who:[tom.id]});only([],/./);
  const other=await (async()=>{const one=await site.enter('autre@exemple.fr');await one.company({...firm,name:'Ailleurs'});const all=await one.read();await one.call('/api/bells',post({do:'on',bell:device('ailleurs')},{'X-App-Space':all.space}));return all.me.id})();
  const stray=await lea.user.write({...newVisit(day),clientId:client.id,label:'Pose',date:next,who:[other]},lea.space);assert.ok(stray.status);assert.ok(!said().some(([name])=>name==='ailleurs'));
});
test('Un message et une absence sonnent chez ceux qui doivent les lire',async()=>{
  const {lea,join,said,on}=await team(),tom=await join('tom@exemple.fr','terrain','Tom'),zoe=await join('zoe@exemple.fr','terrain','Zoé');await on(lea,'lea');await on(tom,'tom');await on(zoe,'zoe');
  await tom.write(newRow('post',{text:'La camionnette est en panne'}));let rung=said().sort();assert.deepEqual(rung.map(([n])=>n),['lea','zoe']);assert.doesNotMatch(rung[0][1],/camionnette/,'le message se lit dans l’application');
  const client=await lea.write({...newPerson(),name:'Alice'}),job=await lea.write({...newVisit(day),clientId:client.id,label:'Pose',date:shift(day,1),who:[tom.id]});said();
  await lea.write(newRow('post',{text:'Prends l’échelle',visitId:job.id}));assert.deepEqual(said().map(([n])=>n),['tom'],'un mot sur un travail va à ceux qui le voient');
  const off=await tom.write(newRow('leave',{from:shift(day,10),to:shift(day,12),why:'conges'}));rung=said();assert.deepEqual(rung.map(([n])=>n),['lea']);assert.match(rung[0][1],/absence/);assert.doesNotMatch(rung[0][1],/Tom/);
  const granted=await lea.write({...off,state:'ok'});rung=said();assert.deepEqual(rung.map(([n])=>n),['tom']);assert.match(rung[0][1],/accordée/);await lea.write({...granted,why:'recup'});assert.deepEqual(said(),[],'une correction sans nouvelle réponse ne sonne pas');
});
test('Chaque nouvelle envoyée à l’artisan a sa phrase, sans nom ni travail',()=>{
  const quote={label:'Chaudière',lines:[{label:'Pose',qty:1,unit:10000,rate:0}],seq:12,date:day},who='Alice Muller',ask={urgent:false,hour:'',contact:who+'\n06 12',text:'Fuite',date:'',wait:false};
  const letters={accord:newsLetters.accord(who,quote),urgence:newsLetters.accord(who,{...quote,urgent:true}),ajout:newsLetters.accord(who,{...quote,job:'x'}),refus:newsLetters.refus(who,quote),retractation:newsLetters.retractation(who,quote,who,day+'T10:00:00Z'),rdv:newsLetters.rdv(who,'Fuite'),document:newsLetters.document(who,'Chaudière'),message:newsLetters.message(who,'Fuite'),
    ...Object.fromEntries(['bloque','libere','apart','paye'].map(state=>['argent '+state,newsLetters.argent({state,about:'acompte',label:'Chaudière',amount:5000,got:5000,doc:'D-12'})])),demande:leadLetter(ask,'Une demande est arrivée par ton site.'),urgent:leadLetter({...ask,urgent:true},'Une demande est arrivée par ton site.'),avis:reviewNews(who,2,'Fuite',false),...Object.fromEntries(['pris','refuse','rendu'].map(state=>['mission '+state,missionNews(who,state,'Chaudière')])),...Object.fromEntries(['pris','refuse'].map(state=>['relais '+state,relayNews(who,state,'Fuite')]))};
  for(const [name,{bell}] of Object.entries(letters)){assert.ok(bell&&bell.length<=90,name+' : '+bell);assert.doesNotMatch(bell,/Alice|Muller|Chaudière|Fuite|06 12/,name);assert.match(bell,/[.!]$/,name)}
  assert.match(letters.urgent.bell,/^Urgent/);assert.notEqual(letters.accord.bell,letters.refus.bell);
});
