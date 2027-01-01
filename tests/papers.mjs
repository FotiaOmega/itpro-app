import {createHash} from 'node:crypto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument} from 'pdf-lib';
import {newCompany} from '../app/company.ts';
import {newRow} from '../app/kinds.ts';
import {arrange,newPerson,newVisit,recordSchema,shift,today} from '../app/model.ts';
import {attached,catOf,healthOf,left,maxFile,newest,papersDue,renewed,replaced,sizeText,spaceNotice,wanted} from '../app/papers.ts';
import {joinPdf} from '../app/joinPdf.ts';
import {dropPieces,enclose} from '../app/pieces.ts';
import {giga,offers} from '../app/plans.ts';
import {cleanVideo} from '../app/mp4.ts';
import {bucket,openSite,post} from './support/site.mjs';
import {jpeg} from './support/image.mjs';

// Les documents : les papiers de l'entreprise, ceux d'un client ou d'un travail, leurs échéances et la place qu'ils prennent.
const day=today(),firm={...newCompany(),name:'Martin Plomberie',contact:'Paul Martin',modules:[...newCompany().modules,'papers','team']};
const made=async(text='Attestation')=>{const pdf=await PDFDocument.create();pdf.addPage([595,842]).drawText(text);return new Uint8Array(await pdf.save())};
const doc=(more={})=>({...newRow('doc',{label:'Attestation décennale',cat:'decennale',...more})});
const sum=bytes=>createHash('sha256').update(bytes).digest('hex');
async function shop({open=true}={}){
  const site=openSite('patron@exemple.fr voisin@exemple.fr lea@exemple.fr'),boss=await site.enter('patron@exemple.fr');
  if(open)Object.assign(site,bucket());
  await boss.company(firm);const {space}=await boss.read();
  const write=async(row,who=boss,at=space,remove=false)=>{const r=await who.write(row,at,remove);return {status:r.status,...await r.json()}};
  const save=async(row,remove)=>{const r=await write(row,boss,space,remove);assert.equal(r.status,200,r.message);return r.row};
  // Comme l'application : le fichier part tel quel, et l'adresse porte son document et son empreinte.
  const push=async(id,bytes,{type='application/pdf',who=boss,at=space,hash=sum(bytes),long=bytes.length}={})=>{
    const r=await who.call('/api/files?'+new URLSearchParams({id,hash}),{method:'POST',body:new Blob([bytes]),headers:{'Content-Type':type,...(long===null?{}:{'Content-Length':String(long)}),'X-App-Request':'manager','X-App-Space':at}});
    return {status:r.status,...await r.json()};
  };
  const get=(id,who=boss,headers={})=>who.call('/api/files?id='+id,{headers});
  return {site,boss,space,write,save,push,get,raw:id=>site.sqlite.prepare('SELECT payload FROM records WHERE id=?').get(id)?.payload??''};
}

