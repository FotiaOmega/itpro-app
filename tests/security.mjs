import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newPerson} from '../app/model.ts';
import {deviceName,traces} from '../app/traces.ts';
import {base32,lock,matching,totp,unlock,vaultKey} from '../lib/totp.ts';
import {firm,seller,shop} from './support/shop.mjs';
import {openSite,post} from './support/site.mjs';

const lea='lea@exemple.fr',paul='paul@exemple.fr',key=Buffer.alloc(32,7).toString('base64'),text=new TextEncoder();
const minute=60_000,oneDay=86_400_000,start=Date.now();
const bytes=secret=>{let bits='';for(const c of secret)bits+='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5,'0');return Uint8Array.from(bits.match(/.{8}/g),b=>parseInt(b,2))};

test('Les codes sont ceux de la norme (RFC 6238, annexe B)',async()=>{
  const secret=text.encode('12345678901234567890');
  for(const [seconds,code] of [[59,'287082'],[1111111109,'081804'],[1111111111,'050471'],[1234567890,'005924'],[2000000000,'279037'],[20000000000,'353130']])
    assert.equal(await totp(secret,Math.floor(seconds/30)),code);
  assert.equal(base32(text.encode('foobar')),'MZXW6YTBOI');
  // Trente secondes d'écart passent, une minute non.
  const code=await totp(secret,100);
  assert.deepEqual(await Promise.all([99,100,101,102,98].map(step=>matching(secret,code,step*30_000))),[100,100,100,null,null]);
});

test('Le secret chiffré ne s’ouvre qu’avec la clé, et pour ce compte',async()=>{
  const vault=await vaultKey(key),secret=crypto.getRandomValues(new Uint8Array(20)),kept=await lock(vault,'a',secret);
  assert.deepEqual(await unlock(vault,'a',kept),secret);
  await assert.rejects(unlock(vault,'b',kept));
  await assert.rejects(unlock(await vaultKey(Buffer.alloc(32,8).toString('base64')),'a',kept));
  assert.equal(await vaultKey(undefined),null);
  await assert.rejects(vaultKey('dHJvcCBjb3VydA=='),/CLE_DOUBLE_VERIFICATION/);
});

// Une artisane avec sa double vérification active, à une heure choisie.
async function guarded(site=openSite(lea+','+paul)){
  site.key=key;let now=start;site.now=()=>now;
  const me=await shop(seller,site,lea),{secret,link}=await me.user.security({start:true}),seed=bytes(secret);
  const code=(shift=0)=>totp(seed,Math.floor(now/30_000)+shift),later=ms=>{now+=ms};
  const {status,spares}=await me.user.security({confirm:await code()});
  assert.equal(status,200);later(minute);
  // Le code reçu par e-mail, dans un navigateur neuf.
  const mailed=async()=>{
    const call=site.browser();
    site.sqlite.exec("DELETE FROM limits WHERE id LIKE 'minute:%' OR id LIKE 'envois:%' OR id LIKE 'poste:%'");
    await call('/api/login/code',post({email:lea}));
    const answer=await call('/api/login/verify',post({code:site.mail.get(lea)}));
    return {call,first:{status:answer.status,...await answer.json()},second:async value=>{const r=await call('/api/login/verify',post({second:value}));return {status:r.status,...await r.json()}},inside:async()=>(await call('/api/records')).status};
  };
  return {site,me,secret,link,spares,code,later,mailed,now:()=>now};
}

test('Activer : le secret ne se lit plus ensuite, et rien n’est actif avant le premier bon code',async()=>{
  const site=openSite(lea);site.key=key;site.now=()=>start;
  const me=await shop(seller,site,lea),{secret,link}=await me.user.security({start:true});
  assert.match(secret,/^[A-Z2-7]{32}$/);
  assert.equal(link,'otpauth://totp/Arwetowa:lea%40exemple.fr?secret='+secret+'&issuer=Arwetowa');
  assert.equal((await me.user.security({confirm:'000000'})).status,422);
  assert.equal((await me.user.security({read:true})).since,null);
  // Pas encore confirmée : une nouvelle connexion ne demande rien de plus.
  site.sqlite.exec('DELETE FROM limits');
  assert.equal((await (await site.enter(lea)).records()).status,200);
  const {status,spares}=await me.user.security({confirm:await totp(bytes(secret),Math.floor(start/30_000))});
  assert.equal(status,200);assert.equal(new Set(spares).size,8);
  const kept=JSON.stringify(site.sqlite.prepare('SELECT * FROM factors').all()),state=await me.user.security({read:true});
  assert.equal(state.since,start);assert.equal(state.spares,8);
  for(const word of [secret,...spares]){assert.ok(!kept.includes(word));assert.ok(!JSON.stringify(state).includes(word))}
  // Une fois active, on ne la remplace pas sans un code.
  assert.equal((await me.user.security({start:true})).status,409);
});

test('Sans la clé du serveur, elle n’est pas proposée, et une connexion protégée reste fermée',async t=>{
  t.mock.method(console,'error',()=>{});
  const site=openSite(lea),me=await shop(seller,site,lea);
  assert.equal((await me.user.security({read:true})).available,false);
  assert.equal((await me.user.security({start:true})).status,422);
  const ready=await guarded(),visit=await ready.mailed();
  ready.site.key=undefined;
  assert.equal((await visit.second(await ready.code())).status,503);assert.equal(await visit.inside(),401);
});

test('Se connecter demande les deux codes, dans l’ordre et dans le même navigateur',async()=>{
  const {site,code,mailed,later}=await guarded(),visit=await mailed();
  assert.deepEqual(visit.first,{status:200,second:true});
  assert.equal(await visit.inside(),401);
  assert.equal((await visit.second('000000')).status,422);
  // Le code de l'application, tapé dans un navigateur qui n'a pas reçu le premier, ne sert à rien.
  const other=site.browser();
  assert.equal((await other('/api/login/verify',post({second:await code()}))).status,401);
  assert.equal((await visit.second(await code())).status,200);
  assert.equal(await visit.inside(),200);
  // Le même code ne passe pas deux fois, même dans une autre connexion.
  const again=await mailed();
  assert.equal((await again.second(await code())).status,422);
  later(30_000);
  assert.equal((await again.second(await code())).status,200);
});

test('Sauter l’e-mail, ou rejouer le premier code, n’ouvre rien',async()=>{
  const {site,code,mailed}=await guarded(),call=site.browser();
  site.sqlite.exec('DELETE FROM limits');
  await call('/api/login/code',post({email:lea}));
  assert.equal((await call('/api/login/verify',post({second:await code()}))).status,401);
  const visit=await mailed();
  assert.equal((await visit.call('/api/login/verify',post({code:site.mail.get(lea)}))).status,401);
  assert.equal(await visit.inside(),401);
});

test('Un code de secours sert une seule fois, avec ou sans tiret',async()=>{
  const {spares:[one],mailed,me}=await guarded(),visit=await mailed();
  assert.equal((await visit.second(one.slice(0,5).toLowerCase()+'-'+one.slice(5))).status,200);
  assert.equal((await me.user.security({read:true})).spares,7);
  const again=await mailed();
  assert.equal((await again.second(one)).status,422);
});

test('Dix codes refusés par jour au plus, même en changeant de navigateur',async()=>{
  const {mailed,code,later,spares}=await guarded();
  for(let i=0;i<10;i+=5){const visit=await mailed();for(let n=0;n<5;n++)assert.equal((await visit.second('00000'+n)).status,422)}
  const visit=await mailed();
  assert.equal((await visit.second(await code())).status,429);
  assert.equal((await visit.second(spares[0])).status,429);
  later(oneDay);
  assert.equal((await (await mailed()).second(await code())).status,200);
});

test('Cinq essais par connexion, puis il faut un nouveau code par e-mail',async()=>{
  const {mailed,code}=await guarded(),visit=await mailed();
  for(let n=0;n<5;n++)assert.equal((await visit.second('00000'+n)).status,422);
  assert.equal((await visit.second(await code())).status,401);
});

test('Arrêter demande un code juste, et la connexion redevient simple',async()=>{
  const {me,code,mailed}=await guarded();
  assert.equal((await me.user.security({stop:'000000'})).status,422);
  assert.equal((await me.user.security({stop:await code()})).status,200);
  assert.equal(me.site.count('factors'),0);
  const visit=await mailed();
  assert.deepEqual(visit.first,{status:200});assert.equal(await visit.inside(),200);
});

// Cette commande se tape à la main, sur la vraie base.
test('La commande du README, « Téléphone perdu », ne retire que la protection de cet artisan',async()=>{
  const part=readFileSync('README.md','utf8').split('\n## Téléphone perdu\n')[1]?.split('\n## ')[0]??'',typed=part.match(/npx wrangler d1 execute DB --remote --command "([^"]+)"/)?.[1];
  assert.ok(typed?.includes('artisan@exemple.fr'));
  const {site,mailed}=await guarded();
  site.sqlite.exec(typed);
  assert.equal((await mailed()).first.second,true,'une autre adresse ne change rien');
  site.sqlite.exec(typed.replace('artisan@exemple.fr',lea));
  const visit=await mailed();
  assert.equal(visit.first.second,undefined);assert.equal(await visit.inside(),200);
});

