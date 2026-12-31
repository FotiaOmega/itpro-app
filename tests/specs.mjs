import {test} from 'node:test';
import assert from 'node:assert/strict';
import {device as object,trades} from '../app/trades.ts';
import {boxes,sheetOf,sheets,specsSchema} from '../app/specs.ts';
import {alertsOf,atHeart,careText,cleaned,historyOf,kmIn,needsKm,nextCare,objectOf,objectText,readingsOf,specText,specsText,withReadings} from '../app/followed.ts';
import {newDevice,newPerson,newVisit,recordSchema,shift} from '../app/model.ts';
import {arrange} from '../app/model.ts';
import {deviceFor,newCompany} from '../app/company.ts';
import {accept,jobFrom,newQuote} from '../app/quotes.ts';
import {makeInvoice,newDraft} from '../app/invoicing.ts';
import {makePDF} from '../app/billPdf.ts';
import {facturxXml} from '../app/facturx.ts';
import {makeQuotePDF} from '../app/quotePdf.ts';
import {objectIn} from '../app/quoteWords.ts';
import {makeReportPDF} from '../app/reportPdf.ts';
import {translated} from '../app/glossary.ts';
import {withTongue} from '../app/tongues.ts';
import {jobFor} from '../app/words.ts';
import {pdfWords} from './support/pdf.mjs';
import {day,seller,shop} from './support/shop.mjs';

// Une chaudière n'a pas de kilométrage, une voiture n'a pas de conduit de fumée : chaque chose suivie a ses propres cases, décrites une seule fois pour tous les métiers.
const plain=s=>s.replace(/[\s\u00a0\u202f]+/g,' '),followed=Object.entries(trades).filter(([,t])=>t.follow);
const client={...newPerson(),name:'Alice Muller',rev:1};
const car=(more={})=>({...newDevice(client.id),label:'Renault Clio IV',family:'Voiture',serial:'AB-123-CD',rev:1,...more}),boiler=(more={})=>({...newDevice(client.id),label:'Viessmann Vitodens 100',family:'Chaudière gaz',serial:'7571234',rev:1,...more});
const job=(d,more={})=>({...newVisit(day,client.id),label:'Révision',device:d.id,rev:1,...more});

