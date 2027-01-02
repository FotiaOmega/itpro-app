import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {PDFDocument} from 'pdf-lib';
import {pdfText} from './support/pdf.mjs';
import {openSite} from './support/site.mjs';
import {arrange,newPerson,newVisit,quoteNumber,recordSchema,shift,today} from '../app/model.ts';
import {newCompany,newService} from '../app/company.ts';
import {accept,depositOf,jobFrom,newQuote,quoteMessage,filterQuotes,quoteState,quoteTerms,quoteTotal,repeatQuote,rightsEnd,signedText,usualWithdrawal,withdrawalAdvice} from '../app/quotes.ts';
import {makeQuotePDF} from '../app/quotePdf.ts';
import {openPaper} from '../app/pdfKit.ts';
import {emptyBook,issueProblem,makeInvoice,newDraft,terms} from '../app/invoicing.ts';
import {franchiseText} from '../app/seller.ts';
import {visible} from '../app/company.ts';
import {withdrawalForm,withdrawalNotice} from '../app/withdrawal.ts';
import {Workspace} from '../app/ui.tsx';
import {Screens} from '../app/screens.tsx';
import {Dialogs} from '../app/dialogs.tsx';
import {openBackup,restorePlan,sealBackup} from '../app/backup.ts';

const day=today();
const client={...newPerson(),name:'Cliente de contrôle',street:'3 rue des Lilas',city:'68100 Mulhouse',email:'cliente@exemple.fr'};
const seller={kind:'issuer',rev:1,legal:'Martin Plomberie',form:'EI',companyType:'',capital:'',siren:'123456782',address:'12 rue du Test\n68000 Colmar',email:'',tax:'franchise',vatId:'',debits:false,instructions:'Virement',mentions:'',prefix:'F-',initial:1,delay:30};
const tiles={label:'Pose de carrelage',qty:12.5,unit:4500,rate:0,measure:'m²'},trip={label:'Déplacement',qty:1,unit:2500,rate:0};
const pending=(more={})=>({id:crypto.randomUUID(),rev:0,kind:'quote',clientId:client.id,seq:0,label:'Salle de bain',date:day,until:shift(day,30),place:'onsite',address:'',
  lines:[tiles,trip],timing:'',waste:'',note:'',fee:0,housing:false,deposit:0,withdrawal:'',refused:'',accepted:'',signer:'',signature:'',early:false,issuer:null,buyer:'',buyerAddress:'',buyerContact:'',...more});
const signed={accepted:day,signer:'Cliente de contrôle',signature:'M10,10L30,30L50,20',issuer:seller,buyer:client.name,buyerAddress:'3 rue des Lilas\n68100 Mulhouse',buyerContact:'cliente@exemple.fr'};
const sha=text=>createHash('sha256').update(text).digest('hex');
// Un devis signé tel qu'une sauvegarde le garde, avec la preuve écrite par le serveur le jour de l'accord.
const proven=q=>({...q,proof:{at:'2026-12-01T10:00:00.000Z',hash:sha(signedText(q)),device:'Téléphone de contrôle',ip:'203.0.113.7',restored:''}});
const planned=(q,more={})=>({...newVisit(day,q.clientId),label:q.label,price:58750,quote:q.id,...more});

// Une entreprise prête, avec un client, sur le vrai code du serveur.
const bench=()=>openSite('artisan@exemple.fr voisin@exemple.fr');
async function shop(site=bench(),email='artisan@exemple.fr'){
  const user=await site.enter(email);
  await user.company({...newCompany(),name:'Martin Plomberie',contact:'Léa Martin',trade:'plombier'});
  const {space}=await user.read(),write=async(row,remove,from)=>{const r=await user.write(row,space,remove,from);return {status:r.status,...await r.json()}};
  return {write,read:user.read};
}
async function ready(){
  const me=await shop();
  assert.equal((await me.write(client)).status,200);
  return me;
}

test('Un devis complet est accepté, un devis bancal est refusé',()=>{
  const fine=q=>recordSchema.safeParse(q).success;
  assert.ok(fine(pending()));
  assert.ok(fine(pending({seq:1,...signed})));
  assert.ok(fine(pending({seq:1,...signed,signature:''})),'accord reçu par écrit');
  assert.ok(fine(pending({refused:day})));
  const wrong={
    'sans ligne':{lines:[]},'31 lignes':{lines:Array(31).fill(trip)},'ligne sans prix':{lines:[{...trip,unit:0}]},'sans objet':{label:' '},
    'validité déjà passée à sa création':{until:shift(day,-1)},'champ inconnu':{total:58750},'acompte de 101 %':{deposit:101},
    'total trop grand pour une fiche':{lines:[{...trip,unit:99999999},trip]},
    'accord sans numéro':signed,'preuve sans accord':{proof:proven(pending()).proof},'signature sans accord':{signature:signed.signature},'copie figée sans accord':{issuer:seller},'signataire sans accord':{signer:'Quelqu’un'},'travaux demandés plus tôt sans accord':{early:true},
    'accord sans signataire':{seq:1,...signed,signer:' '},'accord sans identité légale':{seq:1,...signed,issuer:null},'accord sans nom de client':{seq:1,...signed,buyer:''},
    'accord avant le devis':{seq:1,...signed,accepted:shift(day,-1)},'refus avant le devis':{refused:shift(day,-1)},
    'TVA sur une ligne alors que l’entreprise n’en facture pas':{seq:1,...signed,lines:[{...tiles,rate:1000}]},
    'ligne sans TVA alors que l’entreprise en facture':{seq:1,...signed,issuer:{...seller,tax:'tva',vatId:'FR00123456782'}}
  };
  for(const [name,more] of Object.entries(wrong))assert.ok(!fine(pending(more)),name);
});

test('Le serveur numérote les devis de chaque entreprise, même avec deux appareils en même temps',async()=>{
  const site=bench(),me=await shop(site),other=await shop(site,'voisin@exemple.fr'),theirs={...newPerson(),name:'Autre client'};
  await me.write(client);await other.write(theirs);
  const first=await me.write(pending());
  assert.deepEqual([first.status,first.row.seq,first.row.rev],[200,1,1]);
  const both=await Promise.all([me.write(pending()),me.write(pending())]);
  assert.deepEqual(both.map(r=>r.row.seq).sort(),[2,3]);
  // Chaque entreprise a sa propre suite.
  assert.equal((await other.write(pending({clientId:theirs.id}))).row.seq,1);
  assert.deepEqual((await me.read()).rows.filter(r=>r.kind==='quote').map(q=>q.seq).sort(),[1,2,3]);
  // Une modification garde le numéro, et le navigateur ne peut pas le changer.
  const changed=await me.write({...first.row,label:'Salle de bain et cuisine'});
  assert.deepEqual([changed.status,changed.row.seq,changed.row.rev,changed.row.label],[200,1,2,'Salle de bain et cuisine']);
  assert.equal((await me.write({...changed.row,seq:9})).status,409);
  // La fiche rendue est exactement celle qui est enregistrée.
  assert.deepEqual((await me.read()).rows.find(r=>r.id===first.row.id),changed.row);
});

