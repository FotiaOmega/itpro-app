import {createHash} from 'node:crypto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCompany} from '../app/company.ts';
import {newRow} from '../app/kinds.ts';
import {offers} from '../app/plans.ts';
import {bucket,openSite,post} from './support/site.mjs';

// Transmettre un document, comme un dossier de litige, à quelqu'un qui n'a pas de compte : un lien secret, pour ce document seul, qui se coupe.
const bytes=new TextEncoder().encode('%PDF-1.7 dossier'),hash=createHash('sha256').update(bytes).digest('hex'),firm={...newCompany(),name:'Martin Plomberie',contact:'Paul Martin',phone:'0600000000',modules:[...newCompany().modules,'papers','team']};
async function shop(){
  const site=openSite('patron@exemple.fr voisin@exemple.fr lea@exemple.fr'),boss=await site.enter('patron@exemple.fr');Object.assign(site,bucket());await boss.company(firm);const {space}=await boss.read();
  const save=async(more={})=>{const r=await boss.write(newRow('doc',{label:'Dossier de litige',cat:'courrier',...more}),space);assert.equal(r.status,200);return (await r.json()).row};
  const doc=async more=>{const row=await save(more),r=await boss.call('/api/files?'+new URLSearchParams({id:row.id,hash}),{method:'POST',body:new Blob([bytes]),headers:{'Content-Type':'application/pdf','Content-Length':String(bytes.length),'X-App-Request':'manager','X-App-Space':space}});assert.equal(r.status,200);return (await r.json()).row};
  const say=async(body,{call=boss.call,at=''}={})=>{const r=await call('/api/share',post(body,at?{'X-App-Space':at}:{}));return {status:r.status,...await r.json()}},mine=body=>say(body,{at:space});
  return {site,boss,space,save,doc,say,mine,guest:site.browser(),read:(token,call)=>call('/api/share',post({action:'file',token}))};
}
test('Le lien donne ce document, et rien d’autre de l’entreprise',async()=>{
  const me=await shop(),row=await me.doc({notes:'SECRET-NOTE',number:'SECRET-NUMERO'}),{token,status}=await me.mine({action:'make',doc:row.id});assert.equal(status,200);assert.match(token,/^[\w-]{32}$/);
  assert.ok(!JSON.stringify(me.site.sqlite.prepare('SELECT * FROM passes').all()).includes(token),'la base ne garde que l’empreinte du lien');
  const seen=await me.say({action:'open',token},{call:me.guest});assert.deepEqual([seen.firm.name,seen.firm.phone,seen.paper.label,seen.paper.type,seen.paper.size],['Martin Plomberie','0600000000','Dossier de litige','pdf',bytes.length]);assert.doesNotMatch(JSON.stringify(seen),/SECRET/);
  const file=await me.read(token,me.guest);assert.equal(file.status,200);assert.equal(file.headers.get('content-type'),'application/pdf');assert.match(file.headers.get('cache-control'),/no-store/);assert.deepEqual(new Uint8Array(await file.arrayBuffer()),bytes);
});
test('L’artisan voit si le document a été ouvert, et coupe tous ses liens d’un coup',async()=>{
  const me=await shop(),row=await me.doc(),state=()=>me.mine({action:'state',doc:row.id});assert.deepEqual([(await state()).links,(await state()).seen],[0,'']);
  const {token}=await me.mine({action:'make',doc:row.id});await me.mine({action:'make',doc:row.id});assert.deepEqual([(await state()).links,(await state()).seen],[2,'']);
  await me.say({action:'open',token},{call:me.guest});assert.equal((await state()).seen,'','voir la page n’est pas ouvrir le document');
  await me.read(token,me.guest);const {seen}=await state();assert.ok(Math.abs(Date.parse(seen)-Date.now())<60_000);
  assert.equal((await me.mine({action:'cut',doc:row.id})).status,200);assert.equal((await me.say({action:'open',token},{call:me.guest})).status,404);assert.equal((await me.read(token,me.guest)).status,404);assert.equal((await state()).links,0);
});
test('Un lien périmé, un document effacé, un compte fermé ou un inconnu ne donnent rien',async()=>{
  const me=await shop(),row=await me.doc(),{token}=await me.mine({action:'make',doc:row.id}),open=async(t=token)=>(await me.say({action:'open',token:t},{call:me.guest})).status;
  assert.equal(await open(),200);assert.equal(await open('x'.repeat(32)),404);assert.equal((await me.say({action:'open',token:'court'},{call:me.guest})).status,404);
  me.site.now=()=>Date.now()+31*864e5;assert.equal(await open(),404);me.site.now=undefined;
  me.site.offers={...offers,open:true};me.site.sqlite.exec('DELETE FROM subscriptions');assert.equal(await open(),404);me.site.offers=undefined;assert.equal(await open(),200);
  const store=me.site.store;me.site.store=null;assert.equal(await open(),404);me.site.store=store;
  await me.boss.closing(true,me.space);assert.equal(await open(),404);await me.boss.closing(false,me.space);
  assert.equal((await me.boss.write(row,me.space,true)).status,200);assert.equal(await open(),404);
});
test('Seule l’entreprise prépare un lien, pour un document à elle et déjà déposé',async()=>{
  const me=await shop(),row=await me.doc(),bare=await me.save(),other=await me.site.enter('voisin@exemple.fr');await other.company(firm);const there=(await other.read()).space;
  assert.equal((await me.mine({action:'make',doc:bare.id})).status,404,'sans fichier, rien à transmettre');
  for(const action of ['make','cut','state']){assert.equal((await me.say({action,doc:row.id},{call:me.guest,at:me.space})).status,401);const r=await me.say({action,doc:row.id},{call:other.call,at:there});assert.ok(action==='make'?r.status===404:r.status===200&&!r.links,action)}
  assert.equal((await me.say({action:'make',doc:row.id},{at:there})).status,412,'une page d’un autre compte');
  // Un technicien ne transmet pas les papiers de l'entreprise.
  await me.boss.call('/api/team',post({action:'invite',email:'lea@exemple.fr',name:'Léa',role:'terrain',rights:''},{'X-App-Space':me.space}));const lea=await me.site.enter('lea@exemple.fr'),{invites}=await lea.read();await lea.call('/api/team',post({action:'join',id:invites[0].id}));
  assert.equal((await me.say({action:'make',doc:row.id},{call:lea.call,at:(await lea.read()).space})).status,422);
});
