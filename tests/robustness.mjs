import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {bench,client,credit,day,firm,invoice,seller,shop,vat,work} from './support/shop.mjs';

import {newPerson} from '../app/model.ts';
import {readContacts} from '../app/importing.ts';
import {billTotal,makeInvoice,newDraft,nextSeq,prepaid} from '../app/invoicing.ts';
import {makeRebate,rebateProblem} from '../app/rebate.ts';
import {accept,jobFrom,newQuote,quoteTotal} from '../app/quotes.ts';
import {deducted,depositLines} from '../app/deposits.ts';
import {sums} from '../app/lines.ts';
import {maxLogos} from '../lib/logo-service.ts';
import {countVolume,perDay} from '../lib/volume.ts';
import {makeQuotePDF} from '../app/quotePdf.ts';
import {makePDF} from '../app/billPdf.ts';
import {completeText,pdfText,publicFonts} from './support/pdf.mjs';

// Les pannes trouvées par la campagne de décembre 2026 (branche corrections-campagne). Chacune a ici son test, qui ne doit plus jamais échouer.

// Un agenda qui tourne sans fin bloquerait aussi ce fichier : il est lu dans un autre programme, arrêté au bout de dix secondes.
function calendar(rule,start='20270110'){
  const file=['BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT','UID:1','DTSTART:'+start+'T090000Z','DTEND:'+start+'T100000Z','RRULE:'+rule,'END:VEVENT','BEGIN:VEVENT','UID:2','DTSTART:20270112T090000Z','DTEND:20270112T100000Z','END:VEVENT','END:VCALENDAR'].join('\r\n');
  const code="import {readAvailability} from './app/readAgenda.ts';const r=readAvailability("+JSON.stringify(file)+",'2027-01-10');console.log(JSON.stringify([r.blocks.length,r.skipped]))";
  const {stdout,signal}=spawnSync(process.execPath,['--import','tsx','--input-type=module','-e',code],{encoding:'utf8',timeout:10_000});
  assert.equal(signal,null,rule+' : la page serait figée');
  return JSON.parse(stdout);
}
test('Une série « tous les 7 jours » d’un autre jour ne fige pas l’agenda : elle est signalée, le reste se lit',()=>{
  // Le 10 janvier 2027 est un dimanche : aucun des jours suivants, de sept en sept, n'est un lundi.
  assert.deepEqual(calendar('FREQ=DAILY;INTERVAL=7;BYDAY=MO'),[1,1]);
  assert.deepEqual(calendar('FREQ=DAILY;INTERVAL=14;BYDAY=TU,WE'),[1,1]);
  // Le bon jour, ou un autre pas : la série se lit comme avant.
  const [sundays,none]=calendar('FREQ=DAILY;INTERVAL=7;BYDAY=SU');
  assert.ok(sundays>50);assert.equal(none,0);
  assert.equal(calendar('FREQ=DAILY;INTERVAL=3;BYDAY=MO')[1],0);
});

const named=name=>({...newPerson(),name,street:'Rue '+name});
const traces=(me,name)=>me.site.sqlite.prepare('SELECT id FROM records WHERE payload LIKE ?').all('%'+name+'%').map(r=>r.id);
const drafted=async(me,v,p)=>assert.equal((await me.bill({action:'draft',value:newDraft({...v,rev:1},p,seller,day),visitRev:1,issuerRev:1})).status,200);
test('Un client effacé ne reste pas dans le brouillon de facture de son travail effacé',async()=>{
  const me=await shop(),p=named('Zoé Effacée'),v=work({clientId:p.id}),other=work({id:crypto.randomUUID()});
  await me.write(p);await me.write(v);await me.write(other);await drafted(me,v,p);await drafted(me,other,client);
  assert.equal((await me.write({...v,rev:1},true)).status,200);
  assert.ok(!traces(me,'Zoé').some(id=>id.startsWith('draft:')),'le brouillon part avec le travail');
  assert.deepEqual((await me.read()).book.drafts.map(d=>d.visitId),[other.id],'les autres brouillons restent');
  assert.equal((await me.write({...p,rev:1},true)).status,200);
  assert.deepEqual(traces(me,'Zoé'),[]);
});
test('Un travail passé à un autre client n’en garde pas l’ancien dans son brouillon, une fois celui-ci effacé',async()=>{
  const me=await shop(),p=named('Zoé Effacée'),v=work({clientId:p.id});
  await me.write(p);await me.write(v);await drafted(me,v,p);
  assert.equal((await me.write({...v,rev:1,clientId:client.id})).status,200);
  assert.equal((await me.write({...p,rev:1},true)).status,200);
  assert.deepEqual(traces(me,'Zoé'),[]);
});
test('Un effacement refusé garde le brouillon, et celui du voisin ne bouge pas',async()=>{
  const site=bench(),me=await shop(seller,site),next=await shop(seller,site,'voisin@exemple.fr'),v=work({id:crypto.randomUUID()});
  for(const one of [me,next]){await one.write(v);await drafted(one,v,client)}
  assert.equal((await me.write({...v,rev:7},true)).status,409);
  assert.equal((await me.read()).book.drafts.length,1);
  assert.equal((await me.write({...v,rev:1},true)).status,200);
  assert.equal((await me.read()).book.drafts.length,0);
  assert.equal((await next.read()).book.drafts.length,1);
});
test('Un travail facturé, puis annulé par un avoir, ne s’efface toujours pas',async()=>{
  const me=await shop(),v=work({id:crypto.randomUUID()});await me.write(v);
  const bill=await invoice(me,{...v,rev:1});await me.bill(credit({...v,rev:1},bill));
  assert.equal((await me.write({...v,rev:1},true)).status,409);
  assert.equal((await me.read()).book.docs.length,2);
});