test('Un devis restauré garde son numéro. Un numéro n’est jamais donné deux fois',async()=>{
  const me=await ready();
  assert.equal((await me.write(pending({seq:7}))).row.seq,7);
  assert.equal((await me.write(pending())).row.seq,8);
  // Le numéro est pris : un devis en attente reçoit le suivant, un devis signé ne peut pas changer de numéro.
  assert.equal((await me.write(pending({seq:7}))).row.seq,9);
  assert.equal((await me.write(proven(pending({seq:7,...signed})))).status,409);
  // Un numéro démesuré ne vient que d'une sauvegarde modifiée. Un devis signé ne peut pas en changer : il est refusé.
  assert.equal((await me.write(proven(pending({seq:999_999_999,...signed})))).status,409);
  const kept=await me.write(proven(pending({seq:12,...signed})));
  assert.equal(kept.row.seq,12);
  // Restauré avec son numéro, un devis signé vit comme les autres : le client peut renoncer, et le suivant prend la suite.
  assert.equal((await me.write({...kept.row,refused:day})).status,200);
  assert.equal((await me.write(pending())).row.seq,13);
});

test('Une fois accepté, un devis ne change plus et ne s’efface pas',async()=>{
  const me=await ready(),sent=(await me.write(pending({deposit:30}))).row,agreed=(await me.write({...sent,...signed})).row;
  assert.equal(agreed.accepted,day);
  for(const [name,more] of Object.entries({
    prix:{lines:[{...tiles,unit:5000},trip]},ligne:{lines:[tiles]},objet:{label:'Autre chose'},validité:{until:shift(day,60)},acompte:{deposit:50},
    signataire:{signer:'Quelqu’un d’autre'},'travaux plus tôt':{early:true},rétractation:{withdrawal:'goods'},signature:{signature:'M10,10L30,30L50,21'},entreprise:{issuer:{...seller,legal:'Autre nom'}},client:{buyer:'Autre client'},
    retour:{accepted:'',signer:'',signature:'',issuer:null,buyer:'',buyerAddress:'',buyerContact:'',proof:undefined}
  }))assert.equal((await me.write({...agreed,...more})).status,409,name);
  assert.equal((await me.write(agreed,true)).status,409,'effacement');
  // Le client peut encore renoncer : le devis reste, avec la date.
  const dropped=await me.write({...agreed,refused:day});
  assert.equal(dropped.status,200);
  assert.equal((await me.write({...dropped.row,refused:''})).status,200);
  // Un devis en attente ou refusé s'efface.
  for(const more of [{},{refused:day}]){
    const {row}=await me.write(pending(more));
    assert.equal((await me.write(row,true)).status,200);
  }
});

test('Ni accord ni refus daté de demain. Un client qui a un devis ne s’efface pas',async()=>{
  const me=await ready(),{row}=await me.write(pending());
  for(const more of [{...signed,accepted:shift(day,1)},{refused:shift(day,1)}]){
    const answer=await me.write({...row,...more});
    assert.equal(answer.status,422);assert.match(answer.message,/futur/);
  }
  assert.equal((await me.write({...client,rev:1},true)).status,409);
  await me.write(row,true);
  assert.equal((await me.write({...client,rev:1},true)).status,200);
});

test('Le travail planifié part d’un devis accepté, pour le bon client, une seule fois',async()=>{
  const me=await ready(),other={...newPerson(),name:'Autre client'};
  await me.write(other);
  const {row:waiting}=await me.write(pending());
  assert.equal((await me.write(planned(waiting))).status,409,'devis en attente');
  assert.equal((await me.write(planned({...waiting,id:crypto.randomUUID()}))).status,409,'devis inconnu');
  const {row:agreed}=await me.write({...waiting,...signed});
  assert.equal((await me.write(planned(agreed,{clientId:other.id}))).status,409,'autre client');
  // Deux appareils planifient en même temps : un seul gagne.
  const race=await Promise.all([me.write(planned(agreed)),me.write(planned(agreed))]);
  assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
  const {row:job}=race.find(r=>r.status===200);
  assert.equal(job.quote,agreed.id);
  assert.equal((await me.write({...job,clientId:other.id})).status,409,'le client ne change plus');
  assert.equal((await me.write({...agreed,refused:day})).status,409,'le devis reste, le travail est planifié');
  const {row:moved}=await me.write({...job,date:shift(day,3),price:60000});
  assert.deepEqual([moved.date,moved.price],[shift(day,3),60000]);
  // Travail annulé : le devis se planifie de nouveau, et l'ancienne fiche ne revient pas à côté de la nouvelle.
  const {row:cancelled}=await me.write({...moved,state:'annule'});
  const {row:again}=await me.write(planned(agreed));
  assert.equal(again.state,'plan');
  assert.equal((await me.write({...cancelled,state:'plan'})).status,409);
  assert.equal((await me.write(again,true)).status,200);
  assert.equal((await me.write({...cancelled,state:'plan'})).status,200);
});

test('Un devis abandonné ne se planifie pas, et le devis d’une autre entreprise encore moins',async()=>{
  const site=bench(),me=await shop(site),other=await shop(site,'voisin@exemple.fr');
  await me.write(client);await other.write(client);
  const {row:agreed}=await me.write(proven(pending({seq:1,...signed})));
  assert.equal((await other.write(planned(agreed))).status,409);
  const {row:dropped}=await me.write({...agreed,refused:day});
  assert.equal((await me.write(planned(dropped))).status,409);
  await me.write({...dropped,refused:''});
  assert.equal((await me.write(planned(agreed))).status,200);
});

test('Une fiche sans devis reste comme avant',async()=>{
  const me=await ready(),{row}=await me.write({...newVisit(day,client.id),label:'Contrôle',state:'fini',price:5000,work:'Fait'});
  assert.ok(!('quote' in row));
  const {status,row:done}=await me.write({...row,signature:'M10,10L30,30L50,20',signer:'Cliente'});
  assert.equal(status,200);
  assert.equal((await me.write({...done,label:'Autre'})).status,409);
});

test('L’accord est daté et scellé par le serveur, jamais par le téléphone',async()=>{
  const me=await ready(),{row}=await me.write(pending()),from={'CF-Connecting-IP':'203.0.113.7','User-Agent':'Téléphone de contrôle'};
  const agreed=await me.write({...row,...signed},false,from),{proof}=agreed.row;
  assert.equal(agreed.status,200);
  assert.ok(Math.abs(Date.now()-Date.parse(proof.at))<60000);
  assert.deepEqual([proof.ip,proof.device,proof.restored],['203.0.113.7','Téléphone de contrôle','']);
  assert.equal(proof.hash,sha(signedText(agreed.row)));
  assert.deepEqual((await me.read()).rows.find(r=>r.id===row.id),agreed.row);
  // Le client renonce : la preuve de son accord reste la même.
  const dropped=await me.write({...agreed.row,refused:day});
  assert.deepEqual([dropped.status,dropped.row.proof],[200,proof]);
  // Une preuve apportée par le navigateur est refusée, comme une preuve retouchée ou retirée.
  const other=(await me.write(pending())).row;
  assert.equal((await me.write({...other,...signed,proof})).status,409);
  for(const more of [{ip:''},{device:'Autre'},{at:'2026-01-01T10:00:00.000Z'},{hash:'0'.repeat(64)},{restored:proof.at}])
    assert.equal((await me.write({...dropped.row,proof:{...proof,...more}})).status,409,JSON.stringify(more));
  assert.equal((await me.write({...dropped.row,proof:undefined})).status,409);
});

