import {test} from 'node:test';
import assert from 'node:assert/strict';
import {english} from '../app/clientEnglish.ts';
import {german} from '../app/clientGerman.ts';
import {french} from '../app/clientWords.ts';
import {translated,vocabulary} from '../app/glossary.ts';
import {measures} from '../app/lines.ts';
import {clock,counted,dated,tongueIds,untold,untranslated,withLines,withTongue} from '../app/tongues.ts';
import {trades} from '../app/trades.ts';
import {arrivalText} from '../app/arrival.ts';
import {messageFor} from '../app/activity.ts';
import {payMessage} from '../app/checkout.ts';
import {wakeText} from '../app/deals.ts';
import * as letters from '../app/letters.ts';
import {newVisit,recordSchema} from '../app/model.ts';
import {doorMessage} from '../app/portal.ts';
import {newRow} from '../app/kinds.ts';
import {renewalText} from '../app/recurring.ts';
import {newCompany} from '../app/company.ts';
import {callOut,rushMessage} from '../app/rush.ts';
import {surchargeLabel} from '../app/surcharge.ts';
import {makeQuotePDF} from '../app/quotePdf.ts';
import {accept,extraMessage,jobFrom,newQuote,quoteMessage,quoteTerms,signedText} from '../app/quotes.ts';
import {billWords,translation} from '../app/quoteWords.ts';
import {makePDF} from '../app/billPdf.ts';
import {facturxXml} from '../app/facturx.ts';
import {makeInvoice,newDraft} from '../app/invoicing.ts';
import {franchiseText} from '../app/seller.ts';
import {withdrawalForm,withdrawalNotice} from '../app/withdrawal.ts';
import {pdfWords} from './support/pdf.mjs';
import {readFileSync} from 'node:fs';
import {knownProblems,problemIn} from '../app/clientProblems.ts';
import {offers} from '../app/plans.ts';
import {shop as guestShop} from './support/guest.mjs';
import {client,day,firm,seller,vat} from './support/shop.mjs';
const neighbour='11111111-1111-4111-8111-111111111111';