test('L’activité garde l’action, l’heure et l’appareil, et rien d’autre',async()=>{
  const {me,site,mailed,code}=await guarded(),visit=await mailed();
  await visit.second('000000');await visit.second(await code());
  const {row}=await me.write({...newPerson(),name:'Camille Secret'});await me.write(row,true);
  await me.send({backup:true});
  const {events}=await me.user.security({read:true}),names=events.map(({action})=>action);
  for(const action of ['login','loginRefused','doubleOn','issuer','erased','backup'])assert.ok(names.includes(action),action);
  for(const line of events){assert.deepEqual(Object.keys(line).sort(),['action','at','device']);assert.ok(traces[line.action])}
  const dump=JSON.stringify(site.sqlite.prepare('SELECT * FROM events').all());
  for(const word of ['Camille',lea,'203.0.113','Mozilla'])assert.ok(!dump.includes(word),word);
});

test('Emporter toutes ses fiches laisse une trace, même compte fermé, et seulement à qui en a le droit',async()=>{
  const me=await shop(),last=()=>me.site.sqlite.prepare('SELECT action FROM events ORDER BY at DESC,rowid DESC').get().action,seen=()=>me.site.sqlite.prepare("SELECT COUNT(*) AS n FROM events WHERE action='taken'").get().n;
  const done=await me.send({taken:true});assert.equal(done.status,200);assert.equal(last(),'taken');assert.equal((await me.read()).rows.filter(r=>r.kind==='backup').length,0,'ce dossier ne remplace pas la sauvegarde');
  me.site.sqlite.prepare("UPDATE members SET role='bureau'").run();assert.equal((await me.send({taken:true})).status,422);assert.equal(seen(),1);
  me.site.sqlite.prepare("UPDATE members SET role='gerant'").run();for(const body of [{taken:false},{taken:true,backup:true}])assert.notEqual((await me.send(body)).status,200);
  const {space}=await me.read();await me.user.closing(true,space);assert.equal((await me.send({taken:true})).status,200);assert.equal(seen(),2);
});
test('Une action refusée ne laisse pas de trace, une action faite en laisse une',async()=>{
  const me=await shop(),{row}=await me.write({...newPerson(),name:'Camille'}),count=()=>me.site.count('events'),before=count();
  assert.equal((await me.write({...row,rev:9},true)).status,409);
  assert.equal((await me.bill({action:'seller',value:{...seller,rev:9}})).status,409);
  assert.equal(count(),before);
  assert.equal((await me.write(row,true)).status,200);
  assert.equal(count(),before+1);
});