test('L’empreinte change au moindre détail du devis signé, pas avec son suivi',()=>{
  const id='6f1c1b0e-3c1f-4c53-9d52-0a4a0b6f7a11',person='0b7f6a52-9f5e-4a08-8f0e-6d3c2f1b4e22';
  const q=pending({id,clientId:person,seq:1,...signed,date:'2026-12-24',until:'2027-01-23',accepted:'2026-12-24'}),print=more=>sha(signedText({...q,...more}));
  for(const [name,more] of Object.entries({numéro:{seq:2},prix:{lines:[{...tiles,unit:4501},trip]},quantité:{lines:[{...tiles,qty:12.51},trip]},unité:{lines:[{...tiles,measure:'m'},trip]},
    ordre:{lines:[trip,tiles]},validité:{until:'2027-01-24'},client:{buyer:'Autre'},contact:{buyerContact:''},entreprise:{issuer:{...seller,siren:'732829320'}},signature:{signature:'M10,10L30,30L50,21'},accord:{accepted:'2026-12-25'},note:{note:'!'}}))
    assert.notEqual(print(more),print({}),name);
  assert.equal(print({rev:5,refused:day,proof:proven(q).proof}),print({}));
  assert.equal(signedText(Object.fromEntries(Object.entries(q).reverse())),signedText(q));
  // Cette valeur ne bouge jamais : sinon les devis déjà signés ne se vérifieraient plus.
  assert.equal(print({}),'bfb706845a3756d7cb598b2646ddf777d1d28d2faab52db2af4e0f22915cd44c');
});

test('Un devis signé qui revient d’une sauvegarde le dit. Retouché ou sans preuve, il est refusé',async()=>{
  const me=await ready(),q=proven(pending({seq:3,...signed})),back=await me.write(q);
  assert.equal(back.status,200);
  assert.deepEqual({...back.row.proof,restored:''},q.proof);
  assert.ok(Math.abs(Date.now()-Date.parse(back.row.proof.restored))<60000);
  const copy=more=>({...q,id:crypto.randomUUID(),seq:4,...more});
  for(const [name,row] of Object.entries({retouché:copy({label:'Autre chose'}),'sans preuve':copy({proof:undefined})})){
    const answer=await me.write(row);
    assert.equal(answer.status,422,name);assert.match(answer.message,/devis signé/,name);
  }
});

const pass='phrase de contrôle Arwetowa',file=rows=>({space:'a'.repeat(64),day,rows:arrange(rows)});
const kept=(row,more={})=>({...row,rev:1,...more});
test('Une sauvegarde rend les devis avant les travaux qui en sont issus',async()=>{
  const agreed=kept(proven(pending({seq:4,...signed}))),waiting=kept(pending({seq:5})),job=kept(planned(agreed)),other=kept({...newPerson(),name:'Autre client'}),saved=file([kept(client),agreed,waiting,job]);
  const opened=await openBackup(await sealBackup(saved,pass),pass);
  assert.deepEqual(opened,saved);
  const plan=restorePlan(opened,file([]));
  assert.deepEqual(plan.pending.map(r=>r.kind),['person','quote','quote','visit']);
  // Sur le vrai serveur : tout revient, numéros compris, puis rien n'est restauré deux fois.
  const me=await shop();
  for(const row of plan.pending)assert.equal((await me.write(row)).status,200,row.kind);
  const now=file((await me.read()).rows);
  assert.deepEqual(now.rows.quotes.map(q=>q.seq),[5,4]);
  assert.deepEqual([restorePlan(opened,now).identical,restorePlan(opened,now).pending.length],[4,0]);
  // Un travail dont le devis manque, n'est pas accepté ou vise un autre client : le fichier est incohérent.
  for(const rows of [[kept(client),job],[kept(client),waiting,{...job,quote:waiting.id}],[kept(client),other,agreed,{...job,clientId:other.id}]])
    await assert.rejects(sealBackup(file(rows),pass));
});

test('Une restauration garde le devis actuel et ne remet pas un second travail à côté',async()=>{
  const agreed=kept(pending({seq:1,...signed})),job=kept(planned(agreed)),note=kept({...newVisit(day,client.id),label:'Sans devis'});
  const old=file([kept(client),agreed,job,note]);
  // Le devis a changé depuis : son ancienne version et le travail qui en dépend sont laissés de côté, le reste revient.
  const changed=restorePlan(old,file([kept(client),{...agreed,refused:day}]));
  assert.deepEqual([changed.conflicts.map(r=>r.id),changed.pending.map(r=>r.id)],[[agreed.id,job.id],[note.id]]);
  // Le travail a été replanifié : le serveur refuserait un doublon et la restauration s'arrêterait là.
  const again=kept(planned(agreed));
  const twice=restorePlan(old,file([kept(client),agreed,again]));
  assert.deepEqual([twice.conflicts.map(r=>r.id),twice.pending.map(r=>r.id)],[[job.id],[note.id]]);
  assert.deepEqual(restorePlan(old,file([kept(client),agreed,{...again,state:'annule'}])).pending.map(r=>r.id),[job.id,note.id]);
  // Après une perte de données, un nouveau devis a repris le numéro 1 : le devis signé ne peut pas changer le sien.
  const lost=restorePlan(old,file([kept(client),kept(pending({seq:1}))]));
  assert.deepEqual([lost.conflicts.map(r=>r.id),lost.pending.map(r=>r.id)],[[agreed.id,job.id],[note.id]]);
  // Un numéro démesuré vient d'un fichier modifié. Le serveur le refuserait aussi : il est annoncé, et le reste revient.
  const huge=restorePlan(file([kept(client),{...agreed,seq:999_999_999},job,note]),file([kept(client)]));
  assert.deepEqual([huge.conflicts.map(r=>r.id),huge.pending.map(r=>r.id)],[[agreed.id,job.id],[note.id]]);
});

// Un fichier fait par la version d'avant les devis, écrit ici avec le format 1 : en-tête, sel, vecteur, puis données chiffrées.
async function formerFile(value){
  const header=crypto.getRandomValues(new Uint8Array(40)),bytes=text=>new TextEncoder().encode(text);
  header.set(bytes('BURODEPOCHE\x01'));
  const material=await crypto.subtle.importKey('raw',bytes(pass.normalize('NFC')),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:header.subarray(12,28),hash:'SHA-256',iterations:600_000},material,{name:'AES-GCM',length:256},false,['encrypt']);
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv:header.subarray(28),additionalData:header,tagLength:128},key,bytes(JSON.stringify(value)));
  return new Uint8Array([...header,...new Uint8Array(data)]);
}
test('Une sauvegarde faite avant les devis s’ouvre encore',async()=>{
  const visit=kept({...newVisit(day,client.id),label:'Ancienne estimation',state:'devis',price:9000}),{quotes,...rows}=arrange([kept(client),visit]);
  assert.deepEqual(quotes,[]);
  const opened=await openBackup(await formerFile({space:'a'.repeat(64),day,rows}),pass);
  assert.deepEqual(opened,file([kept(client),visit]));
  assert.equal(restorePlan(opened,file([])).pending.length,2);
});