// Un devis se lit aussi en allemand ou en anglais. Le vocabulaire traduit ce qu'il connaît, et laisse le reste à l'artisan : une ligne à moitié traduite tromperait.
test('Chaque prestation des 73 métiers a son nom en allemand et en anglais',()=>{
  const names=new Set(Object.values(trades).flatMap(t=>t.services.map(s=>s.label)));
  assert.ok(names.size>400,'trop peu de prestations relues');
  for(const tongue of tongueIds)assert.deepEqual([...names].filter(name=>!translated(name,tongue)),[],tongue);
});
test('Le vocabulaire est complet, sans doublon et sans reste de français',()=>{
  const {services,common,acts,things}=vocabulary(),all=[...services,...common,...acts,...things];
  for(const line of all){const parts=line.split('|');assert.ok(parts.length>=3&&parts.slice(0,3).every(p=>p&&p===p.trim()),line)}
  for(const list of [[...services,...common],acts,things]){const names=list.map(l=>l.split('|')[0].toLowerCase());assert.deepEqual(names.filter((n,i)=>names.indexOf(n)!==i),[])}
  for(const line of acts)assert.ok(line.split('|').slice(1).every(p=>p.includes('*')),line);
  // Des lettres ou des mots qui n'existent qu'en français.
  const french=/[àâêîôûëïœ]|(^|[\s(])(de|du|le|la|les|et|ou|pour|avec|sur|un|une|d’|l’)(?=[\s’)]|$)/i;
  assert.deepEqual(all.filter(line=>line.split('|').slice(1,3).some(p=>french.test(p))),[]);
});
test('Une action et un objet connus se composent, avec le bon verbe et le nombre',()=>{
  const both=label=>tongueIds.map(t=>translated(label,t));
  assert.deepEqual(both('Fourniture et pose d’un receveur de douche'),['Duschwanne liefern und montieren','Shower tray supply and installation']);
  assert.deepEqual(both('Pose de 3 prises électriques'),['3 Steckdosen montieren','Installation of 3 electrical sockets']);
  assert.deepEqual(both('Remplacement du filtre à huile'),['Ölfilter austauschen','Oil filter replacement']);
  assert.deepEqual(both('Pose de parquet')[0],'Parkett verlegen');assert.deepEqual(both('Fourniture et pose de carrelage')[0],'Fliesen liefern und verlegen');
  assert.equal(translated('Entretien de la pelouse','de'),'Rasen pflegen');assert.equal(translated('Entretien d’un brûleur','de'),'Brenner warten');
  assert.deepEqual(both('Mitigeur'),['Mischbatterie','Mixer tap']);assert.deepEqual(both('Peinture des boiseries'),['Holzwerk streichen','Woodwork painting']);
});
test('Les majuscules, les accents et l’apostrophe droite ne changent rien',()=>{
  assert.equal(translated("  REMPLACEMENT D'UN ROBINET ",'de'),'Wasserhahn austauschen');assert.equal(translated('main d\'oeuvre','en'),'Labour');assert.equal(translated('Déplacement\u00a0','de'),'Anfahrt');
});
test('Un dépannage urgent se traduit en entier, avec la majoration que l’application écrit elle-même',()=>{
  const reasons=['jour férié','dimanche','samedi','soir et nuit'],both=s=>tongueIds.map(t=>plain(translated(surchargeLabel(s),t)));
  assert.deepEqual(both({percent:50,reason:'dimanche',travel:true}),['Sonntagszuschlag, 50 % auf die Arbeit und die Anfahrt','Sunday surcharge, 50% of the work and call-out']);
  assert.deepEqual(both({percent:100,reason:'soir et nuit',travel:false}),['Abend- und Nachtzuschlag, 100 % auf die Arbeit','Evening and night surcharge, 100% of the work']);
  for(const reason of reasons)for(const travel of [true,false])for(const text of both({percent:30,reason,travel}))assert.match(text,/30/,reason);
  // Une majoration que l'application n'écrit pas reste à traduire à la main.
  assert.equal(translated('Majoration zorglub, 50 % du travail','de'),'');
  const {quote}=callOut({...newCompany(),name:'Martin'},null,{clientId:neighbour,label:'Remplacement d’un robinet',price:9000,trip:3000,minutes:60,date:day,time:'22:00',address:'',rate:0,surcharge:{percent:50,reason:'soir et nuit',travel:true},day});
  const told=withTongue(quote,'de',translated);assert.deepEqual(untold(told),[]);assert.equal(told.lines.length,3);assert.equal(told.also.label,'Wasserhahn austauschen');
});
test('Un seul mot inconnu, et rien n’est traduit à moitié',()=>{
  for(const label of ['','   ','Pose d’un robinet doré de chez Dupont','Remplacement du zorglub','Zorglubage d’un robinet','Pose d’unité','2 zorglubs','Robinet Grohe Essence'])for(const tongue of tongueIds)assert.equal(translated(label,tongue),'',label);
});
test('Chaque unité, les dates et les heures s’écrivent dans la langue du client',()=>{
  for(const tongue of tongueIds)for(const measure of [undefined,...measures])assert.match(counted(tongue,{qty:2,measure}),/^2 \S/);
  assert.deepEqual([counted('de',{qty:1,measure:'heure'}),counted('de',{qty:2.5,measure:'heure'}),counted('en',{qty:2.5,measure:'jour'}),counted('en',{qty:1200})],['1 Stunde','2,5 Stunden','2.5 days','1,200 units']);
  assert.deepEqual([dated('de','2026-12-01'),dated('en','2026-12-01'),clock('de','14:30'),clock('en','14:30')],['1. Dezember 2026','1 December 2026','14:30\u00a0Uhr','14:30']);
});
const line=(label,more={})=>({label,qty:1,unit:1000,rate:0,...more}),quote={label:'Remplacement d’un robinet',timing:'Deux jours',waste:'',note:'',lines:[line('Remplacement d’un robinet'),line('Robinet Grohe Essence'),line('Déplacement')]};
test('Traduire remplit ce qui est connu, et dit ce qui reste à écrire',()=>{
  const q=withTongue(quote,'de',translated);
  assert.deepEqual([q.tongue,q.also.label,q.also.timing,q.also.waste],['de','Wasserhahn austauschen','','']);
  assert.deepEqual(q.lines.map(l=>l.also),['Wasserhahn austauschen',undefined,'Anfahrt']);assert.deepEqual(untold(q),['Deux jours','Robinet Grohe Essence']);
  assert.deepEqual(q.lines.map(untranslated),quote.lines);assert.deepEqual(untold(quote),[]);
});
test('Ce que l’artisan a écrit reste, sauf si le français a changé depuis',()=>{
  const said={...withTongue(quote,'de',translated)};said.also={...said.also,timing:'Zwei Tage'};said.lines=said.lines.map(l=>l.label.startsWith('Robinet')?{...l,also:'Wasserhahn Grohe Essence'}:l);
  const same=withTongue(said,'de',translated);assert.deepEqual([same.also.timing,same.lines[1].also],['Zwei Tage','Wasserhahn Grohe Essence']);
  // Les lignes changent d'ordre, une autre arrive, et le délai est réécrit.
  const next=withTongue({...said,timing:'Trois jours',lines:[said.lines[1],line('Pose d’une cuisine'),said.lines[0]]},'de',translated,said);
  assert.deepEqual([next.also.timing,...next.lines.map(l=>l.also)],['','Wasserhahn Grohe Essence','Küche montieren','Wasserhahn austauschen']);
  // Une autre langue repart de zéro, et le retour au français n'en garde rien.
  assert.deepEqual([withTongue(said,'en',translated).also.timing,withTongue(said,'en',translated).lines[1].also],['',undefined]);
  assert.deepEqual(withTongue(said,'',translated),quote);
});
// Le devis entier dans l'autre langue, à partir d'un vrai devis de l'application.
const issuer={...seller,phone:'03 89 00 00 00',insurance:'Assurance Exemple, contrat 12',mediator:'Médiateur Exemple, 1 rue du Test, 75000 Paris'};
const real=(more={},from=issuer)=>withTongue({...newQuote(firm,day,client.id,from),seq:12,label:'Remplacement d’un robinet',lines:[line('Remplacement d’un robinet',{qty:2,unit:12345}),line('Robinet Grohe Essence'),line('Déplacement',{measure:'heure',qty:1.5})],timing:'Deux jours',deposit:30,withdrawal:'services',...more},'de',translated);
const plain=text=>text.replace(/[\u00a0\u202f]/g,' ');
test('Une traduction va avec sa langue, sur le devis comme sur ses lignes',()=>{
  const q=real(),fits=row=>recordSchema.safeParse(row).success;
  assert.ok(fits(q));assert.ok(!fits({...q,tongue:undefined}));assert.ok(!fits({...q,also:undefined}));assert.ok(!fits({...q,tongue:'es'}));
  assert.ok(!fits({...withTongue(q,'',translated),lines:q.lines}));assert.ok(fits(withTongue(q,'',translated)));
});
test('La signature couvre la traduction : personne ne la change après l’accord',()=>{
  const q=real(),said=signedText(q);assert.match(said,/Wasserhahn austauschen/);
  assert.notEqual(signedText({...q,also:{...q.also,timing:'Morgen'}}),said);assert.notEqual(signedText({...q,lines:q.lines.map((l,i)=>i?l:{...l,also:'Autre'})}),said);
});
test('La traduction redit chaque mention du devis, avec les mêmes sommes et les mêmes dates',()=>{
  for(const tongue of tongueIds)for(const [name,more] of Object.entries({simple:{},goods:{withdrawal:'goods',shared:day},urgent:{urgent:true,job:neighbour,hold:true,withdrawal:'',deposit:0},paid:{fee:5000,withdrawal:'',note:'Merci',waste:'Déchetterie de Colmar'}})){
    const q={...withTongue(real(more),tongue,translated)},t=translation(q,issuer,client.name),fr=quoteTerms(q,issuer,client.name);
    assert.equal(t.terms.length,fr.length,name);
    // Chaque somme et chaque pourcentage du français se retrouve dans la même phrase.
    fr.forEach((text,i)=>{const sums=text.match(/\d[\d\s\u00a0\u202f]*(?:,\d+)?\s?[€%]/g)??[];for(const sum of sums)assert.ok(plain(t.terms[i]).includes(plain(sum)),name+' : '+sum+' manque dans « '+t.terms[i]+' »')});
    assert.equal(t.rights.length,q.withdrawal?withdrawalNotice(q,issuer).length:0,name);assert.equal(t.form.length,q.withdrawal?withdrawalForm(q,issuer).length:0,name);
    assert.deepEqual(t.lines.map(l=>plain(l.total)),['246,90 €','10 €','15 €']);assert.equal(plain(t.totals.at(-1).value),'271,90 €');
  }
});
test('Ce qui n’est pas traduit reste en français, et le dit',()=>{
  const t=translation(real(),issuer,client.name);
  assert.deepEqual(t.lines.map(l=>l.label),['Wasserhahn austauschen','Robinet Grohe Essence *','Anfahrt']);assert.ok(t.partial);assert.ok(t.terms.includes('Ausführung: Deux jours *'));
  const q=real(),whole={...q,also:{...q.also,timing:'Zwei Tage'},lines:q.lines.map(l=>({...l,also:l.also??'Wasserhahn Grohe Essence'}))};assert.equal(translation(whole,issuer,client.name).partial,false);
  assert.equal(translation(withTongue(q,'',translated),issuer,client.name),null);
});
test('Le PDF garde le devis français entier, puis ajoute sa traduction',async()=>{
  const q=real(),french=withTongue(q,'',translated),sides={issuer,buyer:client.name,address:'3 rue des Lilas',place:'à l’adresse du client'},[one,two]=await Promise.all([makeQuotePDF(french,sides),makeQuotePDF(q,sides)].map(async made=>pdfWords(await made)));
  const body=text=>plain(text).replace(/\d+ \/ \d+/g,'').replace(/\s+/g,' ').trim();
  assert.ok(body(two).startsWith(body(one)),'la partie française a changé');
  for(const wanted of ['Übersetzung zur Information. Verbindlich ist allein der französische Text.','Wasserhahn austauschen','1,5 Stunden','271,90 €','Anzahlung: 30 %, das sind 81,57 €','Widerrufsrecht','Hiermit widerrufe(n) ich/wir'])assert.ok(body(two).includes(wanted),wanted);
  assert.ok(!body(one).includes('Übersetzung'));
});
test('Avec la TVA, la traduction dit le hors taxes, chaque taux et le total',()=>{
  const q=withTongue({...newQuote(firm,day,client.id,vat),seq:3,label:'Pose de parquet',housing:true,lines:[{label:'Pose de parquet',qty:10,unit:5500,rate:1000,measure:'m²'},{label:'Parquet',qty:1,unit:24000,rate:2000}]},'en',translated),t=translation(q,vat,'Client Test');
  assert.deepEqual(t.totals.map(x=>[plain(x.label),plain(x.value)]),[['Total excl. VAT','700 €'],['VAT 10 % on 500 €','50 €'],['VAT 20 % on 200 €','40 €'],['Total incl. VAT','790 €']]);
  assert.ok(t.terms.some(x=>/Client Test, certify that the work concerns residential premises/.test(x)));assert.deepEqual(t.lines.map(l=>[l.label,l.qty,plain(l.rate)]),[['Parquet flooring','10 m²','10 %'],['Parquet','1 unit','20 %']]);
});
// Les phrases d'un dictionnaire : le même arbre que le français, et chaque fonction dit ce qu'on lui donne.
const words={de:german,en:english};
function compare(fr,other,path=[]){
  assert.equal(typeof other,typeof fr,path.join('.'));
  if(path[0]==='tongue')return;
  if(typeof fr==='string'){assert.ok(!!fr===!!other&&(!fr||other.trim()===other),path.join('.'));return}
  if(typeof fr==='function'){if(path[0]!=='job')assert.equal(other.length,fr.length,path.join('.')+' : autant de paramètres');return}
  if(!fr||typeof fr!=='object')return;
  assert.deepEqual(Object.keys(other).sort(),Object.keys(fr).sort(),path.join('.'));
  for(const name of Object.keys(fr))compare(fr[name],other[name],[...path,name]);
}
const flat=(node,path=[])=>typeof node==='string'?[[path.join('.'),node]]:node&&typeof node==='object'?Object.entries(node).flatMap(([name,value])=>flat(value,[...path,name])):[];
test('L’espace client existe en entier dans chaque langue, sans phrase oubliée',()=>{
  for(const tongue of tongueIds){
    compare(french,words[tongue]);assert.equal(words[tongue].tongue,tongue);
    // Une phrase restée en français se reconnaît à ses petits mots. La phrase de loi sur le crédit garde les siens, l'aperçu s'adresse à l'artisan.
    const left=flat(words[tongue]).filter(([path,text])=>!['pay.credit','preview'].includes(path)&&/(^|[\s(])(votre|vos|vous|le|la|les|des|du|pour|avec|est|une)\s/i.test(text));
    assert.deepEqual(left,[],tongue);
  }
});
test('Une phrase traduite garde les noms, les sommes et les dates',()=>{
  const {de,en}=words;
  assert.equal(de.toPay(12345,'2026-12-05').replace(/\u00a0/g,' '),'Zu zahlen: 123,45 €, bis 5. Dez.');assert.equal(en.toPay(12345,'2026-12-05').replace(/\u00a0/g,' '),'To pay: 123,45 €, by 5 Dec');
  for(const w of [de,en]){
    for(const f of [w.door,w.doorSpoken,w.doorNone,w.noMail,w.write,w.about,w.insured,w.tag.free,w.tag.paid,w.lead.privacy,w.review.rule,w.file.head,w.mission.head,w.relay.head,w.pay.holdText,w.pay.safe,w.pay.check,w.rush.cardText])assert.match(f('Dupont Plomberie'),/Dupont Plomberie/);
    assert.match(w.quitText('D-000012','Salle de bain'),/D-000012.*Salle de bain/);assert.match(w.signedOn('2026-12-05','Léa',true),/2026.*Léa/);assert.match(w.rush.about('Dupont','2026-12-05','14:30'),/Dupont.*2026.*14:30/);
    assert.notEqual(w.signedOn('2026-12-05','Léa',true),w.signedOn('2026-12-05','Léa',false));assert.match(w.owe(5000,'2026-12-05').replace(/\u00a0/g,' '),/50 €.*2026/);
    assert.match(w.pay.credit,/Un crédit coûte de l’argent et doit être remboursé/);
  }
});

// Les messages : ceux que l'artisan envoie lui-même, dans la langue de son client. Une somme, une heure, un numéro ou un lien ne se perdent pas en chemin.
const facts=text=>[...plain(text).matchAll(/https?:\S+|[A-Z]-\d{4,}|\d[\d ]*(?:,\d+)? €/g)].map(([x])=>x.trim()).sort();
test('Chaque message traduit garde les sommes, les numéros et les liens du message français',()=>{
  const link='https://arwetowa.test/lien#abc',v={...newVisit('2026-12-05',client.id),label:'Remplacement d’un robinet',time:'14:30',minutes:90,price:12345},q=real({withdrawal:'services'}),agreed=accept(q,{accepted:day,signer:'Léa',signature:''},issuer,client),
   contract={...newRow('contract'),clientId:client.id,label:'Entretien annuel de chaudière',amount:12000,term:'2027-07-01',notice:30},due={about:'acompte',amount:21500,doc:'D-000012',label:'Remplacement d’un robinet'};
  for(const t of tongueIds){
    const pairs={
      devis:[letters.quoteLetter(t,q,firm,day),quoteMessage(q,firm,day)],relance:[letters.quoteLetter(t,{...q,date:'2026-12-01',until:'2027-01-02'},firm,'2026-12-30'),quoteMessage({...q,date:'2026-12-01',until:'2027-01-02'},firm,'2026-12-30')],
      accord:[letters.quoteLetter(t,agreed,firm,day,3000),quoteMessage(agreed,firm,day,3000)],perime:[letters.quoteLetter(t,{...q,until:'2027-01-02'},firm,'2027-02-01'),quoteMessage({...q,until:'2027-01-02'},firm,'2027-02-01')],
      rendezvous:[letters.visitLetter(t,v,firm,0),messageFor(v,firm,0)],estimation:[letters.visitLetter(t,{...v,state:'devis'},firm,0),messageFor({...v,state:'devis'},firm,0)],merci:[letters.visitLetter(t,{...v,state:'fini'},firm,0),messageFor({...v,state:'fini'},firm,0)],retard:[letters.visitLetter(t,{...v,state:'fini'},firm,5000),messageFor({...v,state:'fini'},firm,5000)],
      route:[letters.arrivalLetter(t,firm,'Léa','14:30',link),{subject:'',body:arrivalText(firm,'Léa','14:30',link)}],payer:[letters.payLetter(t,due,firm,link),payMessage(due,firm,link)],facture:[letters.payLetter(t,{...due,about:'facture',doc:'F-000009'},firm,link),payMessage({...due,about:'facture',doc:'F-000009'},firm,link)],
      nouvelles:[letters.wakeLetter(t,firm,v),{subject:'',body:wakeText(firm,v)}],contrat:[letters.renewalLetter(t,firm,client,contract),{subject:'',body:renewalText(firm,client,contract)}],espace:[letters.doorLetter(t,firm,link),doorMessage(firm,link)],signer:[letters.doorLetter(t,firm,link,q),doorMessage(firm,link,q)],
      ajout:[letters.extraLetter(t,q,'Salle de bain',firm,link),extraMessage(q,'Salle de bain',firm,link)],urgence:[letters.rushLetter(t,q,v,firm,link),rushMessage(q,v,firm,link)],
      rappel:[letters.billLetter(t,{number:'F-000009',gross:20000,asked:15000,left:5000,due:'2027-01-30'},firm),{subject:'F-000009',body:'F-000009 200 € 150 € 50 €'}],avis:[letters.reviewLetter(t,firm,v,link),{subject:'',body:link}],papier:[letters.paperLetter(t,firm,'Plan',link),{subject:'',body:link}]};
    for(const [name,[said,fr]] of Object.entries(pairs)){
      const all=said.subject+'\n'+said.body;assert.doesNotMatch(all,/undefined|NaN|\[object/,name);
      const missing=facts(fr.subject+'\n'+fr.body).filter(x=>!facts(all).includes(x));assert.deepEqual(missing,[],t+' '+name);
      assert.ok(said.body.includes(firm.name),name+' dit qui écrit');assert.ok(said.subject.length<=120,name);
    }
    // Le nom du travail est traduit : celui de l'artisan d'abord, puis le vocabulaire.
    assert.match(letters.quoteLetter(t,{...q,also:{...q.also,label:'Mein Titel'},tongue:t},firm,day).body,/Mein Titel/);assert.match(letters.visitLetter(t,v,firm,0).body,/Wasserhahn austauschen|Tap replacement/);
    // L'annonce que la loi demande garde le français en entier, et le message de reprise dit comment ne plus en recevoir.
    assert.ok(letters.renewalLetter(t,firm,client,contract).body.endsWith(renewalText(firm,client,contract)));assert.match(letters.wakeLetter(t,firm,v).body,/STOP/);
  }
});

test('Le serveur dit à la page du client dans quelles langues elle peut se lire',async()=>{
  const spoken={company:{tongues:['de','en']},person:{lang:'de'}},{guest,link,enter,quote}=await guestShop(spoken);
  await quote({...withTongue({label:'Remplacement d’un chauffe-eau',timing:'',waste:'',note:'',lines:[{label:'Remplacement d’un chauffe-eau',qty:1,unit:120000,rate:0}]},'de',translated)});
  const {token}=await link(),seen=await guest(token)({action:'open'});
  assert.deepEqual(seen.speaks,{tongues:['de','en'],lang:'de'});assert.ok(!('view' in seen));
  const me=await enter(token);assert.deepEqual((await me({action:'open'})).speaks,{tongues:['de','en'],lang:'de'});
  const [q]=me.view.quotes;assert.deepEqual([q.tongue,q.also.label,q.lines[0].also],['de','Warmwasserbereiter austauschen','Warmwasserbereiter austauschen']);
});
test('Une entreprise qui n’a pas choisi de langue n’en propose aucune, ni une formule qui ne les a pas',async()=>{
  const plain=await guestShop({person:{lang:'de'}});assert.ok(!('speaks' in await plain.guest((await plain.link()).token)({action:'open'})));
  // Une langue que l'entreprise a retirée ne s'impose plus au client.
  const less=await guestShop({company:{tongues:['en']},person:{lang:'de'}});assert.deepEqual((await less.guest((await less.link()).token)({action:'open'})).speaks,{tongues:['en'],lang:''});
  const {site,boss,alice,quote,link,guest}=await guestShop({company:{tongues:['de']},person:{lang:'de'}}),{token}=await link();assert.equal((await guest(token)({action:'open'})).speaks.lang,'de');
  site.offers={...offers,open:true};site.sqlite.exec("INSERT INTO subscriptions (company,plan,cycle,status,since,until) SELECT id,'essentiel','month','active',0,9999999999999 FROM companies");
  const shut=await guest(token)({action:'open'});assert.equal(shut.status,200);assert.ok(!('speaks' in shut),'une formule sans les langues laisse la page en français');
  const row={...newQuote(firm,day,alice.id,seller),label:'Remplacement d’un robinet',lines:[line('Remplacement d’un robinet')]},r=await boss.write(withTongue(row,'de',translated),boss.space);
  assert.equal(r.status,402);assert.match((await r.json()).message,/formule Pro/);
  // Déjà traduit, un devis se corrige et se signe quand même : la traduction fait partie de ce que le client a lu.
  site.offers=offers;const saved=await quote({...withTongue(row,'de',translated),id:row.id});site.offers={...offers,open:true};
  assert.equal((await boss.write({...saved,timing:'Demain'},boss.space)).status,200);
  assert.equal((await boss.write({...withTongue(saved,'en',translated),rev:saved.rev+1},boss.space)).status,402,'une autre langue est une nouvelle traduction');
});
test('Chaque refus que lit un client existe dans les deux langues',()=>{
  const services=['guest-service','addon-service','checkout-service','lead-service','review-service','arrival-service','tag-service','share-service','quit'],mine=/\b(Tu|tu|Ta|ta|Ton|ton|Réessaie|Actualise les données|Vérifie |Termine |Écris |Connexion requise|Position illisible|Signature refusée|demande un autre)\b|Message non traité|Ce lien ne sert qu’à faire accepter|Le paiement en ligne n’est pas encore ouvert|pour cette fiche|Prépare un autre/;
  const shapes=knownProblems().map(([fr])=>fr);assert.equal(new Set(shapes).size,shapes.length);
  for(const line of knownProblems()){assert.equal(line.length,3,line[0]);const holes=line.map(text=>text.split('{}').length);assert.deepEqual(holes,[holes[0],holes[0],holes[0]],line[0])}
  // Le texte d'un refus, avec « X » à la place de ce que le serveur y met.
  const missing=[];
  for(const name of services){
    const code=readFileSync('lib/'+name+'.ts','utf8');
    for(const [,first] of code.matchAll(/(?:error|guarded)\((?:'[a-z_]+',)?((?:[^()]|\([^()]*\))*?)(?:,\d{3}\)|,async)/g)){
      const pieces=first.split(/\?|(?<=')\s*:\s*(?=')/).filter(part=>/'/.test(part));
      for(const piece of pieces){
        const text=[...piece.matchAll(/'((?:[^'\\]|\\.)*)'|([^'+]+)/g)].map(([,said,code])=>said!==undefined?said:code.replace(/[+\s]/g,'')?'X':'').join('').replace(/X+/g,'X');
        if(!/[a-zé]{3}/.test(text)||mine.test(text)||/^X?$/.test(text))continue;
        // « call » finit la phrase d'une demande : « Appelez le… » ou « Réessayez demain. ».
        const whole=text.replace(/aujourd’hui\.X$/,'aujourd’hui. Appelez le X.');
        if(problemIn('de',whole)===whole)missing.push(name+' : '+whole);
      }
    }
  }
  assert.deepEqual(missing,[]);
  assert.equal(problemIn('de','Trop de codes sont partis aujourd’hui. Réessayez demain, ou appelez Martin (68).'),'Heute wurden zu viele Codes verschickt. Versuchen Sie es morgen erneut oder rufen Sie Martin (68) an.');
  assert.equal(problemIn('en','Ce devis n’est plus valable depuis le 05/12/2026. Demandez-en un nouveau à Martin.'),'This quote expired on 05/12/2026. Ask Martin for a new one.');assert.equal(problemIn('en','Un texte jamais vu.'),'Un texte jamais vu.');
});