test('Chaque chose suivie, dans chaque métier, a des cases qui lui sont propres',()=>{
  const bare=[],used=new Set();
  for(const [trade,{devices}] of followed)for(const family of devices){
    const sheet=sheetOf(trade,family);
    if(family==='Autre')continue;
    if(!sheet.has.length&&!sheet.reads.length)bare.push(trade+' : '+family);
    // Une fiche reste courte : on la remplit debout, à côté de la machine.
    assert.ok(sheet.has.length<=8&&sheet.reads.length<=7,trade+' : '+family+', trop de cases');
    for(const id of [...sheet.has,...sheet.reads]){assert.ok(Object.hasOwn(boxes,id),id);used.add(id)}
  }
  assert.deepEqual(bare,[]);
  assert.deepEqual(Object.keys(boxes).filter(id=>!used.has(id)&&id!=='tank'),[],'une case que personne ne remplit');
  // Une fiche qui nomme une famille disparue ne servirait à rien.
  const names=new Set(followed.flatMap(([trade,{devices}])=>devices.flatMap(f=>[f,trade+':'+f])));assert.deepEqual(Object.keys(sheets).filter(name=>!names.has(name)),[]);
});
test('Une case se nomme en français, avec son unité, et n’existe pas deux fois',()=>{
  const names=Object.values(boxes).map(b=>b.label+' '+(b.unit??''));assert.deepEqual(names.filter((n,i)=>names.indexOf(n)!==i),[]);
  for(const [id,b] of Object.entries(boxes)){assert.match(id,/^[a-z][a-zA-Z0-9]*$/);assert.match(b.label,/^([A-ZÉ]|pH$)/,id);if(b.is==='choice')assert.ok(b.options.length>1,id);if(b.is==='number')assert.ok(b.max>b.min,id)}
  // Un code ou un mot de passe ne se range pas ici.
  assert.deepEqual(Object.values(boxes).filter(b=>/mot de passe|code pin|code secret|digicode/i.test(b.label)),[]);
});
test('Le serveur ne garde que des cases connues, avec une valeur possible',()=>{
  const ok=v=>specsSchema.safeParse(v).success;
  assert.ok(ok({km:84000,energy:'Diesel',vin:'VF1ABCDEF12345678',first:'2019-04-02'}));assert.ok(ok({}));assert.ok(ok({ph:7.2,cold:-18.5,ownerCard:true}));
  for(const wrong of [{km:-1},{km:84000.5},{km:'84000'},{energy:'Charbon'},{vin:'x'.repeat(200)},{first:'hier'},{zorglub:1},{ph:7.234},{ownerCard:false},{vin:''},{toString:'x'},{constructor:1}])assert.ok(!ok(wrong),JSON.stringify(wrong));
  // La fiche d'avant s'ouvre encore, et une fiche remplie aussi.
  assert.ok(recordSchema.safeParse(car()).success);assert.ok(recordSchema.safeParse(car({specs:{km:84000},every:12})).success);assert.ok(recordSchema.safeParse(job(car(),{specs:{km:84500}})).success);
  assert.ok(!recordSchema.safeParse(car({every:0})).success);assert.ok(!recordSchema.safeParse(job(car(),{device:'x'})).success);
  // Une case vidée disparaît, et une fiche sans aucune case n'en garde pas la trace.
  assert.deepEqual(cleaned({km:'84 000',vin:'  ',tyres:' 205/55 R16 ',ownerCard:false}),{km:84000,tyres:'205/55 R16'});assert.equal(cleaned({vin:''}),undefined);
  assert.deepEqual(cleaned({ph:'7,2',year:'2019'}),{ph:7.2,year:2019});assert.equal(cleaned({km:'beaucoup'}),null,'un nombre illisible se signale');
});
test('Chaque valeur se lit avec son unité, et une année sans espace',()=>{
  assert.equal(plain(specText('km',84000)),'84 000 km');assert.equal(specText('year',2019),'2019');assert.equal(plain(specText('co',9)),'9 ppm');assert.equal(specText('ownerCard',true),'Oui');assert.equal(specText('first','2019-04-02'),'2 avril 2019');assert.equal(plain(specText('ph',7.2)),'7,2');
  assert.deepEqual(specsText({km:84000,energy:'Diesel'}).map(plain),['Kilométrage : 84 000 km','Énergie : Diesel']);
  // Une fiche garde ce qu'un ancien métier y a écrit, dans l'ordre où les cases sont décrites.
  assert.equal(specsText({ph:7.2,km:10}).length,2);
});
test('Un document dit de quel véhicule ou de quel appareil il parle, avec le kilométrage au compteur',()=>{
  assert.equal(plain(objectText(car(),trades.mecanicien.follow,{km:84000})),'Véhicule : Renault Clio IV, AB-123-CD, 84 000 km au compteur');
  assert.equal(objectText(car(),trades.mecanicien.follow),'Véhicule\u00a0: Renault Clio IV, AB-123-CD');
  // Sans relevé du jour, le dernier kilométrage connu ne se fait pas passer pour celui d'aujourd'hui.
  assert.equal(objectText(car({specs:{km:80000}}),trades.mecanicien.follow),'Véhicule\u00a0: Renault Clio IV, AB-123-CD');
  assert.equal(plain(objectText(boiler(),object)),'Appareil : Viessmann Vitodens 100, nº 7571234');
  assert.equal(plain(objectText({...boiler(),label:'Carrelage salon',serial:'GR-60'},trades.carreleur.follow)),'Élément : Carrelage salon, réf. GR-60');
  assert.ok(objectText(car({label:'a'.repeat(120),serial:'b'.repeat(100)}),trades.mecanicien.follow,{km:9999999}).length<=200);
});
test('Du devis au travail, puis à la facture, le véhicule et son kilométrage suivent sans rien retaper',()=>{
  const d=car(),follow=trades.mecanicien.follow,q={...newQuote({...newCompany(),trade:'mecanicien'},day,client.id,seller),label:'Freins avant',lines:[{label:'Plaquettes',qty:1,unit:18000,rate:0}],device:d.id,object:objectText(d,follow,{km:84000}),seq:1};
  assert.ok(recordSchema.safeParse(q).success);const signed=accept(q,{accepted:day,signer:'Alice',signature:''},seller,client),v=jobFrom(signed,day);assert.equal(v.device,d.id);
  assert.equal(newDraft({...v,state:'fini'},client,seller,day,signed).object,q.object);
  // Un kilométrage relevé le jour du travail passe avant celui du devis.
  assert.equal(plain(newDraft({...v,state:'fini',specs:{km:84120}},client,seller,day,signed,undefined,[],objectText(d,follow,{km:84120})).object),'Véhicule : Renault Clio IV, AB-123-CD, 84 120 km au compteur');
  assert.ok(!Object.hasOwn(newDraft({...newVisit(day,client.id),label:'x',price:100},client,seller,day),'object'));
});
test('Les relevés d’un travail mettent à jour la fiche, et un compteur qui recule se voit',()=>{
  const d=car({specs:{km:84000,energy:'Diesel'}}),v=job(d);
  assert.deepEqual(readingsOf('mecanicien',d),sheetOf('mecanicien','Voiture').reads);
  const [visit,device]=withReadings(v,d,{km:84500,pads:40});assert.deepEqual(visit.specs,{km:84500,pads:40});assert.deepEqual(device.specs,{km:84500,energy:'Diesel'},'seules les cases de la fiche y vont');
  assert.deepEqual(withReadings(v,car({specs:{energy:'Diesel'}}),undefined)[0].specs,undefined);
  assert.match(plain(alertsOf({km:80000},d)[0]),/84 000 km/);assert.deepEqual(alertsOf({km:85000},d),[]);
  // Un relevé plus ancien n'écrase pas le dernier.
  assert.deepEqual(withReadings({...v,date:shift(day,-400)},{...d,seen:day},{km:70000})[1].specs.km,84000);
});
test('Le monoxyde de carbone suit les seuils de l’arrêté du 15 septembre 2009',()=>{
  const d=boiler(),say=co=>alertsOf({co},d).join(' ');
  assert.equal(say(0),'');assert.equal(say(9.9),'');assert.match(say(10),/anormale/);assert.match(say(49.9),/anormale/);assert.match(say(50),/danger grave et immédiat/i);assert.match(say(50),/à l’arrêt/);
});
test('Le prochain entretien se propose d’après le rythme noté sur la fiche',()=>{
  const d=boiler({every:12}),v=job(d,{state:'fini',date:'2026-12-31'});
  assert.equal(nextCare(v,d),'2027-12-31');assert.equal(nextCare({...v,date:'2028-02-29'},d),'2029-02-28');
  assert.equal(nextCare({...v,state:'plan'},d),'');assert.equal(nextCare(v,boiler()),'');assert.equal(nextCare(v,{...d,maintenance:'2028-01-15'}),'','une date plus lointaine déjà notée reste');
  assert.match(careText('chauffagiste','Chaudière gaz'),/tous les ans/);assert.match(careText('ramoneur','Insert'),/an/);assert.equal(careText('mecanicien','Voiture'),'');
});
test('L’historique d’une chose suivie réunit ses travaux, du plus récent au plus ancien',()=>{
  const d=car(),old=job(d,{date:'2026-01-10',state:'fini',specs:{km:70000},work:'Vidange'}),last=job(d,{date:'2026-06-10',state:'fini',specs:{km:78000}}),other=job(car(),{state:'fini'}),dropped=job(d,{state:'annule'});
  const rows=arrange([client,d,old,last,other,dropped]);assert.deepEqual(historyOf(rows,d).map(v=>v.id),[last.id,old.id]);
});
test('Le serveur enregistre les cases d’un véhicule, et refuse ce qu’il ne connaît pas',async()=>{
  const me=await shop(),owner=(await me.read()).rows.find(r=>r.kind==='person'),d={...newDevice(owner.id),label:'Clio',family:'Voiture',specs:{km:84000}};
  assert.equal((await me.write(d)).status,200);assert.equal((await me.write({...newDevice(owner.id),label:'Clio',family:'Voiture',specs:{zorglub:1}})).status,422);
  const {rows}=await me.read();assert.deepEqual(rows.find(r=>r.id===d.id).specs,{km:84000});
});