const image=n=>'data:image/png;base64,iVBORw0KGgo'+String(n).padStart(9,'0');
test('Une entreprise garde un nombre limité de logos, et peut toujours reprendre l’un d’eux',async()=>{
  const site=bench(),me=await shop(seller,site),next=await shop(seller,site,'voisin@exemple.fr');
  const answers=await Promise.all(Array.from({length:maxLogos+5},(_,i)=>me.send({logo:image(i)})));
  assert.equal(answers.filter(a=>a.status===200).length,maxLogos);
  const refused=answers.find(a=>a.status!==200);
  assert.equal(refused.status,422);assert.match(refused.message,/logos/);
  assert.equal((await me.send({logo:image(0)})).status,200);
  assert.equal((await next.send({logo:image(99)})).status,200);
});
test('Une journée d’écritures a un plafond, compté par entreprise et rendu le lendemain',async()=>{
  const site=bench(),now=1_800_000_000_000,big=perDay/2,{db}=site;
  await shop(seller,site);await shop(seller,site,'voisin@exemple.fr');
  site.sqlite.exec('DELETE FROM limits');
  const [a,b]=site.sqlite.prepare('SELECT id FROM companies').all().map(c=>c.id);
  assert.equal(await countVolume(db,a,big*1024,now),true);
  assert.equal(await countVolume(db,a,big*1024,now+1000),true);
  assert.equal(await countVolume(db,a,1,now+2000),false);
  assert.equal(await countVolume(db,b,1,now+2000),true,'le voisin écrit toujours');
  // Un refus ne repousse pas la fin de la journée.
  assert.equal(await countVolume(db,a,1,now+86_400_000),true);
});
test('Au plafond, rien n’entre plus, mais tout se lit et s’efface encore',async()=>{
  const me=await shop(),{sqlite}=me.site,p=named('Paul');await me.write(p);
  assert.equal(sqlite.prepare("SELECT count(*) n FROM limits WHERE id LIKE 'ecritures:%'").get().n,1);
  sqlite.prepare("UPDATE limits SET count=? WHERE id LIKE 'ecritures:%'").run(perDay);
  const {status,message}=await me.write(named('Refusé'));
  assert.equal(status,429);assert.match(message,/demain/);
  assert.equal((await me.read()).rows.length,2);
  assert.equal((await me.write({...p,rev:1},true)).status,200);
});
test('Le plafond laisse passer le plus gros import, cinq mille clients, trois fois par jour',()=>assert.ok(perDay>=15_000));