const flat=text=>text.replace(/[\u00a0\u202f]/g,' ');
const firm={...newCompany(),rev:1,name:'Martin Plomberie',contact:'Léa Martin',trade:'plombier',travel:2500};
const vat={...seller,tax:'tva',vatId:'FR00123456782'};

test('Un nouveau devis démarre avec le déplacement de l’entreprise, 30 jours de validité et le bon taux',()=>{
  const q=newQuote(firm,'2026-12-24',client.id,seller);
  assert.deepEqual([q.kind,q.rev,q.seq,q.clientId,q.date,q.until,q.place],['quote',0,0,client.id,'2026-12-24','2027-01-23','onsite']);
  assert.deepEqual(q.lines,[{label:'',qty:1,unit:0,rate:0},trip]);
  // Une prestation du catalogue remplit l'objet et la première ligne. Son prix peut être encore à définir.
  const leak={...newService(),label:'Recherche de fuite',price:9000},open={...newService(),label:'Remplacement du ballon'};
  const chosen=newQuote(firm,day,'',vat,leak);
  assert.deepEqual([chosen.label,chosen.lines],['Recherche de fuite',[{label:leak.label,qty:1,unit:9000,rate:2000},{...trip,rate:2000}]]);
  assert.equal(newQuote(firm,day,'',seller,open).lines[0].unit,0);
  // Pas de trajet à l'atelier, à distance, ou quand l'entreprise n'a pas de prix de déplacement.
  assert.equal(newQuote(firm,day,'',seller,{...leak,place:'remote'}).lines.length,1);
  assert.equal(newQuote({...firm,trade:'mecanicien'},day,'',seller).lines.length,1);
  assert.equal(newQuote({...firm,travel:0},day,'',seller).lines.length,1);
});

test('L’état d’un devis suit la réponse du client et la date de validité',()=>{
  const q=pending({date:'2026-12-01',until:'2026-12-31'});
  assert.equal(quoteState(q,'2026-12-31'),'waiting');
  assert.equal(quoteState(q,'2027-01-01'),'expired');
  assert.equal(quoteState({...q,refused:'2026-12-10'},'2027-01-01'),'refused');
  assert.equal(quoteState({...q,...signed},'2027-06-01'),'agreed');
  assert.equal(quoteState({...q,...signed,refused:day},day),'dropped');
  assert.equal(quoteNumber({...q,seq:12}),'D-000012');
  assert.equal(quoteTotal(q),58750);
  assert.equal(depositOf({...q,deposit:30}),17625);
  assert.equal(depositOf({...q,lines:[{...trip,unit:3333}],deposit:50}),1667);
});

test('L’accord fige l’entreprise et le client, puis le travail reprend le total accepté',()=>{
  const q=pending({seq:3,place:'workshop'}),agreed=accept(q,{accepted:day,signer:'Cliente de contrôle',signature:signed.signature},seller,client);
  assert.deepEqual([agreed.issuer,agreed.buyer,agreed.buyerAddress,agreed.buyerContact],[seller,client.name,'3 rue des Lilas\n68100 Mulhouse','cliente@exemple.fr']);
  assert.ok(recordSchema.safeParse(agreed).success);
  // Un devis refusé que le client accepte finalement n'est plus refusé.
  assert.equal(accept({...q,refused:day},signed,seller,client).refused,'');
  const job=jobFrom(agreed,'2027-01-12');
  assert.deepEqual([job.quote,job.clientId,job.label,job.date,job.place,job.state],[q.id,client.id,'Salle de bain','2027-01-12','workshop','plan']);
  assert.deepEqual([job.price,job.travel,job.parts],[58750,0,0]);
  assert.ok(recordSchema.safeParse(job).success);
});

test('Avec TVA, le travail vaut le total TTC du devis, comme ce que le client a signé',()=>{
  const q=pending({lines:[{...tiles,rate:1000},{...trip,rate:2000}]});
  assert.equal(jobFrom(q,day).price,58750);
  assert.equal(quoteTotal(q),58750);
});

test('Le formulaire de rétractation : proposé à un particulier chez lui ou à distance, jamais à un professionnel ni à l’atelier',()=>{
  const pro={...client,plan:'Professionnel'};
  assert.deepEqual(['onsite','remote','workshop'].map(place=>[usualWithdrawal(client,place),usualWithdrawal(pro,place),usualWithdrawal(undefined,place)]),
    [['services','',''],['services','',''],['','','']]);
});

test('Un devis se retrouve par son numéro, son objet, son client d’aujourd’hui et le nom gardé à la signature',()=>{
  const renamed={...client,name:'Nouveau nom'},agreed=kept({...pending({seq:3,label:'Terrasse'}),...signed}),open=kept(pending({seq:14}));
  const store=arrange([renamed,agreed,open]),found=q=>filterQuotes(store,q).map(quoteNumber);
  assert.deepEqual(found('D-000014'),['D-000014']);
  assert.deepEqual(found('d 3'),[]);
  assert.deepEqual(found('000003'),['D-000003']);
  assert.deepEqual(found('terrasse'),['D-000003']);
  assert.deepEqual(found('nouveau nom').sort(),['D-000003','D-000014']);
  // Le devis signé porte encore l'ancien nom : on le retrouve avec.
  assert.deepEqual(found('cliente de contrôle'),['D-000003']);
  assert.deepEqual(found(''),['D-000014','D-000003']);
});

test('Module Devis désactivé : seul un devis signé reste lisible, depuis le travail qui en vient, sans autre action',()=>{
  const off={...firm,modules:firm.modules.filter(m=>m!=='estimates')},job=kept(jobFrom(yes,day)),rows=[one,yes,job];
  assert.deepEqual(visible(arrange([client,...rows]),off).quotes.map(quoteNumber),['D-000003']);
  assert.ok(buttons(shown({company:off,panel:{type:'detail',id:job.id},rows})).some(b=>b.includes('Devis D-000003')));
  const page=shown({company:off,panel:{type:'quote',id:yes.id},rows}),free=shown({company:off,panel:{type:'quote',id:yes.id},rows:[yes]});
  assert.ok(page.includes('Bon pour accord, le')&&buttons(page).includes('Voir l’intervention'));
  for(const name of ['Envoyer','Dupliquer','Planifier l’intervention','Le client renonce','Modifier','Supprimer'])assert.ok(!buttons(page).includes(name)&&!buttons(free).includes(name),name);
});

test('Refaire un devis repart d’une fiche neuve, sans numéro ni réponse du client',()=>{
  const old=proven({...pending({seq:3,rev:2,...signed,date:'2026-01-05',until:'2026-01-20',deposit:30,note:'À savoir'})}),again=repeatQuote(old,'2026-12-24');
  assert.notEqual(again.id,old.id);
  assert.deepEqual(again,pending({id:again.id,date:'2026-12-24',until:'2027-01-08',deposit:30,note:'À savoir'}));
});

