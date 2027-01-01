import assert from 'node:assert/strict';
import test from 'node:test';
import {newCompany} from '../app/company.ts';
import {newPerson,newVisit} from '../app/model.ts';
import {offers} from '../app/plans.ts';
import {inPieces,pieces,rebuild,visioHours,visioText} from '../app/visio.ts';
import {digest} from '../app/seal.ts';
import {relayOf} from '../lib/services.ts';
import {privacyHeaders,respond} from '../lib/private-response.ts';
import {openSite,post} from './support/site.mjs';
import {day} from './support/shop.mjs';

const sdp=(name,more='')=>'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\ns='+name+'\r\na=candidate:1 1 udp 1 192.0.2.10 5000 typ host\r\n'+more,ice=[{urls:['stun:essai.test:3478']}];
const firm={...newCompany(),name:'Martin Plomberie',contact:'Léa Martin',phone:'03 89 00 00 00',trade:'plombier'};
async function room(more={}){
  const mails='patron@exemple.fr tech@exemple.fr voisin@exemple.fr',site=openSite(mails),boss=await site.enter('patron@exemple.fr');assert.equal((await boss.company(firm)).status,200);Object.assign(site,{services:{visio:{by:'essai',servers:async()=>ice}},...more});const {space}=await boss.read();
  const client={...newPerson(),name:'Alice Secrète',phone:'06 12 34 56 78',city:'Colmar'};assert.equal((await boss.write(client,space)).status,200);
  const ask=(body,who=boss,at=space)=>who.call('/api/visio',post(body,{'X-App-Space':at})).then(async r=>({status:r.status,...await r.json()})),phone=site.browser(),guest=body=>phone('/api/visio',post(body)).then(async r=>({status:r.status,...await r.json()}));
  return {site,boss,space,client,ask,guest,passes:()=>site.sqlite.prepare("SELECT * FROM passes WHERE kind='visio'").all(),make:()=>ask({action:'make',client:client.id})};
}