test('L’activité d’une entreprise ne se lit pas depuis une autre, et s’efface après douze mois ou à la fermeture',async()=>{
  const site=openSite(lea+','+paul),mine=await shop(seller,site,lea),his=await shop(seller,site,paul);
  await mine.send({backup:true});
  assert.ok(!(await his.user.security({read:true})).events.some(({action})=>action==='backup'));
  site.sqlite.prepare('INSERT INTO events (company,account,at,action,device) SELECT company,account,?,?,? FROM members').run(Date.now()-366*oneDay,'login','Vieil appareil');
  await site.night(Date.now());
  assert.equal(site.sqlite.prepare("SELECT COUNT(*) AS n FROM events WHERE device='Vieil appareil'").get().n,0);
  assert.ok(site.count('events')>0);
});

test('Déconnecter tous les appareils se note, et ne touche que ses propres sessions',async()=>{
  const site=openSite(lea+','+paul),mine=await shop(seller,site,lea),his=await shop(seller,site,paul);
  assert.equal((await mine.user.call('/api/logout',post({everywhere:true}))).status,200);
  assert.equal((await mine.user.records()).status,401);assert.equal((await his.user.records()).status,200);
  assert.equal(site.sqlite.prepare("SELECT COUNT(*) AS n FROM events WHERE action='everywhere'").get().n,1);
});

test('Trop d’enregistrements d’un coup : le serveur demande d’attendre, une panne du compteur ne bloque personne',async()=>{
  const me=await shop(),keys=[];
  me.site.pace={limit:async({key})=>{keys.push(key);return {success:false}}};
  assert.equal((await me.write({...newPerson(),name:'Camille'})).status,429);
  assert.deepEqual(keys,[me.site.sqlite.prepare('SELECT id FROM accounts').get().id]);
  me.site.pace={limit:async()=>{throw Error('panne')}};
  assert.equal((await me.write({...newPerson(),name:'Camille'})).status,200);
  assert.equal(firm.name,'Martin Plomberie');
});

test('Le nom de l’appareil suffit à le reconnaître, sans le navigateur exact',()=>{
  for(const [agent,name] of [
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Mobile/15E148 Safari/604.1','iPhone, Safari'],
    ['Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36','Android, Chrome'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','Windows, Edge'],
    ['','Appareil inconnu'],['curl/8','Appareil inconnu']])assert.equal(deviceName(agent),name);
});