test('Le devis dit ce que la loi demande : prix du devis, validité, délai, acompte, TVA, déchets',()=>{
  const said=(q,s=seller)=>quoteTerms(q,s,client.name).map(flat);
  const base=pending({date:'2026-12-24',until:'2027-01-23'});
  assert.deepEqual(said(base),['Devis gratuit, valable jusqu’au 23 janvier 2027.','TVA non applicable, art. 293 B du CGI','Règlement : Virement']);
  const full=said({...base,fee:4500,timing:'3 jours de travail en février',deposit:30,waste:'2 m³ de gravats, déposés à la déchetterie de Colmar, 40 €',note:'Accès par la cour'},{...seller,mentions:'Assurance décennale fictive'});
  for(const text of ['Prix de ce devis : 45 €. Valable jusqu’au 23 janvier 2027.','Délai : 3 jours de travail en février','Acompte à la commande : 30 %, soit 176,25 €.','Déchets du chantier : 2 m³ de gravats, déposés à la déchetterie de Colmar, 40 €','Assurance décennale fictive','Accès par la cour'])
    assert.ok(full.includes(text),text);
  assert.ok(!full.some(t=>/arrhes/i.test(t)));
  const covered=said(base,{...seller,insurance:'Assureur fictif, Colmar, France entière',mediator:'Médiateur fictif, Paris, exemple.fr'});
  for(const text of ['Assurance professionnelle : Assureur fictif, Colmar, France entière','Médiateur de la consommation : Médiateur fictif, Paris, exemple.fr'])assert.ok(covered.includes(text),text);
  // Taux réduit dans un logement : l'attestation du client, avec le texte des impôts. Jamais sans la case cochée.
  const at=rate=>({...tiles,rate}),reduced=lines=>said({...base,lines,housing:true},vat).filter(t=>t.includes('certifie'));
  assert.deepEqual(said({...base,lines:[at(1000)]},vat).filter(t=>t.includes('certifie')),[]);
  assert.deepEqual(reduced([at(2000)]),[]);
  const [ten]=reduced([at(1000),at(2000)]),[energy]=reduced([at(550)]);
  assert.match(ten,/^Je soussigné\(e\) Cliente de contrôle certifie que les travaux réalisés concernent des locaux à usage d’habitation achevés depuis plus de deux ans/);
  assert.match(ten,/supérieure à 10 %\.$/);
  assert.match(energy,/et qu’ils ont la nature de travaux de rénovation énergétique\.$/);
  assert.deepEqual(reduced([at(1000),at(550)]).map(t=>t.slice(0,18)),['Travaux à 10 % : J','Travaux à 5,5 % : ']);
  assert.ok(!said({...base,lines:[at(1000)]},vat).some(t=>t.includes('293 B')));
});

// Textes de l'annexe I de la directive 2011/83/UE, publiés en français par l'administration : guichet.public.lu.
test('Un particulier reçoit l’information et le formulaire de rétractation, avec les mots de la loi',()=>{
  const s={...seller,phone:'03 00 00 00 00',email:'contact@exemple.fr'},q=pending({seq:12,withdrawal:'services'}),work=withdrawalNotice(q,s).map(flat),goods=withdrawalNotice({...q,withdrawal:'goods'},s).map(flat);
  assert.equal(work[0],'Vous avez le droit de vous rétracter du présent contrat sans donner de motif dans un délai de quatorze jours.');
  assert.equal(work[1],'Le délai de rétractation expire quatorze jours après le jour de la conclusion du contrat.');
  assert.match(work[2],/^Pour exercer le droit de rétractation, vous devez nous notifier \(Martin Plomberie, 12 rue du Test, 68000 Colmar, 03 00 00 00 00, contact@exemple\.fr\) votre décision/);
  assert.ok(work.at(-1).startsWith('Si vous avez demandé de commencer la prestation de services pendant le délai de rétractation, vous devrez nous payer un montant proportionnel'));
  assert.ok(!work.some(t=>/du bien\.|le bien/.test(t)));
  // Avec du matériel fourni, le délai part de sa remise au client, et le texte dit qui le reprend.
  assert.match(goods[1],/^Le délai de rétractation expire quatorze jours après le jour où vous-même, ou un tiers autre que le transporteur et désigné par vous, prend physiquement possession du bien\.$/);
  for(const text of ['Nous récupérerons le bien.','Nous prendrons en charge les frais de renvoi du bien.'])assert.ok(goods.some(t=>t.includes(text)),text);
  const form=withdrawalForm(q,s).map(flat);
  assert.equal(form[0],'(Veuillez compléter et renvoyer le présent formulaire uniquement si vous souhaitez vous rétracter du contrat.)');
  assert.equal(form[1],'À l’attention de : Martin Plomberie, 12 rue du Test, 68000 Colmar, contact@exemple.fr');
  assert.match(form[2],/^Je\/Nous \(\*\) vous notifie\/notifions \(\*\) par la présente ma\/notre \(\*\) rétractation du contrat portant sur la vente du bien \(\*\)\/pour la prestation de services \(\*\) ci-dessous : devis D-000012, « Salle de bain »$/);
  for(const text of [...work,...goods,...form])assert.doesNotMatch(text,/télécopie/);
});

test('Le message d’un devis vouvoie le client et donne le numéro, le prix et la validité',()=>{
  const q=pending({seq:12,date:'2026-12-24',until:'2027-01-23'}),said=(more,on='2026-12-24')=>{const {subject,body}=quoteMessage({...q,...more},firm,on);return flat(subject+'\n'+body)};
  assert.match(said(),/^Martin Plomberie · Devis D-000012\nBonjour,\n\n/);
  for(const text of ['devis D-000012 du 24 décembre 2026','« Salle de bain »','587,50 €','jusqu’au 23 janvier 2027','Bon pour accord','Léa Martin · Martin Plomberie'])assert.ok(said().includes(text),text);
  assert.match(said({},'2027-02-01'),/n’est plus valable depuis le 23 janvier 2027/);
  assert.match(said(signed),/Merci pour votre accord sur le devis D-000012/);
  // Le client qui peut se rétracter sait que son formulaire est dans la pièce jointe.
  assert.match(said({...signed,withdrawal:'services'}),/un exemplaire en pièce jointe, avec le formulaire de rétractation\./);
  assert.doesNotMatch(said(signed),/rétractation/);
  for(const text of [said(),said({},'2027-02-01'),said(signed)])assert.doesNotMatch(text,/(?<!\p{L})(tu|ton|ta|tes|toi)(?!\p{L})/iu);
});