test('Chaque document nomme le véhicule et son kilométrage, dans la langue du client aussi',async()=>{
  const d=car(),object=objectText(d,trades.mecanicien.follow,{km:84000}),read=async bytes=>plain(pdfWords(await bytes)),q={...newQuote({...newCompany(),trade:'mecanicien'},day,client.id,seller),label:'Remplacement des plaquettes de frein',lines:[{label:'Remplacement des plaquettes de frein',qty:1,unit:18000,rate:0}],device:d.id,object,seq:4};
  const sides={issuer:seller,buyer:client.name,address:'',place:'à l’atelier'},own=plain(object);
  assert.ok((await read(makeQuotePDF(q,sides))).includes(own));assert.ok(!/au compteur/.test(await read(makeQuotePDF({...q,object:undefined},sides))));
  const told=await read(makeQuotePDF(withTongue(q,'de',translated),sides));assert.ok(told.includes(own));assert.ok(told.includes('Fahrzeug: Renault Clio IV, AB-123-CD, Kilometerstand 84 000 km'),told.slice(-900));
  const v={...jobFrom(accept(q,{accepted:day,signer:'Alice',signature:''},seller,client),day),state:'fini'},bill=makeInvoice(seller,{...newDraft(v,client,seller,day,q),buyerSiren:'123456782',business:true},day,day,4);
  assert.ok((await read(makePDF(bill))).includes(own));assert.ok(plain(facturxXml(bill)).includes('Véhicule : Renault Clio IV, AB-123-CD, 84 000 km au compteur'));
  const report=await makeReportPDF({v:{...v,work:'Plaquettes changées.',specs:{km:84000,pads:100}},owner:{name:'Garage',lines:[]},client:{name:'Alice',lines:[]},job:jobFor('mecanicien'),place:'',cover:'',shots:[],object});
  const text=plain(pdfWords(report.bytes));assert.ok(text.includes(own));assert.match(text,/Plaquettes de frein restantes : 100 %/);
});
test('Les mots « appareil », « élément » et « animal » se disent aussi dans chaque langue',()=>{
  assert.equal(plain(objectIn('en',objectText(boiler(),object))),'Appliance: Viessmann Vitodens 100, no. 7571234');assert.equal(plain(objectIn('de',objectText(boiler(),object))),'Gerät: Viessmann Vitodens 100, Nr. 7571234');
  assert.equal(plain(objectIn('de',objectText({label:'Rex',serial:''},trades.toiletteur.follow))),'Tier: Rex');assert.equal(plain(objectIn('en',objectText({label:'Salon',serial:'GR-60'},trades.carreleur.follow))),'Item: Salon, ref. GR-60');
  // Un texte écrit à la main reste tel quel.
  assert.equal(objectIn('de','La voiture bleue'),'La voiture bleue');
});