test('Un papier de l’entreprise prévient trente jours avant, et son remplaçant le fait taire',()=>{
  const at=(until,more={})=>({...doc({until,...more}),rev:1}),rows=arrange([at(shift(day,31),{label:'Loin'}),at(shift(day,30),{label:'Bientôt',cat:'rcpro'}),at('',{label:'Sans date',cat:'rib'}),at(shift(day,-9),{label:'Ancienne',cat:'vigilance'}),at(shift(day,300),{label:'Nouvelle',cat:'vigilance'}),at(shift(day,-1),{label:'Premier label',cat:'label'}),at(shift(day,300),{label:'Second label',cat:'label'})]);
  assert.deepEqual([shift(day,31),shift(day,30),day,shift(day,-1),''].map(until=>healthOf({until},day)),['ok','soon','soon','over','']);
  // Deux labels valent ensemble : le second ne remplace pas le premier. Une attestation, si.
  assert.deepEqual(papersDue(rows,day).map(d=>d.label).sort(),['Bientôt','Premier label']);
  assert.equal(newest(rows,'vigilance').label,'Nouvelle');assert.deepEqual(rows.more.doc.filter(d=>replaced(rows,d)).map(d=>d.label),['Ancienne']);
  // Ce qu'on demande à un plombier, et à un informaticien : la décennale est une affaire de bâtiment.
  assert.deepEqual([wanted(rows,'plombier'),wanted(arrange([]),'informatique')],[['kbis'],['rcpro','kbis','rib']]);
  // Le document d'un client n'alerte personne sur l'accueil : sa date est la sienne.
  assert.deepEqual(papersDue(arrange([at(shift(day,2),{clientId:crypto.randomUUID()})]),day),[]);
  // Renouveler repart de la même fiche, sans son fichier ni sa date.
  const next=renewed({...at(shift(day,2),{joined:true,number:'C-12'}),size:9,type:'pdf',hash:'a'.repeat(64)});assert.deepEqual([next.rev,next.label,next.cat,next.number,next.joined,next.until,next.size,next.hash],[0,'Attestation décennale','decennale','C-12',true,'',0,'']);
});
test('Un fichier se range tout seul d’après son nom',()=>{
  const found=(name,own=true)=>catOf(name,own);
  assert.deepEqual(['Attestation RC décennale 2027.pdf','rcpro_axa.pdf','EXTRAIT-KBIS.pdf','RIB pro.pdf','attestation urssaf.pdf','Certificat RGE.pdf','scan0001.pdf'].map(name=>found(name)),['decennale','rcpro','kbis','rib','vigilance','label','autre']);
  assert.deepEqual(['Plan salle de bain.pdf','facture leroy.pdf','VID_2027.mp4','IMG_0012.jpg','contrat entretien.pdf','rapport.pdf','lettre.pdf','distribution.pdf'].map(name=>found(name,false)),['plan','facture','photo','photo','contrat','rapport','courrier','autre']);
});
test('Seuls les papiers valables et déposés partent avec un devis',()=>{
  const file={size:900,type:'pdf',hash:'a'.repeat(64)},one=(more)=>({...doc({joined:true,...more}),rev:1}),rows=arrange([one({label:'Bonne',until:shift(day,40),...file}),one({label:'Périmée',cat:'rcpro',until:shift(day,-1),...file}),one({label:'Sans fichier',cat:'rib'}),{...one({label:'Pas joint',cat:'kbis',...file}),joined:false}]);
  assert.deepEqual(attached(rows,day).map(d=>d.label),['Bonne']);
  // Une attestation renouvelée part à la place de l'ancienne, pas avec elle.
  assert.deepEqual(attached(arrange([one({label:'2026',until:shift(day,5),...file}),one({label:'2027',until:shift(day,370),...file})]),day).map(d=>d.label),['2027']);
  assert.ok(!recordSchema.safeParse(one({clientId:crypto.randomUUID()})).success,'un papier de client ne se joint pas aux devis des autres');
  assert.ok(!recordSchema.safeParse({...doc({shown:true}),rev:1}).success,'montrer à quel client ?');
  // Un dossier de litige se prépare contre un client : il ne se montre pas dans son espace.
  const his={clientId:crypto.randomUUID(),shown:true};assert.ok(recordSchema.safeParse({...doc({cat:'rapport',...his}),rev:1}).success);assert.ok(!recordSchema.safeParse({...doc({cat:'dossier',...his}),rev:1}).success);
});
test('Le devis et ses pièces font un seul PDF. Une pièce illisible n’empêche pas le devis',async()=>{
  const main=await made('Devis'),{bytes,lost}=await joinPdf(main,[{label:'Décennale',type:'pdf',bytes:await made()},{label:'RIB',type:'jpg',bytes:new Uint8Array(jpeg)},{label:'Cassé',type:'pdf',bytes:new TextEncoder().encode('%PDF-1.4 rien')}]);
  assert.deepEqual([(await PDFDocument.load(bytes)).getPageCount(),lost],[3,['Cassé']]);
});
test('Un papier périmé ou sans fichier ne part pas, et l’artisan le voit. Un papier lu une fois ne se relit pas',async()=>{
  const file={size:900,type:'pdf',hash:'a'.repeat(64)},one=more=>({...doc({joined:true,...more}),rev:1}),rows=arrange([one({label:'Bonne',until:shift(day,40),...file}),one({label:'Périmée',cat:'rcpro',until:shift(day,-1),...file}),one({label:'Vide',cat:'rib'}),{...one({label:'Pas cochée',cat:'kbis'}),joined:false}]);
  assert.deepEqual(left(rows,day).map(d=>d.label).sort(),['Périmée','Vide']);
  const main=await made('Devis'),good=await made(),asked=[],read=async id=>{asked.push(id);if(id==='absent')throw Error('réseau');return good},pages=async bytes=>(await PDFDocument.load(bytes)).getPageCount();
  const list=[{id:'a',label:'A',type:'pdf',hash:'h1'},{id:'absent',label:'B',type:'pdf',hash:'h2'},{id:'film',label:'C',type:'mp4',hash:'h3'}],first=await enclose(main,list,read);
  assert.deepEqual([await pages(first.bytes),first.lost,asked],[2,['B'],['a','absent']]);
  await enclose(main,list,read);assert.deepEqual(asked,['a','absent','absent'],'seul celui qui manquait se redemande');
  dropPieces();await enclose(main,list.slice(0,1),read);assert.equal(asked.at(-1),'a','une session fermée ne laisse rien en mémoire');
  assert.deepEqual(await enclose(main,[],read),{bytes:main,lost:[]});
});
test('Le fichier d’un document : rangé une fois, relu par cette entreprise seulement, et jamais inventé',async()=>{
  const me=await shop(),other=await me.site.enter('voisin@exemple.fr');await other.company(firm);const {space:elsewhere}=await other.read(),pdf=await made();
  // Ce que le serveur écrit seul ne s'envoie pas : ni taille, ni empreinte.
  const row=await me.save(doc({size:9,type:'pdf',hash:'a'.repeat(64),from:'client',at:new Date().toISOString()}));
  assert.deepEqual([row.size,row.type,row.hash,row.from,row.at],[0,'','','nous','']);
  assert.equal((await me.get(row.id)).status,404);
  assert.equal((await me.push(row.id,pdf,{who:other,at:elsewhere})).status,404,'la fiche d’un autre');
  assert.equal((await me.push(row.id,pdf,{who:other})).status,412,'l’espace d’un autre');
  assert.equal(me.site.photos.size,0,'un refus ne range rien');
  const sent=await me.push(row.id,pdf);assert.equal(sent.status,200,sent.message);
  assert.deepEqual([sent.row.size,sent.row.type,sent.row.rev,sent.row.hash],[pdf.length,'pdf',2,sum(pdf)]);assert.ok(Date.parse(sent.row.at)>0);
  assert.ok(!/\d\.0[,}]/.test(me.raw(row.id)),'SQLite écrirait « 900.0 »');
  // La réponse s'était perdue : le même envoi rend la même fiche, sans rien ajouter.
  const again=await me.push(row.id,pdf);assert.deepEqual([again.status,again.row.rev,me.site.photos.size],[200,2,1]);
  const seen=await me.get(row.id);assert.equal(seen.status,200);
  assert.deepEqual(['Content-Type','X-Content-Type-Options','Content-Disposition'].map(h=>seen.headers.get(h)),['application/pdf','nosniff',"inline; filename*=UTF-8''Attestation%20d%C3%A9cennale.pdf"]);
  assert.match(seen.headers.get('Cache-Control'),/no-store/);assert.match(seen.headers.get('Content-Security-Policy'),/default-src 'none'/);
  assert.deepEqual(new Uint8Array(await seen.arrayBuffer()),pdf);
  assert.equal((await me.get(row.id,other)).status,404);
  assert.equal((await me.site.browser()('/api/files?id='+row.id)).status,401);
  assert.equal((await me.boss.call('/api/files?id='+row.id,{headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);
  assert.equal((await me.push(row.id,await made('Autre'))).status,409,'un fichier déposé ne se remplace pas : il se renouvelle');assert.equal(me.site.photos.size,1,'et le refus ne laisse rien derrière lui');
  // Corriger le nom garde le fichier. Changer sa taille ou son empreinte ne change rien.
  const kept=await me.save({...sent.row,label:'Décennale 2027',size:1,hash:'b'.repeat(64),from:'client'});
  assert.deepEqual([kept.label,kept.size,kept.hash,kept.from],['Décennale 2027',pdf.length,sum(pdf),'nous']);
  // La fiche effacée, son fichier ne se lit plus, et la nuit l'enlève.
  await me.save(kept,true);assert.equal((await me.get(row.id)).status,404);
  await me.site.nightPhotos(Date.now()+7_200_000);assert.equal(me.site.photos.size,0);
});
test('Un fichier se vérifie à son contenu, pas à son nom',async()=>{
  const me=await shop(),row=await me.save(doc()),html=new TextEncoder().encode('<html><script>alert(1)</script>'),status=async(...ask)=>(await me.push(row.id,...ask)).status;
  assert.equal(await status(html),422);assert.equal(await status(html,{type:'text/html'}),415);assert.equal(await status(html,{type:'image/jpeg'}),422);assert.equal(await status(html,{type:'video/mp4'}),422);
  // L'empreinte annoncée est celle que le rangement vérifie : un envoi abîmé en route est refusé.
  assert.equal(await status(await made(),{hash:'a'.repeat(64)}),422);
  assert.equal(await status(await made(),{long:maxFile.pdf+1}),413);assert.equal(await status(await made(),{long:null}),411);
  assert.deepEqual([JSON.parse(me.raw(row.id)).size,me.site.photos.size],[0,0]);
  assert.equal(await status(jpeg,{type:'image/jpeg'}),200);assert.equal((await me.get(row.id)).headers.get('Content-Type'),'image/jpeg');
  const closed=await shop({open:false}),plain=await closed.save(doc({until:day}));
  assert.equal((await closed.push(plain.id,await made())).status,503,'sans rangement, la fiche et son rappel marchent quand même');
});
const box=(type,...parts)=>{const body=parts.map(p=>typeof p==='string'?new TextEncoder().encode(p):p),size=8+body.reduce((n,p)=>n+p.length,0),out=new Uint8Array(size);new DataView(out.buffer).setUint32(0,size);out.set(new TextEncoder().encode(type),4);let at=8;for(const p of body){out.set(p,at);at+=p.length}return out};
const film=()=>{const place='+48.0800+007.3600/';return new Uint8Array(Buffer.concat([box('ftyp','isom0000mp42'),box('moov',box('mvhd','x'.repeat(100)),box('udta',box('©xyz',place)),box('trak',box('tkhd','t'),box('udta','Téléphone de Paul'))),box('uuid','LIEU'+place),box('mdat','IMAGES'.repeat(40))]))};
test('Une vidéo perd le lieu et l’appareil inscrits dedans, sans que ses images bougent',()=>{
  const before=film(),after=cleanVideo(before.slice()),text=Buffer.from(after).toString('latin1');assert.equal(after.length,before.length);assert.ok(!/48\.08|Paul|xyz/.test(text));assert.equal(text.indexOf('IMAGES'),Buffer.from(before).toString('latin1').indexOf('IMAGES'));assert.ok(text.includes('mvhd')&&text.includes('tkhd'));
  for(const bad of [new Uint8Array(4),box('moov','x'),new Uint8Array([...box('ftyp','isom'),0,0,0,2,1,1,1,1]),before.slice(0,before.length-9)])assert.equal(cleanVideo(bad),null);
});
test('Une vidéo se lit par morceaux : un iPhone le demande',async()=>{
  const me=await shop(),row=await me.save(doc({label:'Visite du chantier',cat:'photo'})),sent=await me.push(row.id,film(),{type:'video/mp4'});assert.equal(sent.status,200,sent.message);assert.equal(sent.row.type,'mp4');
  const whole=await me.get(row.id);assert.equal(whole.headers.get('Accept-Ranges'),'bytes');assert.equal(whole.headers.get('Content-Type'),'video/mp4');
  const part=await me.get(row.id,me.boss,{Range:'bytes=4-7'});assert.deepEqual([part.status,part.headers.get('Content-Range'),part.headers.get('Content-Length'),await part.text()],[206,'bytes 4-7/'+sent.row.size,'4','ftyp']);
  const tail=await me.get(row.id,me.boss,{Range:'bytes=-6'});assert.equal(await tail.text(),'IMAGES');assert.equal((await me.get(row.id,me.boss,{Range:'bytes=99999-'})).status,416);
});
test('Un technicien lit les documents de ses travaux, jamais les papiers de l’entreprise ni une facture',async()=>{
  const me=await shop(),alice=await me.save({...newPerson(),name:'Alice'}),bob=await me.save({...newPerson(),name:'Bob'});
  await me.boss.call('/api/team',post({action:'invite',email:'lea@exemple.fr',name:'Léa',role:'terrain',rights:''},{'X-App-Space':me.space}));const lea=await me.site.enter('lea@exemple.fr'),{invites}=await lea.read();await lea.call('/api/team',post({action:'join',id:invites[0].id}));const {me:self}=await lea.read();
  const job=await me.save({...newVisit(day,alice.id),label:'Chauffe-eau',who:[self.id]}),his=await me.save({...newVisit(day,bob.id),label:'Fuite'}),all={};
  for(const [name,more] of Object.entries({plan:{cat:'plan',clientId:alice.id,visitId:job.id},facture:{cat:'facture',clientId:alice.id,visitId:job.id},autre:{cat:'plan',clientId:bob.id,visitId:his.id},rib:{cat:'rib'}})){all[name]=await me.save(doc({label:name,...more}));await me.push(all[name].id,await made())}
  assert.deepEqual((await lea.read()).rows.filter(r=>r.kind==='doc').map(r=>r.label),['plan']);
  assert.deepEqual(await Promise.all(['plan','facture','autre','rib'].map(async name=>(await me.get(all[name].id,lea)).status)),[200,404,404,404]);
  assert.equal((await me.write(doc({label:'Le mien'}),lea,(await lea.read()).space)).status,422);
  assert.equal((await me.push(all.plan.id,await made(),{who:lea,at:(await lea.read()).space})).status,422);
});
test('La place se compte sur le serveur : photos et documents ensemble, avec une alerte avant la fin',async()=>{
  const me=await shop(),row=await me.save(doc()),pdf=await made(),fill=size=>me.site.sqlite.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT id,'photo:x','photo',NULL,1,json_object('kind','photo','id','photo:x','size',?1) FROM companies WHERE true ON CONFLICT(owner,id) DO UPDATE SET payload=json_set(payload,'$.size',?1)").run(BigInt(size));
  fill(2*giga-pdf.length+1);const full=await me.push(row.id,pdf);assert.equal(full.status,422);assert.match(full.message,/place/);assert.equal(me.site.photos.size,0);
  fill(2*giga-pdf.length);assert.equal((await me.push(row.id,pdf)).status,200);
  assert.deepEqual([spaceNotice(1.59*giga,2),!!spaceNotice(1.6*giga,2),/pleine/.test(spaceNotice(2*giga,2))],['',true,true]);
  assert.deepEqual([sizeText(900),sizeText(1_500_000),sizeText(giga)],['1\u00a0Ko','1,5\u00a0Mo','1\u00a0Go']);
  // Sans formule, rien n'entre : lire et effacer restent possibles.
  me.site.offers={...offers,open:true};me.site.sqlite.exec("DELETE FROM subscriptions");const next={...doc(),rev:0};
  assert.equal((await me.write(next)).status,402);assert.equal((await me.get(row.id)).status,200);
});
test('La nuit efface un fichier sans fiche, et garde les autres',async()=>{
  const me=await shop(),row=await me.save(doc());await me.push(row.id,await made());const [key]=me.site.photos.keys(),owner=key.slice(0,36),file=me.site.photos.get(key),empty=await me.save(doc({label:'Sans fichier'}));
  // Une fiche effacée, une fiche qui n'a jamais eu son fichier, et un envoi qui a perdu contre un autre.
  for(const lost of [crypto.randomUUID()+'-'+sum('a'),empty.id+'-'+sum('b'),row.id+'-'+sum('c')])me.site.photos.set(owner+'/'+lost,file);
  await me.site.nightPhotos(Date.now()+7_200_000);assert.deepEqual([...me.site.photos.keys()],[key]);
});