test('La facture reprend les lignes du devis accepté, sans rien retaper',()=>{
  const q=pending({seq:12,rev:2,...signed,address:'8 rue du Chantier\n68000 Colmar'}),job={...jobFrom(q,day),rev:3,state:'fini'};
  const draft=newDraft(job,client,seller,day,q);
  assert.deepEqual(draft.lines,q.lines);
  assert.equal(issueProblem(seller,draft,job,day),'');
  assert.match(draft.note,/^Devis D-000012 accepté le /);
  assert.equal(draft.delivery,q.address);
  // L'assureur va sur toutes les factures, le médiateur sur celles des particuliers. Une facture émise avant garde ses mentions.
  const firm={...seller,insurance:'Assureur fictif',mediator:'Médiateur fictif'},says=(s,business)=>flat(terms(makeInvoice(s,{...draft,business},day,day,1)).join('\n'));
  assert.match(says(firm,false),/Assurance professionnelle : Assureur fictif\nMédiateur de la consommation : Médiateur fictif/);
  assert.match(says(firm,true),/Assurance professionnelle : Assureur fictif/);
  assert.doesNotMatch(says(firm,true),/Médiateur/);
  assert.doesNotMatch(says(seller,false),/Assurance|Médiateur/);
  // Sans devis, la facture part de la fiche comme avant.
  assert.equal(newDraft({...job,quote:undefined},client,seller,day).lines.length,1);
});

// Un écran ou une fenêtre, avec les fiches données et l'identité légale déjà remplie.
function shown({page='estimates',panel,rows=[],company=firm,issuer=seller}={}){
  const store=visible(arrange([client,...rows]),company);
  const value={day,date:day,page,company,rows:store,book:{...emptyBook(),issuer},online:true,getPerson:id=>store.people.find(p=>p.id===id)};
  return flat(html(el(Workspace.Provider,{value},panel?el(Dialogs,{panel}):el(Screens))).replaceAll('&amp;','&'));
}
const one=kept(pending({seq:1})),old=kept(pending({seq:2,label:'Vieux devis',date:shift(day,-60),until:shift(day,-30)})),
  yes=kept(proven(pending({seq:3,label:'Cuisine',...signed}))),no=kept(pending({seq:4,label:'Garage',refused:day})),dropped=kept(proven(pending({seq:5,label:'Véranda',...signed,refused:day})));
const buttons=text=>[...text.matchAll(/<(?:button|a)[^>]*>(.*?)<\/(?:button|a)>/g)].map(([,inner])=>inner.replace(/<svg.*?<\/svg>/g,'').replace(/<[^>]*>/g,'').trim());

test('La page Devis range ce qui attend, ce qui est accepté et ce qui est refusé',()=>{
  const page=shown({rows:[one,old,yes,no,dropped]});
  for(const tab of ['En attente · 2','Acceptés · 1','Refusés · 2'])assert.ok(page.includes('>'+tab+'<'),tab);
  for(const text of ['D-000001','Salle de bain','Cliente de contrôle','587,50 €','D-000002','Expiré'])assert.ok(page.includes(text),text);
  for(const text of ['Cuisine','Garage','Véranda'])assert.ok(!page.includes(text),text);
  assert.match(shown(),/Aucun devis en attente/);
});

test('Chaque état du devis propose les bonnes actions',()=>{
  const actions=(q,rows=[])=>buttons(shown({panel:{type:'quote',id:q.id},rows:[q,...rows]}));
  const has=(list,names)=>{for(const n of names)assert.ok(list.includes(n),n+' dans '+list.join(' | '))};
  const lacks=(list,names)=>{for(const n of names)assert.ok(!list.includes(n),n+' ne doit pas être proposé')};
  has(actions(one),['Accord du client','Envoyer','Modifier','Dupliquer','Refusé par le client','Supprimer']);
  lacks(actions(one),['Planifier l’intervention','Le client renonce','Relancer']);
  // Expiré, il ne s'envoie plus : il se relance.
  has(actions(old),['Accord du client','Relancer','Modifier']);
  lacks(actions(old),['Envoyer']);
  has(actions(yes),['Planifier l’intervention','Envoyer','Dupliquer','Le client renonce']);
  lacks(actions(yes),['Accord du client','Relancer','Modifier','Supprimer','Refusé par le client']);
  const job=kept(jobFrom(yes,day));
  has(actions(yes,[job]),['Voir l’intervention']);
  lacks(actions(yes,[job]),['Planifier l’intervention','Le client renonce']);
  has(actions(yes,[{...job,state:'annule'}]),['Planifier l’intervention']);
  has(actions(no),['Rouvrir','Dupliquer','Supprimer']);
  lacks(actions(no),['Accord du client','Envoyer','Relancer','Modifier']);
  has(actions(dropped),['Rouvrir','Dupliquer']);
  lacks(actions(dropped),['Supprimer','Planifier l’intervention']);
  assert.match(shown({panel:{type:'quote',id:crypto.randomUUID()}}),/Devis indisponible/);
});

test('Le devis affiché porte l’entreprise, le client, les lignes, les montants et les mentions',()=>{
  const paper=(q,more)=>shown({panel:{type:'quote',id:q.id},rows:[q],...more});
  const free=paper(one);
  for(const text of ['Devis D-000001','Martin Plomberie EI','SIREN 123456782','12 rue du Test','Cliente de contrôle','3 rue des Lilas','Pose de carrelage','12,5 m² × 45,00 €','562,50 €','1 unité × 25,00 €','587,50 €','Devis gratuit',franchiseText(day)])
    assert.ok(free.includes(text),text);
  // Sans TVA, ni « HT » ni « TTC » : le total est le prix à payer.
  assert.doesNotMatch(free,/ HT| TTC|Total TVA/);
  const lines=[{...tiles,rate:1000},{...trip,rate:2000}],taxed=paper(kept(pending({seq:1,lines})),{issuer:vat});
  // Avec TVA, le client lit le prix TTC que l'artisan a tapé, puis le détail du total.
  for(const text of ['12,5 m² × 45,00 € TTC · TVA 10 %','1 unité × 25,00 € TTC · TVA 20 %','562,50 € TTC','Total HT','532,19 €','Total TTC','TVA FR00123456782'])assert.ok(taxed.includes(text),text);
  // Le devis accepté garde l'entreprise et le client du jour de l'accord.
  const later=paper(yes,{issuer:{...seller,legal:'Nouveau nom',address:'Autre adresse'}});
  assert.ok(later.includes('Martin Plomberie EI')&&!later.includes('Nouveau nom'));
  for(const text of ['Bon pour accord','Cliente de contrôle','M10,10L30,30L50,20','le 1er décembre 2026 à 11:00','Empreinte : '+yes.proof.hash])assert.ok(later.includes(text),text);
  assert.ok(!later.includes('restauré'));
  assert.ok(paper({...yes,proof:{...yes.proof,restored:'2026-12-20T09:00:00.000Z'}}).includes('restauré depuis une sauvegarde le 20 décembre 2026'));
  // Le lieu est toujours écrit, avec les mots que le client comprend.
  for(const [more,text] of [[{address:'8 rue du Chantier'},'Lieu : 8 rue du Chantier'],[{},'Lieu : à l’adresse du client'],[{place:'remote'},'Lieu : à distance'],[{place:'workshop'},'Lieu : à l’atelier']])
    assert.ok(paper(kept(pending(more))).includes(text),text);
});