test('La facture reprend ce que l’on sait de plus récent : le relevé du jour, sinon le devis, sinon la fiche',()=>{
  const d=car({specs:{km:80000}}),follow=trades.mecanicien.follow,rows=arrange([client,d]),q={object:objectText(d,follow,{km:84000})};
  assert.equal(kmIn(q.object),84000);assert.equal(kmIn('Véhicule\u00a0: Clio'),undefined);assert.equal(kmIn(undefined),undefined);
  assert.equal(kmIn(objectOf(rows,job(d,{specs:{km:84120}}),follow,q)),84120);assert.equal(objectOf(rows,job(d),follow,q),q.object);
  assert.equal(objectOf(rows,job(d),follow),'Véhicule\u00a0: Renault Clio IV, AB-123-CD');assert.equal(objectOf(rows,{...job(d),device:undefined},follow),'');
  // La fiche a été effacée : ce que le devis disait reste. Celle d'un autre client ne se montre pas.
  assert.equal(objectOf(arrange([client]),job(d),follow,q),q.object);assert.equal(objectOf(arrange([client,{...d,clientId:client.id.replace(/^./,'0')}]),job(d),follow),'');
});
test('Le kilométrage se demande aux métiers de la mécanique et de la tôlerie, et la fiche se propose là où elle est au cœur du travail',()=>{
  assert.deepEqual(Object.keys(trades).filter(needsKm).sort(),['carrossier','mecanicien','moto','pneus','preparateur','vitrageauto']);
  for(const trade of ['mecanicien','detailing','velo','informatique','smartphone','chauffagiste','toiletteur'])assert.ok(atHeart(trade),trade);
  for(const trade of ['peintre','carreleur','electricien','plombier','coiffeur','graphiste'])assert.ok(!atHeart(trade),trade);
});

test('Une fiche neuve porte le type le plus courant du métier : ses cases se voient sans rien chercher',()=>{
  for(const [trade,{devices}] of followed){
    const fresh=deviceFor({...newCompany(),trade},client.id);assert.equal(fresh.family,devices[0],trade);assert.equal(fresh.clientId,client.id);
    assert.ok(sheetOf(trade,fresh.family).has.length>0,trade+' : '+fresh.family+' n’a aucune case');
  }
});