test('La facture d’un devis traduit nomme ses lignes dans les deux langues, et résume l’essentiel',async()=>{
  const q=accept(real({withdrawal:'',lines:[line('Remplacement d’un robinet',{unit:12345}),line('Robinet Grohe Essence',{unit:5000})],deposit:0}),{accepted:day,signer:'Léa',signature:''},issuer,client),v={...jobFrom(q,day),state:'fini'},d=newDraft(v,client,issuer,day,q);
  assert.equal(d.tongue,'de');assert.deepEqual(d.lines.map(l=>l.also),['Wasserhahn austauschen',undefined]);
  const b=makeInvoice(issuer,d,day,day,9),[note,...said]=billWords(b);assert.match(note,/Verbindlich ist allein der französische Text/);
  assert.ok(plain(said.join('\n')).includes(' vom '+dated('de',day)));assert.match(plain(said.join('\n')),/Zu zahlen: 173,45 €, bis /);assert.ok(said.some(x=>x.includes(franchiseText(day))));
  const text=plain(pdfWords(await makePDF(b))).replace(/\s+/g,' ');assert.match(text,/Remplacement d’un robinet Wasserhahn austauschen/);assert.match(text,/Zu zahlen: 173,45 €/);
  // Sans langue, rien ne change : ni les mots, ni le nombre de lignes.
  const bare={...b,draft:{...d,lines:d.lines.map(untranslated)}};delete bare.draft.tongue;assert.deepEqual(billWords(bare),[]);assert.ok(!plain(pdfWords(await makePDF(bare))).includes('Wasserhahn'));
  // Un acompte et un avoir disent ce qu'ils sont, et la facture électronique garde le nom français.
  const taken={...b,draft:{...d,tongue:'en'},deposit:{entry:1,day,method:'Carte'}},back={...b,kind:'credit',number:'F-000010',original:b.number,originalDay:day,reason:'Erreur'};
  assert.match(plain(billWords(taken).join('\n')),/Deposit invoice .*\n.*173,45 €, paid on /);assert.ok(plain(billWords(taken).join('\n')).includes('173,45 €, paid on '+dated('en',day)));assert.match(plain(billWords(back).join('\n')),/Gutschrift F-000010 .*Rechnung .*\n.*173,45 €/);
  assert.ok(!facturxXml(b).includes('Wasserhahn'));
});
test('Corriger une facture garde la traduction des lignes qui n’ont pas changé',()=>{
  const before=[line('Remplacement d’un robinet',{also:'Mein Text'}),line('Déplacement',{also:'Anfahrt'})];
  assert.deepEqual(withLines([line('Déplacement',{unit:2000}),line('Remplacement d’un robinet'),line('Pose d’une cuisine')],'de',translated,before).map(l=>l.also),['Anfahrt','Mein Text','Küche montieren']);
  assert.deepEqual(withLines(before,'',translated,before).map(l=>l.also),[undefined,undefined]);
});