const line=(unit,rate)=>({label:'x',qty:1,unit,rate});
const quote=[line(40691,2000),line(45340,1000),line(60234,550)],whole=sums(quote);
const entry=(seq,action,amount,original=0)=>({seq,action,amount,original,lines:quote,day,at:day+'T10:00:00.000Z',doc:''});
test('Plusieurs acomptes ne dépassent jamais la part d’un taux de TVA',()=>{
  const list=[entry(1,'take',43880),entry(2,'take',102384)],by=prepaid({deposits:deducted(list)}).byRate;
  for(const [rate,part] of whole.byRate)assert.ok(by.get(rate).gross<=part.gross,rate+' : '+by.get(rate).gross+' pour '+part.gross);
  // Payé en entier : chaque taux tombe juste.
  const all=prepaid({deposits:deducted([...list,entry(3,'take',1)])}).byRate;
  for(const [rate,part] of whole.byRate)assert.equal(all.get(rate).gross,part.gross);
  // Le premier acompte se répartit comme avant.
  assert.deepEqual(deducted(list)[0].lines,depositLines(quote,43880,'Acompte'));
});
test('Un acompte annulé ou rendu ne change pas la répartition des autres, qui ont déjà leur facture',()=>{
  const list=[entry(1,'take',43880),entry(2,'take',50000)],[,second]=deducted(list);
  for(const action of ['cancel','refund']){
    const after=[...list,entry(3,action,-43880,1),entry(4,'take',96265)];
    assert.deepEqual(deducted(after)[0],second);
    const by=prepaid({deposits:deducted(after)}).byRate;
    for(const [rate,part] of whole.byRate)assert.equal(by.get(rate).gross,part.gross,action+' '+rate);
  }
});
test('La facture finale déduit exactement ce que disent les factures d’acompte',async()=>{
  const me=await shop(vat),{book:{issuer}}=await me.read(),sent=(await me.write({...newQuote(firm,day,client.id,issuer),label:'Salle de bain',lines:quote})).row;
  const q=(await me.write(accept(sent,{accepted:day,signer:client.name,signature:''},issuer,client))).row,who={buyer:client.name,address:'x',business:false,buyerSiren:'',buyerVat:'',purchase:'',operation:'Prestations de services'};
  const pay=async amount=>{const a=await me.advance({action:'take',quote:q.id,day,method:'Carte',amount,bill:{seq:nextSeq((await me.read()).book),...who}});assert.equal(a.status,200,a.message);return a};
  const first=await pay(43880);await pay(50000);
  assert.equal((await me.advance({action:'cancel',quote:q.id,original:first.entry.seq,reason:'x',credit:nextSeq((await me.read()).book)})).status,200);
  await pay(quoteTotal(q)-50000);
  const v=(await me.write({...jobFrom(q,day),state:'fini'})).row,final=await invoice(me,v,{quote:q}),{docs}=(await me.read()).book;
  assert.equal(billTotal(final),0);
  for(const d of final.deposits){
    const own=docs.find(b=>b.number===d.number);
    assert.deepEqual(d.lines.map(l=>[l.rate,l.unit]),own.draft.lines.map(l=>[l.rate,l.unit]),d.number);
  }
  for(const [rate,part] of prepaid(final).byRate)assert.equal(part.gross,whole.byRate.get(rate).gross);
});

const paper=(buyer,label='Pose',more={})=>makeQuotePDF({...newQuote(firm,day,crypto.randomUUID(),seller),seq:1,label:'x',lines:[{label,qty:1,unit:12345,rate:0}]},{issuer:{...seller,...more},buyer,address:'3 rue des Lilas',place:'x'});
test('Un nom d’Europe de l’Est, une flèche, « ≤ » ou une coche s’écrivent dans le PDF',async t=>{
  const read=publicFonts(t);
  for(const name of ['Łukasz Wójcik','Jiří Dvořák','Ștefan Țurcanu','Ayşe Yıldırım','Ivan Đurić','Erdő Győző','Nguyễn Văn','Γιώργος','Олена']){
    const text=await completeText(await paper(name,'✓ Dépose → pose, ≤ 10 m, ⅜, 10 Ω'));
    assert.ok(text.includes(name),name);assert.ok(text.includes('✓ Dépose → pose, ≤ 10 m, ⅜, 10 Ω'));
    assert.ok(text.some(line=>line.includes('123,45')));
  }
  assert.equal(read(),18);
  // La police est entière : réduite par pdf-lib, elle perdrait des lettres à l'écran sans que ce test le voie.
  assert.ok((await paper('Łukasz')).length>200_000);
});
test('Un document ordinaire garde sa police légère et ne charge rien',async t=>{
  const read=publicFonts(t),bytes=await paper('Müller & Straßer, œuvre à 10 €','Tube Ø 32 mm, ½');
  assert.ok(pdfText(bytes).includes('Müller & Straßer'));assert.ok(bytes.length<20_000);assert.equal(read(),0);
});
test('Le nom de l’entreprise ne perd jamais une lettre en haut du document',async t=>{
  publicFonts(t);
  const [head]=await completeText(await paper('Cliente','Pose',{brand:'Łukasz Plomberie'}));
  assert.equal(head,'Łukasz Plomberie');
  assert.match(pdfText(await paper('Cliente','Pose',{brand:'Martin ✨'})),/^[\s\S]*Martin/);
});
test('Un signe qu’aucune police ne sait écrire arrête le PDF : jamais de case vide sur un devis',async t=>{
  publicFonts(t);
  await assert.rejects(paper('株式会社'));await assert.rejects(paper('Cliente','Pose 🔧'));
});
test('Une facture suit la même règle que le devis',async t=>{
  publicFonts(t);
  const me=await shop(),v=work({id:crypto.randomUUID()});await me.write(v);
  const bill=await invoice(me,{...v,rev:1},{lines:[{label:'Raccord ⅜ → ½',qty:1,unit:7500,rate:0}]});
  assert.ok((await completeText(await makePDF(bill))).includes('Raccord ⅜ → ½'));
});