test('Le formulaire du devis : une ligne par prestation, avec quantité, unité et prix',()=>{
  // Une ligne finie tient sur une rangée : son détail et son montant se lisent sans l'ouvrir.
  const form=shown({panel:{type:'estimate',row:one}});
  for(const text of ['Modifier le devis','12,5 m² × 45,00 €','Ajouter une ligne','Valable jusqu’au','562,50 €','587,50 €'])assert.ok(form.includes(text),text);
  assert.doesNotMatch(form,/TVA<select/,'aucun taux à choisir sans TVA');
  // Une ligne à finir montre toutes ses cases, et garde son unité.
  const open=shown({panel:{type:'estimate',row:{...one,lines:one.lines.map(l=>({...l,unit:0}))}}});
  for(const text of ['Désignation 1','Désignation 2','Quantité','Unité','Prix (€)'])assert.ok(open.includes(text),text);
  assert.match(open,/<option value="m²" selected="">m²<\/option>/);
  const taxed=shown({panel:{type:'estimate',row:newQuote(firm,day,client.id,vat)},issuer:vat});
  for(const text of ['Nouveau devis','Prix TTC (€)','Taux de TVA'])assert.ok(taxed.includes(text),text);
  // Le catalogue remplit une ligne.
  const priced={...firm,services:[{...newService(),label:'Recherche de fuite',price:9000}]};
  assert.ok(shown({panel:{type:'estimate',row:one},company:priced}).includes('Recherche de fuite · 90 €'));
});

test('Le formulaire de rétractation suit le type de client et le lieu',()=>{
  const pro={...newPerson(),name:'Garage de contrôle',plan:'Professionnel'};
  const chosen=(person,more={})=>shown({panel:{type:'estimate',row:{...newQuote(firm,day,person.id,seller),...more}},rows:[pro]}).match(/<option value="(\w*)" selected="">(?:Pas de formulaire|Formulaire joint)/)?.[1];
  assert.equal(chosen(client),'services');
  assert.equal(chosen(client,{place:'workshop'}),'');
  assert.equal(chosen(client,{withdrawal:'goods'}),'goods');
  assert.equal(chosen(pro),undefined,'aucune question pour un professionnel');
  // Un devis déjà enregistré garde le choix de l'artisan.
  assert.equal(chosen(client,{rev:1,seq:1}),'');
  // Le texte et le formulaire suivent le devis, avec les coordonnées de l'entreprise.
  const paper=shown({panel:{type:'quote',id:one.id},rows:[{...one,withdrawal:'services'}]});
  for(const text of ['Droit de rétractation','quatorze jours après le jour de la conclusion du contrat','Formulaire de rétractation','À l’attention de : Martin Plomberie'])assert.ok(paper.includes(text),text);
  assert.doesNotMatch(shown({panel:{type:'quote',id:one.id},rows:[one]}),/rétractation/);
});

test('Les déchets sont rappelés aux métiers du bâtiment et des espaces verts, pas aux autres',()=>{
  const asks=trade=>shown({panel:{type:'estimate',row:one},company:{...firm,trade}}).includes('Déchets du chantier');
  for(const trade of ['plombier','macon','peintre','jardinier'])assert.ok(asks(trade),trade);
  for(const trade of ['coiffeur','graphiste','mecanicien'])assert.ok(!asks(trade),trade);
});

test('Sans identité légale, le premier devis la demande une seule fois, puis reprend',()=>{
  const first=shown({panel:{type:'issuer',next:{type:'estimate',row:newQuote(firm,day,client.id,null)}},issuer:null,company:{...firm,phone:'03 00 00 00 00',email:'contact@exemple.fr',address:'12 rue du Test\n68000 Colmar'}});
  assert.match(first,/obligatoires sur un devis/);
  assert.ok(first.includes('03 00 00 00 00'),'téléphone repris du profil');
  for(const text of ['contact@exemple.fr','12 rue du Test','Assurance professionnelle','Médiateur de la consommation'])assert.ok(first.includes(text),text);
});

test('L’accord du client : signature ou accord écrit, avec les règles d’un particulier signé chez lui',()=>{
  const agree=(q,person=client)=>{const store=arrange([person,q]);return flat(html(el(Workspace.Provider,{value:{day,date:day,page:'home',company:firm,rows:store,book:{...emptyBook(),issuer:seller},online:true,getPerson:()=>person}},el(Dialogs,{panel:{type:'agreement',id:q.id}}))))};
  const form=agree(kept(pending({seq:1,withdrawal:'services'})));
  for(const text of ['Accord du client','Nom du signataire','value="Cliente de contrôle"','Signer au doigt','Devis déjà signé','587,50 €','ne changera plus'])assert.ok(form.includes(text),text);
  // L'artisan tend son appareil : l'écran parle au client, sans conseil pour l'artisan.
  for(const text of [form,agree(old)])assert.doesNotMatch(text,/(?<!\p{L})(tu|ton|ta|tes|toi)(?!\p{L})|encaisse/iu);
  // Commencer avant la fin du délai demande une phrase claire du client, et seulement s'il a ce droit.
  assert.match(form,/Je demande que la prestation commence avant la fin du délai de rétractation de quatorze jours\. Je sais que je perds ce droit une fois la prestation entièrement exécutée\./);
  assert.doesNotMatch(agree(one),/rétractation/);
  // Le régime de TVA a changé depuis : les lignes sont à revoir avant l'accord.
  assert.match(agree(kept(pending({lines:[{...tiles,rate:2000}]}))),/régime de TVA/);
});

// Le client peut se rétracter quatorze jours, l'artisan ne peut rien encaisser pendant sept jours (code de la consommation, L221-18 et L221-10).
test('Après l’accord d’un particulier, l’artisan lit les vraies dates : jusqu’à quand attendre, à partir de quand encaisser',()=>{
  const on=(more,today='2026-12-24',job)=>flat(withdrawalAdvice({...pending({withdrawal:'services'}),...signed,accepted:'2026-12-24',...more},today,job));
  assert.match(on({}),/jusqu’au 7 janvier 2027\./);
  assert.match(on({}),/N’encaisse rien avant le 1er janvier 2027/);
  assert.match(on({}),/sauf pour une réparation urgente/);
  // Le premier jour où un paiement est permis, puis le dernier jour du délai, puis plus rien.
  assert.match(on({},'2026-12-31'),/N’encaisse rien/);
  assert.doesNotMatch(on({},'2027-01-01'),/N’encaisse rien/);
  assert.match(on({},'2027-01-07'),/7 janvier 2027/);
  assert.equal(on({},'2027-01-08'),'');
  // Le client a demandé de commencer tout de suite : le travail peut démarrer, le délai continue.
  assert.doesNotMatch(on({}),/a demandé que la prestation commence/);
  assert.match(on({early:true}),/a demandé que la prestation commence[^.]*\..*7 janvier 2027/);
  assert.match(on({}),/ne commence pas avant la fin du délai/);
  for(const today of ['2026-12-24','2027-01-05'])assert.doesNotMatch(on({early:true},today),/ne commence pas/i);
  assert.match(on({},'2027-01-05'),/Ne commence pas avant la fin du délai/);
  // Avec du matériel, le délai part de la livraison : aucune date inventée, jusqu'à quatorze jours après la fin du travail.
  const goods=(today,job)=>on({withdrawal:'goods'},today,job);
  assert.match(goods('2027-03-01'),/14 jours après la livraison/);
  assert.doesNotMatch(goods('2027-03-01'),/7 janvier/);
  const job={...newVisit('2027-02-10',client.id),state:'fini'};
  assert.match(goods('2027-02-24',job),/14 jours après la livraison/);
  assert.equal(goods('2027-02-25',job),'');
  // Rien à dire sans formulaire, avant l'accord, ou quand le client a renoncé.
  assert.equal(on({withdrawal:''})+on({accepted:''})+on({refused:'2026-12-24'}),'');
  const agreed=kept({...pending({seq:3,withdrawal:'services'}),...signed});
  assert.match(shown({panel:{type:'quote',id:agreed.id},rows:[agreed]}),/Ton client peut changer d’avis jusqu’au/);
});