test('Un client qui lit l’allemand reçoit ses e-mails dans les deux langues',async()=>{
  const spoken={company:{tongues:['de','en']},person:{lang:'de'}},{site,boss,alice,link,enter,quote,portal,row}=await guestShop(spoken),drawing='M10,10L60,40L120,20L180,60L220,30';
  const q=await quote(withTongue({label:'Remplacement d’un robinet',timing:'',waste:'',note:'',lines:[line('Remplacement d’un robinet',{unit:12000})]},'de',translated)),me=await enter((await link()).token),[code]=site.letters;
  assert.match(code.subject,/Ihr Code/);assert.match(code.text,/Ihr Code: \d{4} \d{4}/);assert.match(code.text,/Votre code\u00a0: \d{4} \d{4}/);
  assert.equal((await me({action:'sign',quote:q.id,rev:q.rev,signer:'Anna',signature:drawing,early:false})).status,200);
  const copy=site.letters.findLast(l=>l.to==='alice@client.fr');
  // Le contrat en français est entier et vient en premier. Sa traduction suit.
  assert.match(copy.subject,/^Devis D-\d+ signé, votre exemplaire/);assert.ok(copy.text.indexOf('Formulaire de rétractation')<copy.text.indexOf('Übersetzung zur Information'),'le français d’abord');
  for(const wanted of ['Wasserhahn austauschen','Verbindlich ist allein der französische Text','Widerrufsformular','Remplacement d’un robinet'])assert.ok(copy.text.includes(wanted),wanted);
  assert.equal((await me({action:'withdraw',quote:q.id,name:'Anna Muller',mail:'alice@client.fr'})).status,200);
  const receipt=site.letters.findLast(l=>/Widerruf/.test(l.subject)&&l.to==='alice@client.fr');assert.match(receipt.text,/a bien été reçue le/);assert.match(receipt.text,/Ihre Widerrufserklärung ist am .* eingegangen/);
  // Ce que le serveur note à sa place dans la conversation se lit aussi dans sa langue.
  const noted=site.sqlite.prepare("SELECT payload FROM records WHERE kind='ask'").all().map(r=>JSON.parse(r.payload)).filter(a=>a.from==='client');assert.deepEqual(noted.map(a=>a.about).sort(),['accord','retractation']);
  for(const {text} of [...noted,{text:'Travaux en plus acceptés en ligne par Anna.'},{text:'Dépannage urgent accepté en ligne par Anna.'}])for(const tongue of tongueIds){const said=problemIn(tongue,text);assert.notEqual(said,text,text);assert.match(said,/Anna/)}
  assert.equal((await portal({action:'answer',client:alice.id,text:'Ich komme morgen.'})).status,200);const answer=site.letters.at(-1);assert.match(answer.text,/Ich komme morgen\./);assert.match(answer.text,/Sie können auf diese E-Mail antworten/);assert.match(answer.text,/Vous pouvez répondre à cet e-mail/);
  // Une langue que l'entreprise a retirée depuis, ou aucune langue notée : l'e-mail reste en français seulement.
  await boss.company({...(await boss.read()).company,tongues:['en']},boss.space);await portal({action:'answer',client:alice.id,text:'À demain.'});assert.doesNotMatch(site.letters.at(-1).text,/Sie können/);
  await boss.save({...row(alice.id),lang:undefined});await portal({action:'answer',client:alice.id,text:'À demain.'});assert.doesNotMatch(site.letters.at(-1).text,/Sie können/);
});