test('Sans service, la vidéo n’existe pas : ni adresse, ni bouton, ni droit de caméra dans la page',async()=>{
  const {ask,guest,client,site,boss}=await room({services:{}});assert.equal((await ask({action:'make',client:client.id})).status,404);assert.equal((await guest({action:'open',token:'a'.repeat(32)})).status,404);assert.equal((await boss.read()).services,undefined);assert.equal(site.count('passes'),0);
  assert.match(privacyHeaders(false).get('permissions-policy'),/camera=\(\), microphone=\(\)/);
  const page=await respond(new Request('https://arwetowa.test/video'),async()=>new Response('<p>',{headers:{'Content-Type':'text/html'}}),undefined,true);assert.match(page.headers.get('permissions-policy'),/camera=\(self\), microphone=\(self\)/);
});
test('L’artisan prépare un lien pour un client. La base n’en garde que l’empreinte, et un nouveau lien remplace l’ancien',async()=>{
  const {make,passes,guest,client}=await room(),first=await make();assert.equal(first.status,200,first.message);assert.match(first.token,/^[A-Za-z0-9_-]{32}$/);const [row]=passes();assert.equal(row.id,await digest(first.token));assert.equal(row.target,client.id);assert.equal(row.expires-row.created,visioHours*3600e3);
  const second=await make();assert.equal(passes().length,1);assert.equal((await guest({action:'open',token:first.token})).status,404);assert.equal((await guest({action:'open',token:second.token})).status,200);
});
test('La personne qui ouvre le lien voit qui l’appelle, et rien de sa propre fiche',async()=>{
  const {make,guest}=await room(),{token}=await make(),door=await guest({action:'open',token});assert.deepEqual(door.from,{name:'Martin Plomberie',phone:'03 89 00 00 00',tint:firm.tint,logo:''});assert.deepEqual(door.ice,ice);assert.doesNotMatch(JSON.stringify(door),/Alice|Colmar|06 12/);
  for(const wrong of ['','x','a'.repeat(32)])assert.equal((await guest({action:'open',token:wrong})).status,404,wrong);
});
test('Les deux appareils se trouvent : l’offre arrive chez l’artisan, sa réponse chez le client, puis leurs adresses s’effacent',async()=>{
  const {make,ask,guest,client,passes}=await room(),{token}=await make(),wait=seen=>ask({action:'wait',client:client.id,seen});assert.deepEqual(await wait(0),{status:200,live:true,round:0});
  const sent=await guest({action:'offer',token,sdp:sdp('offre')});assert.deepEqual([sent.status,sent.round],[200,1]);assert.equal((await guest({action:'listen',token,round:1})).answer,'');
  const seen=await wait(0);assert.deepEqual([seen.round,seen.offer,seen.ice],[1,sdp('offre'),ice]);assert.equal((await wait(1)).offer,undefined,'une offre déjà lue ne revient pas');
  assert.equal((await ask({action:'answer',client:client.id,round:1,sdp:sdp('réponse'.normalize('NFD').replace(/[^a-z]/g,''))})).status,200);const heard=await guest({action:'listen',token,round:1});assert.match(heard.answer,/^v=0/);assert.doesNotMatch(passes()[0].payload,/192\.0\.2\.10|v=0/,'les adresses ne restent pas dans la base');
});
test('La page du client rechargée recommence : l’ancienne réponse ne vaut plus',async()=>{
  const {make,ask,guest,client}=await room(),{token}=await make();await guest({action:'offer',token,sdp:sdp('une')});const again=await guest({action:'offer',token,sdp:sdp('deux')});assert.equal(again.round,2);
  const late=await ask({action:'answer',client:client.id,round:1,sdp:sdp('tard')});assert.equal(late.status,409);assert.equal((await guest({action:'listen',token,round:2})).answer,'');assert.equal((await guest({action:'listen',token,round:1})).over,true,'un autre appareil a pris la suite');
  assert.match((await ask({action:'wait',client:client.id,seen:1})).offer,/s=deux/);
});
test('Terminer coupe le lien aussitôt. Deux heures plus tard, il ne sert plus, et la nuit l’efface',async()=>{
  const {make,ask,guest,client,site,passes}=await room(),{token}=await make();assert.equal((await ask({action:'stop',client:client.id})).live,false);assert.equal(passes().length,0);for(const action of [{action:'open',token},{action:'offer',token,sdp:sdp('x')},{action:'listen',token,round:0}])assert.equal((await guest(action)).status,404);assert.deepEqual(await ask({action:'wait',client:client.id,seen:0}),{status:200,live:false});
  const next=await make(),later=Date.now()+visioHours*3600e3+1000;site.now=()=>later;assert.equal((await guest({action:'open',token:next.token})).status,404);await site.night(later);assert.equal(passes().length,0);
});
test('Personne d’autre n’y entre : ni une autre entreprise, ni un technicien qui n’a pas ce client, ni une page d’un autre site',async()=>{
  const {make,ask,guest,client,site,boss,space}=await room(),{token}=await make();await guest({action:'offer',token,sdp:sdp('x')});const other=await site.enter('voisin@exemple.fr');assert.equal((await other.company({...firm,name:'Autre'})).status,200);const theirs=(await other.read()).space;
  assert.deepEqual(await ask({action:'wait',client:client.id,seen:0},other,theirs),{status:200,live:false});assert.equal((await ask({action:'make',client:client.id},other,theirs)).status,404);assert.equal((await ask({action:'answer',client:client.id,round:1,sdp:sdp('y')},other,theirs)).status,409);await ask({action:'stop',client:client.id},other,theirs);assert.equal((await guest({action:'open',token})).status,200);
  const team=body=>boss.call('/api/team',post(body,{'X-App-Space':space})).then(r=>r.json());await team({action:'invite',email:'tech@exemple.fr',name:'Tom',role:'terrain',rights:'',branch:''});const tom=await site.enter('tech@exemple.fr'),{invites}=await tom.read();await tom.call('/api/team',post({action:'join',id:invites[0].id}));const his=(await tom.read()).space;
  assert.equal((await ask({action:'make',client:client.id},tom,his)).status,404,'ce client n’est pas le sien');const {members}=await team({action:'see'}),job={...newVisit(day,client.id),label:'Fuite',who:[members.find(m=>m.name==='Tom').id]};assert.equal((await boss.write(job,space)).status,200);
  // La vidéo d'un collègue n'est pas la sienne, même pour un client commun. Il prépare son propre lien.
  assert.deepEqual(await ask({action:'wait',client:client.id,seen:0},tom,his),{status:200,live:false});await ask({action:'stop',client:client.id},tom,his);assert.equal((await guest({action:'open',token})).status,200);assert.equal((await ask({action:'make',client:client.id},tom,his)).status,200);
  const phone=site.browser();assert.equal((await phone('/api/visio',{...post({action:'open',token}),headers:{'Content-Type':'application/json','Sec-Fetch-Site':'cross-site'}})).status,403);
  // Sans compte, aucun geste de l'artisan.
  for(const body of [{action:'make',client:client.id},{action:'wait',client:client.id,seen:0},{action:'stop',client:client.id}])assert.equal((await guest(body)).status,401);
});
test('Compte fermé, client effacé ou formule trop petite : le lien ne mène plus à rien',async()=>{
  const {make,guest,site,client,boss,space,ask}=await room(),{token}=await make();site.offers={...offers,open:true};site.sqlite.prepare("INSERT INTO subscriptions (company,plan,cycle,status,since,until) SELECT id,'essentiel','month','active',0,? FROM companies LIMIT 1").run(Date.now()+30*864e5);assert.equal((await guest({action:'open',token})).status,404);const lock=await make();assert.equal(lock.status,402);assert.match(lock.message,/formule Pro/);site.offers=undefined;
  assert.equal((await guest({action:'open',token})).status,200);assert.equal((await boss.write({...client,rev:1},space,true)).status,200);assert.equal((await guest({action:'open',token})).status,404);
  const other={...newPerson(),name:'Bob'};await boss.write(other,space);const next=await ask({action:'make',client:other.id});site.sqlite.prepare('UPDATE companies SET closed=?').run(Date.now());assert.equal((await guest({action:'open',token:next.token})).status,404);
});
test('Un texte qui n’est pas une description d’appareil est refusé, et un lien ne se prépare pas cent fois par jour',async()=>{
  const {make,guest,ask,client}=await room(),{token}=await make();for(const bad of ['','bonjour','v=0\u0000','v=0\r\n'+'a'.repeat(40_000),'v=0\r\né'])assert.equal((await guest({action:'offer',token,sdp:bad})).status,422,JSON.stringify(bad.slice(0,20)));await guest({action:'offer',token,sdp:sdp('x')});assert.equal((await ask({action:'answer',client:client.id,round:1,sdp:'<script>'})).status,422);
  let last;for(let i=0;i<40;i++)last=await make();assert.equal(last.status,429);
});