test('Planifier avant la fin du délai : l’artisan est prévenu, sans être bloqué',()=>{
  const agreed=more=>kept({...pending({seq:3,withdrawal:'services'}),...signed,...more});
  const plan=(q,date)=>shown({panel:{type:'visit',row:jobFrom(q,date)},rows:[q],company:{...firm,services:[newService()].map(s=>({...s,label:'Recherche de fuite'}))}});
  // Quatorze jours, ou plus si le dernier tombe un week-end ou un jour férié : la limite dépend du jour où ce test tourne.
  const end=rightsEnd(day,agreed());assert.ok(end>=shift(day,14));
  assert.match(plan(agreed(),end),/Ton client peut changer d’avis jusqu’au/);
  assert.doesNotMatch(plan(agreed(),shift(end,1)),/changer d’avis/);
  assert.doesNotMatch(plan(agreed({early:true}),day),/changer d’avis/);
  assert.doesNotMatch(plan(yes,day),/changer d’avis/);
  // Les lignes viennent du devis : le catalogue ne doit pas pouvoir les remplacer d'un geste.
  assert.doesNotMatch(plan(yes,day),/Recherche de fuite/);
});

test('Le PDF du devis : lignes, total, places pour signer, puis le formulaire à détacher',async()=>{
  const vat={...seller,tax:'tva',vatId:'FR00123456782',phone:'03 00 00 00 00'},sides={issuer:seller,buyer:client.name,address:'3 rue des Lilas\n68100 Mulhouse',place:'à l’adresse du client'};
  const read=async(q,more={})=>{const bytes=await makeQuotePDF(q,{...sides,...more});return {pages:(await PDFDocument.load(bytes)).getPageCount(),pdf:await PDFDocument.load(bytes,{updateMetadata:false}),text:flat(pdfText(bytes))}};
  const open=await read(one);
  assert.equal(open.pages,1);assert.equal(open.pdf.getTitle(),'DEVIS D-000001');
  for(const text of ['DEVIS D-000001','Martin Plomberie EI','SIREN 123456782','Cliente de contrôle','68100 Mulhouse','Salle de bain','Lieu : à l’adresse du client','12,5 m²','45,00 €','562,50 €','587,50 €','Devis gratuit','TVA non applicable','Pour l’entreprise','Bon pour accord'])assert.ok(open.text.includes(text),text);
  assert.doesNotMatch(open.text,/HT|TTC|rétractation|Empreinte|Arwetowa/);
  // Avec TVA : prix TTC, puis le total hors taxe et chaque taux.
  const taxed=(await read(kept(pending({lines:[{...tiles,rate:1000},{...trip,rate:2000}]})),{issuer:vat})).text;
  for(const text of ['TVA FR00123456782','03 00 00 00 00','PRIX TTC','532,19 €','TVA 10 % sur','TVA 20 % sur','Total TTC','562,50 €','587,50 €'])assert.ok(taxed.includes(text),text);
  // Le formulaire est seul sur sa feuille. Un client qui signe sur papier peut y demander de commencer plus tôt.
  const consumer=await read({...one,withdrawal:'services'});
  assert.equal(consumer.pages,2);
  for(const text of ['Droit de rétractation','Formulaire de rétractation','Rayez la mention inutile','Je demande que la prestation commence avant la fin du délai'])assert.ok(consumer.text.includes(text),text);
  // Signé : l'accord, le tracé et la preuve remplacent les places à remplir.
  const signedPaper=await read(proven(kept({...pending({seq:3}),...signed,early:true})));
  for(const text of ['Bon pour accord, le','Cliente de contrôle','Accord enregistré par Arwetowa le 1er décembre 2026 à 11:00','Empreinte : ','À la demande du client, la prestation commence avant la fin'])assert.ok(signedPaper.text.includes(text),text);
  assert.doesNotMatch(signedPaper.text,/Pour l’entreprise/);
  // Trente lignes longues, et des caractères que la police du PDF ne connaît pas : le document s'ouvre quand même.
  const long=await read({...one,lines:Array.from({length:30},()=>({...tiles,label:'Prestation longue '.repeat(8)}))});
  assert.ok(long.pages>1);
});

test('Dans un PDF, aucun signe ne passe seul à la ligne, même dans une note tapée par l’artisan',async()=>{
  const paper=await openPaper({title:'Essai',author:'Martin Plomberie',dated:'Le 24 décembre 2026'});
  // Un mot de plus en plus long : la fin de ligne tombe tour à tour devant chaque signe.
  for(let n=150;n<=232;n++)paper.paragraph('i'.repeat(n)+' mot : « suite » ? 10 % ; 5 € !');
  const lines=pdfText(await paper.save()).split('\n');
  assert.ok(lines.filter(line=>/^i+/.test(line)).length===83&&lines.some(line=>/^suite|^« suite/.test(line)),'le texte est bien coupé en deux lignes');
  assert.deepEqual([...new Set(lines.filter(line=>/^[:;?!»%€]|«$/.test(line)))],[]);
});

test('Un travail issu d’un devis le rappelle, et la recherche retrouve un devis par son numéro',()=>{
  const job=kept(jobFrom(yes,day)),rows=[yes,job];
  assert.ok(buttons(shown({panel:{type:'detail',id:job.id},rows})).some(b=>b.includes('Devis D-000003')));
  const form=shown({panel:{type:'visit',row:{...job,price:60000}},rows});
  assert.ok(form.includes('Devis D-000003 accepté : 587,50 €'));
  assert.ok(form.includes(client.name)&&!form.includes('>Changer<'),'le client du devis accepté ne se change pas');
  assert.ok(shown({panel:{type:'contact',id:client.id},rows:[one]}).includes('D-000001'));
  assert.ok(shown({panel:{type:'search'},rows:[one]}).includes('D-000001'));
  assert.match(shown({page:'home',rows:[yes]}),/Devis acceptés à planifier/);
  assert.doesNotMatch(shown({page:'home',rows}),/Devis acceptés à planifier/);
});

test('Une ancienne estimation s’ouvre encore et se planifie, mais « Devis » crée toujours un vrai devis',()=>{
  const former=kept({...newVisit(day,client.id),label:'Ancienne estimation',state:'devis',price:9000});
  assert.match(shown({rows:[former]}),/Ancienne estimation/);
  assert.ok(buttons(shown({panel:{type:'detail',id:former.id},rows:[former]})).includes('Planifier l’intervention'));
  const states=shown({panel:{type:'visit',row:kept(planned(yes,{quote:undefined}))},rows:[]}).match(/Statut<select[^>]*>(.*?)<\/select>/)[1];
  assert.doesNotMatch(states,/Devis/);
});