// Les trois défauts que la campagne laissait de côté, corrigés en janvier 2027.

test('Un numéro de devis démesuré ne bloque pas le devis suivant',async()=>{
  const me=await shop(),quote=more=>({...newQuote(firm,day,client.id,seller),label:'Salle de bain',lines:[{label:'Pose',qty:1,unit:100,rate:0}],...more});
  // Ce numéro ne peut venir que d'une sauvegarde modifiée : il compte comme absent, et la base donne le suivant.
  for(const seq of [999_999_999,1_000_000]){const odd=await me.write(quote({seq}));assert.equal(odd.status,200);assert.ok(odd.row.seq<10,'numéro '+odd.row.seq)}
  const next=await me.write(quote());assert.equal(next.row.seq,3);
  assert.equal((await me.write({...next.row,label:'Salle de bain et cuisine'})).status,200,'il se corrige encore');
  // Le plus grand numéro à six chiffres est un vrai numéro, et sa suite aussi.
  assert.equal((await me.write(quote({seq:999_999}))).row.seq,999_999);
  const after=await me.write(quote());assert.equal(after.row.seq,1_000_000);assert.equal((await me.write({...after.row,label:'Cuisine'})).status,200);
});

test('Une note de deux cent mille lignes dans un contact se lit sans figer la page',()=>{
  const many=200_000,read=text=>{const start=performance.now(),{found}=readContacts(new TextEncoder().encode(text),[]);return {ms:performance.now()-start,note:JSON.stringify(found)}};
  const cases={'lignes coupées':'NOTE:début\n'+' abc\n'.repeat(many)+' fin','vieux téléphone':'NOTE;ENCODING=QUOTED-PRINTABLE:d=C3=A9but=\n'+'abc=\n'.repeat(many)+'fin'};
  for(const [name,note] of Object.entries(cases)){
    const {ms,note:seen}=read('BEGIN:VCARD\nFN:Camille\n'+note+'\nTEL:0600000001\nEND:VCARD');
    assert.ok(ms<3000,name+' : '+Math.round(ms)+' ms');assert.match(seen,/débutabcabc/);assert.match(seen,/06/,'la suite de la fiche se lit');
  }
  // Le nom d'une information peut lui-même être coupé en deux : la suite reste celle d'un vieux téléphone.
  assert.match(read('BEGIN:VCARD\nFN:Camille\nNOTE;ENCODING=QUOTED-PRINTABLE;\n CHARSET=UTF-8:d=C3=A9=\nbut\nEND:VCARD').note,/début/);
});

test('Un avoir partiel ne laisse jamais une facture à quelques centimes, avec une TVA négative',()=>{
  const bill=unit=>makeInvoice(vat,{...newDraft(work({price:unit,travel:0}),client,vat,day),rev:1,lines:[{label:'Pose',qty:1,unit,rate:2000}]},day,day,1);
  // 50 € en trois avoirs de 16,66 € : chacun arrondit sa TVA, et il resterait 0,03 € hors taxes et −0,01 € de TVA.
  for(const [unit,each] of [[5000,1666],[10000,3333]]){
    const b=bill(unit),docs=[b],ask=amount=>rebateProblem(b,docs,[{rate:2000,amount}]).replaceAll('\u00a0',' '),give=amount=>docs.unshift(makeRebate(b,docs,[{rate:2000,amount}],{day,seq:docs.length+1,after:0,reason:'Geste'}));
    for(let i=0;i<2;i++){assert.equal(ask(each),'');give(each)}
    assert.match(ask(each),/^Il ne resterait que 0,0\d € de cette facture\. Enlève un peu moins, ou utilise « Annuler par avoir intégral »\.$/);
    assert.equal(ask(each-100),'','un euro de moins passe');give(each-100);
    assert.ok(docs[0].left.net>0&&docs[0].left.tax>0);
  }
});