test('Cloudflare donne des accès de passage au relais : la clé reste au serveur, et seules ses adresses entrent',async()=>{
  const sent=[],call=async(url,options)=>{sent.push({url,...options});return new Response(JSON.stringify({iceServers:[{urls:['stun:stun.cloudflare.com:3478']},{urls:['turn:turn.cloudflare.com:3478?transport=udp','https://ailleurs.test'],username:'u',credential:'c'}]}),{status:201})},relay=relayOf({VISIO_CLE:'cle-1',VISIO_JETON:'secret'},call);
  assert.deepEqual(await relay.servers(7200),[{urls:['stun:stun.cloudflare.com:3478']},{urls:['turn:turn.cloudflare.com:3478?transport=udp'],username:'u',credential:'c'}]);assert.equal(sent[0].url,'https://rtc.live.cloudflare.com/v1/turn/keys/cle-1/credentials/generate-ice-servers');assert.equal(sent[0].headers.Authorization,'Bearer secret');assert.deepEqual(JSON.parse(sent[0].body),{ttl:7200});
  assert.equal(relayOf({VISIO_CLE:'cle'},call),null);await assert.rejects(relayOf({VISIO_CLE:'a',VISIO_JETON:'b'},async()=>new Response('',{status:403})).servers(60),error=>error.message==='visio_403');
});
test('Une photo voyage en morceaux, et se recolle à l’identique',()=>{
  const bytes=Uint8Array.from({length:100_003},(_,i)=>i*7%251),list=inPieces(bytes);assert.ok(list.every(p=>p.length<=pieces));assert.deepEqual(rebuild(list,bytes.length),bytes);assert.equal(rebuild(list.slice(1),bytes.length),null,'un morceau manque');assert.equal(rebuild([...list,new Uint8Array(1)],bytes.length),null);
});
test('Le message au client dit qui demande, ce que fait le lien, et combien de temps il vaut',()=>{
  const text=visioText({name:'Martin Plomberie'},'https://arwetowa.test/video#abc');assert.match(text,/Martin Plomberie/);assert.match(text,/https:\/\/arwetowa\.test\/video#abc/);assert.match(text,/2 heures/);assert.match(text,/rien à installer/i);
});
