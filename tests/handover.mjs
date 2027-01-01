import {kindIds,kindOf,newRow} from '../app/kinds.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cells,unzip} from './support/zip.mjs';
import {pdfWords} from './support/pdf.mjs';
import {flat,render,text} from './support/screen.mjs';
import {cancel,client,credit,day,firm,invoice,seller,shop,take,vat,work} from './support/shop.mjs';
import {arrange,newDevice,newExpense,newPerson,newTask,newVisit,recordSchema} from '../app/model.ts';
import {newCompany,newService} from '../app/company.ts';
import {emptyBook,newDraft} from '../app/invoicing.ts';
import {accept,jobFrom,newQuote} from '../app/quotes.ts';
import {archivedAll,readArchive} from '../app/payments.ts';
import {makePDF} from '../app/billPdf.ts';
import {sellerSchema} from '../app/seller.ts';
import {handover} from '../app/handover.ts';
import {zip} from '../app/zip.ts';

// « Emporter mes fiches » : un dossier à ouvrir sans Arwetowa. Rien n'y manque, et rien n'y est faux.
const at='2026-12-25T13:32:00.000Z',drawing='M10,10L30,30L50,20';
const pose={label:'Pose',qty:2.5,unit:4000,rate:0,measure:'heure'},tray={label:'Receveur',qty:1,unit:15000,rate:0};
const neighbour={...newPerson(),name:'SARL Voisine',plan:'Professionnel',phone:'+33 6 12 34 56 78'};
const services=[{...newService(),label:'Débouchage',price:9000,minutes:45},{...newService('remote'),label:'Conseil',price:null}];

// Une entreprise avec une fiche de chaque sorte, enregistrée par le vrai serveur.
async function busy(issuer=seller){
  const me=await shop(issuer),legal=(await me.read()).book.issuer;
  const write=async row=>{const {status,message,row:saved}=await me.write(row);assert.equal(status,200,message);return saved};
  await write(neighbour);
  const sent=await write({...newQuote(firm,day,client.id,legal),label:'Salle de bain',lines:[pose,tray],deposit:30,timing:'2 jours'});
  const signed=await write(accept(sent,{accepted:day,signer:client.name,signature:drawing},legal,client));
  await write({...newQuote(firm,day,neighbour.id,legal),label:'Chauffe-eau',lines:[tray]});
  await write(jobFrom(signed,day));
  const done=await write(work({work:'Joint remplacé\nEssai sous pression',signature:drawing,signer:'Cliente'}));
  const other=await write(work({label:'Recherche de fuite',travel:0}));
  const bill=await invoice(me,done);
  assert.equal((await me.pay(take(done))).status,200);
  const {entry}=await me.pay(take(other));
  assert.equal((await me.pay(cancel(entry))).status,200);
  assert.equal((await me.bill(credit(other,await invoice(me,other)))).status,200);
  await write({...newExpense(day),label:'Joints',amount:725,notes:'Magasin du centre'});
  await write({...newDevice(client.id),label:'Chaudière',family:'Chauffage',serial:'CH-12',maintenance:day,notes:'Brûleur changé'});
  await write({...newTask(day,client.id,'Rappeler la cliente'),important:true});
  const {rows,payments,book,company}=await me.read();
  return {me,bill,done,signed,saved:rows,payments,all:{rows:arrange(rows,payments),book,company:{...company,services}}};
}
async function pack(all,more){
  const {files,notes}=await handover(all,{at,...more});
  // Comme le navigateur : les morceaux du dossier se réunissent dans un « Blob ».
  return {notes,files:unzip(Buffer.from(await new Blob(zip(files,at)).arrayBuffer()))};
}
// Un tableau lu ligne par ligne, avec le nom de ses colonnes.
function sheet(files,name){
  const [header,...rows]=cells(files.get(name+'.csv'));
  assert.ok(rows.every(row=>row.length===header.length),name+' : une ligne n’a pas le bon nombre de cases');
  return rows.map(row=>Object.fromEntries(header.map((title,i)=>[title,row[i]])));
}
const guide=files=>flat(files.get('LISEZ-MOI.txt').toString('utf8'));

test('Le dossier contient chaque fiche, telle que le serveur la garde',async()=>{
  const {all,saved,payments}=await busy(),{files,notes}=await pack(all,{trace:{seq:payments.length+1,at}});
  assert.deepEqual(notes,[]);
  const {company,book,people,quotes,visits,expenses,devices,tasks,payments:journal}=JSON.parse(files.get('tout.json'));
  const byId=list=>Object.fromEntries(list.map(row=>[row.id,row]));
  assert.equal(saved.length,10);
  assert.deepEqual(byId([people,quotes,visits,expenses,devices,tasks].flat()),byId(saved));
  assert.deepEqual([company,book,journal],[all.company,all.book,payments]);
  // Un tableau par sorte de fiche, une ligne par fiche.
  const sizes=[...files.keys()].filter(name=>name.endsWith('.csv')&&!name.includes('archive')).map(name=>[name,cells(files.get(name)).length-1]);
  assert.deepEqual(Object.fromEntries(sizes),{'clients.csv':2,'interventions.csv':3,'devis.csv':2,'devis-lignes.csv':3,'factures.csv':3,'factures-lignes.csv':4,
    'reglements.csv':3,'depenses.csv':1,'materiel.csv':1,'rappels.csv':1,'catalogue.csv':2,'entreprise.csv':sheet(files,'entreprise').length});
  assert.deepEqual([...files.keys()].filter(name=>name.includes('/')).map(name=>name.replace(/-[0-9a-f]{8}\.svg$/,'.svg')).sort(),
    ['devis/Devis-D-000001.pdf','devis/Devis-D-000002.pdf','factures/Avoir-F-000003.pdf','factures/Facture-F-000001.pdf','factures/Facture-F-000002.pdf',
      'signatures/devis-D-000001.svg','signatures/intervention-'+day+'.svg']);
});

test('Chaque fichier du dossier porte l’heure de Paris de sa préparation',async()=>{
  const files=unzip(Buffer.concat(zip([{name:'a.txt',data:Buffer.from('é')},{name:'b/vide.txt',data:Buffer.alloc(0)}],at)));
  assert.deepEqual([...files].map(([name,data])=>[name,data.toString('utf8'),data.at]),[['a.txt','é',[2026,12,25,14,32]],['b/vide.txt','',[2026,12,25,14,32]]]);
  // Au-delà, ce format ne sait plus compter ses fichiers : mieux vaut un refus qu'un dossier illisible.
  assert.throws(()=>zip(Array.from({length:65536},(_,i)=>({name:String(i),data:Buffer.alloc(0)})),at),/Trop de documents/);
});

test('Les tableaux disent les mêmes montants et les mêmes états que l’écran',async()=>{
  const {all,done,signed}=await busy(),{files}=await pack(all);
  const job=sheet(files,'interventions').find(row=>row.Identifiant===done.id);
  assert.deepEqual(job,{Date:day,Heure:'09:00','Durée en minutes':'60',Client:client.name,'Intitulé':'Dépannage',Statut:'Terminée',Lieu:'Sur place','Prix EUR':'65,00','Déplacement EUR':'10,00','Pièces EUR':'0,00',
    'Total EUR':'75,00','Enlevé par avoir EUR':'0,00','Reçu EUR':'75,00','Reste à payer EUR':'0,00',Devis:'','Adresse si elle est différente':'','Lieu enregistré':'','Bon de commande':'',Appareil:'',Relevés:'','Confié à':'',Agence:'','Compte rendu':'Joint remplacé\nEssai sous pression','Signé par':'Cliente',Signature:'signatures/intervention-'+day+'-'+done.id.slice(0,8)+'.svg',
    Identifiant:done.id,'Identifiant du client':client.id});
  assert.deepEqual(sheet(files,'interventions').filter(row=>row.Devis).map(row=>[row.Devis,row.Statut,row['Total EUR'],row['Reste à payer EUR']]),[['D-000001','Planifiée','250,00','0,00']]);
  const [first,second]=sheet(files,'devis');
  assert.deepEqual([first['Numéro'],first['État'],first.Client,first['Objet du devis'],first['Total TTC EUR'],first['Acompte demandé (%)'],first['Délai ou date de réalisation'],first['Accepté le'],first['Signé par'],first.Empreinte],
    ['D-000001','Accepté',client.name,'Salle de bain','250,00','30','2 jours',day,client.name,signed.proof.hash]);
  assert.deepEqual([second['Numéro'],second['État'],second.Client,second['Accepté le']],['D-000002','En attente',neighbour.name,'']);
  assert.deepEqual(sheet(files,'devis-lignes').map(row=>Object.values(row).slice(0,7)),[['D-000001','Pose','2,5','heure','40,00','0','100,00'],['D-000001','Receveur','1','','150,00','0','150,00'],['D-000002','Receveur','1','','150,00','0','150,00']]);
  assert.deepEqual(sheet(files,'factures').map(row=>[row['Numéro'],row.Type,row['TTC EUR'],row['Référence corrigée']]),[['F-000001','Facture','75,00',''],['F-000002','Facture','65,00',''],['F-000003','Avoir','-65,00','F-000002']]);
  assert.deepEqual(sheet(files,'factures-lignes').filter(row=>row.Document==='F-000001').map(row=>row['Total TTC EUR']),['65,00','10,00']);
  assert.deepEqual(sheet(files,'reglements').map(Object.values),[['R-000001',day,'Règlement',client.name,'Dépannage','Carte','75,00','F-000001','',''],
    ['R-000002',day,'Règlement',client.name,'Recherche de fuite','Carte','65,00','','',''],['R-000003',day,'Annulation',client.name,'Recherche de fuite','Carte','-65,00','','R-000002','Mauvais montant']]);
  assert.deepEqual(sheet(files,'catalogue').map(row=>[row.Nom,row['Prix TTC EUR'],row['Durée en minutes'],row.Lieu]),[['Débouchage','90,00','45','Sur place'],['Conseil','','60','À distance']]);
  const about=Object.fromEntries(cells(files.get('entreprise.csv')));
  assert.deepEqual([about['Nom de l’entreprise'],about['Métier'],about.SIREN,about['Raison sociale']],['Martin Plomberie','Plombier','123456782','Martin Plomberie EI']);
});

test('Chaque champ d’une fiche se lit dans un tableau, même un champ ajouté plus tard',async()=>{
  const team=[['un','Léa'],['autre','Tom']].map(([id,name])=>({id,name,role:'terrain',branch:''}));
  const tables=async({rows=[],issuer=seller,company=firm})=>[...(await pack({team,rows:arrange([client,neighbour,...rows]),book:{...emptyBook(),issuer},company:{...company,services:company.services}})).files]
    .filter(([name])=>name.endsWith('.csv')).map(([name,data])=>name+data.toString('utf8')).join('\n');
  // Une autre valeur, valable pour ce champ.
  const others={specs:{km:1},marks:[{zone:'Avant',harm:'Rayure',note:''}],things:[{label:'Raccord',qty:1,unit:'m'}],receipt:'M1,1L2,2',device:'',tongues:['en'],tongue:'en',also:{label:'Anderes Angebot',timing:'',waste:'',note:''},lang:'en',sector:'agence',tags:['Autre'],rush:{from:'19:00',to:'07:00',night:50,saturday:0,sunday:0,travel:false},site:{...newCompany().site,about:'Autre'},away:{from:day,until:day,text:''},referral:{on:true,gift:''},branches:['Autre'],stages:[{id:'a',label:'Autre'}],pay:{basis:'takings',rate:22.15},einvoice:{platform:'Autre',pace:'mois'},visitId:neighbour.id,plan:'Professionnel',state:'fini',place:'remote',category:'Assurance',status:'Prêt à rendre',withdrawal:'goods',trade:'peintre',form:'EI',tax:'tva',clientId:neighbour.id,signature:'M1,1L2,2',lines:[{...tray,label:'Autre ligne'}],services};
  // Une fiche essayée porte tous ses champs, même facultatifs : un champ ajouté au modèle doit d'abord s'écrire ici.
  const shapes=Object.fromEntries([...recordSchema.def.out.def.options,sellerSchema].map(({shape})=>[shape.kind.def.values[0],Object.keys(shape).sort()]));
  const change=(key,value)=>key==='who'?Array.isArray(value)?['autre']:'autre':typeof others[key]===typeof value?others[key]:(typeof value==='number'||value===null?(value??0)+100:typeof value==='boolean'?!value:/^\d{4}-/.test(value)?'2025-01-02':'Autre valeur');
  // « left » : ce qui ne sert qu'au logiciel, ou recopie une autre fiche. C'est dans tout.json.
  async function each(row,left,wrap){
    if(row.kind)assert.deepEqual(Object.keys(row).sort(),shapes[row.kind],'champs de la fiche '+row.kind);
    const before=await tables(wrap(row));
    for(const [key,value] of Object.entries(row))if(!['kind','rev',...left].includes(key))
      assert.notEqual(await tables(wrap({...row,[key]:change(key,value)})),before,(row.kind??'company')+'.'+key+' n’est dans aucun tableau');
  }
  const site={...newRow('estate'),clientId:client.id,label:'Les Tilleuls',street:'4 rue du Port',city:'68000 Colmar'},watched={...newDevice(client.id),label:'Clio'},alone=row=>({rows:[row,site,watched]}),proof={at,hash:'a'.repeat(64),device:'',ip:'',restored:''};
  await each({...newPerson(),name:'Essai',prospect:false,origin:'Bouche à oreille',tags:['Fidèle'],quiet:false,siret:'12345678200010',sector:'syndic',desk:'VOIRIE',ordered:true,lang:'de'},[],alone);
  await each({...newVisit(day,client.id),label:'Essai',who:['un'],branch:'Colmar',quote:neighbour.id,site:'4 rue du Port',estate:site.id,po:'BC-12',device:watched.id,specs:{km:84000}},['service','quote'],alone);
  await each({...newQuote(firm,day,client.id,seller),seq:1,label:'Essai',lines:[tray],chased:day,shared:day,job:neighbour.id,urgent:true,hold:true,estate:site.id,po:'BC-12',device:watched.id,object:'Véhicule\u00a0: Clio',reverse:true,proof,tongue:'de',also:{label:'Angebot',timing:'',waste:'',note:''}},['issuer','buyerAddress','buyerContact','proof'],alone);
  await each({...newExpense(day),label:'Essai',amount:1000,tax:10,visitId:client.id},[],alone);
  await each({...newDevice(client.id),label:'Essai',specs:{km:84000},seen:day,every:12},[],alone);
  await each({...newTask(day,client.id,'Essai'),who:['un']},[],alone);
  // Les fiches des modules, d'après leur description : la liste se complète toute seule.
  for(const id of kindIds)await each({...newRow(id),...Object.fromEntries(Object.entries(kindOf(id).fields).filter(([,f])=>f.to||f.is==='date').map(([name,f])=>[name,f.is==='date'?day:f.to==='person'?client.id:'']))},[],alone);
  await each(firm,['modules'],company=>({company}));
  await each({...seller,form:'Société',companyType:'SARL',capital:'1 000 €',siret:'12345678200010',phone:'0389000000',insurance:'Assureur',mediator:'Médiateur',brand:'Enseigne',logo:'0'.repeat(64)},['brand','logo'],issuer=>({issuer}));
});

test('Avec la TVA, les tableaux séparent le hors taxes, la taxe et le total',async()=>{
  const me=await shop(vat),legal=(await me.read()).book.issuer;
  assert.equal((await me.write({...newQuote(firm,day,client.id,legal),label:'Salle de bain',lines:[{...pose,rate:1000},{...tray,rate:2000}]})).status,200);
  const {rows,payments,book,company}=await me.read(),{files}=await pack({rows:arrange(rows,payments),book,company});
  const [quote]=sheet(files,'devis');
  assert.deepEqual([quote['Total HT EUR'],quote['TVA EUR'],quote['Total TTC EUR']],['215,91','34,09','250,00']);
  assert.deepEqual(sheet(files,'devis-lignes').map(row=>row['TVA (%)']),['10','20']);
});

test('Le détail d’une facture retombe sur son total, avec un acompte déduit comme avec un avoir',async()=>{
  const me=await shop(vat),{book:{issuer}}=await me.read();
  const {row:sent}=await me.write({...newQuote(firm,day,client.id,issuer),label:'Salle de bain',lines:[{...pose,rate:1000},{...tray,rate:2000}],deposit:30});
  const {row:signed}=await me.write(accept(sent,{accepted:day,signer:client.name,signature:''},issuer,client));
  const {buyer,address,business,buyerSiren,buyerVat,purchase,operation}=newDraft(work(),client,issuer,day);
  assert.equal((await me.advance({action:'take',quote:signed.id,day,method:'Carte',amount:7500,bill:{seq:1,buyer,address,business,buyerSiren,buyerVat,purchase,operation}})).status,200);
  const {row:done}=await me.write({...jobFrom(signed,day),state:'fini'}),bill=await invoice(me,done,{quote:signed});
  assert.equal((await me.bill(credit(done,bill))).status,200);
  const {rows,payments,book,company}=await me.read(),{files}=await pack({rows:arrange(rows,payments),book,company});
  const cents=value=>Math.round(Number(value.replace(',','.'))*100),lines=sheet(files,'factures-lignes'),docs=sheet(files,'factures');
  assert.deepEqual(docs.map(d=>[d['Numéro'],d.Type,d['TTC EUR']]),[['F-000001','Facture d’acompte','75,00'],['F-000002','Facture','175,00'],['F-000003','Avoir','-175,00']]);
  for(const doc of docs)assert.equal(lines.filter(l=>l.Document===doc['Numéro']).reduce((n,l)=>n+cents(l['Total TTC EUR']),0),cents(doc['TTC EUR']),doc['Numéro']);
  // L'acompte déduit se lit en clair, en moins.
  const taken=lines.filter(l=>l.Document==='F-000002'&&cents(l['Total TTC EUR'])<0);
  assert.deepEqual(taken.map(l=>[l['Quantité'],/^Acompte F-000001 du /.test(l['Désignation'])]),[['-1',true],['-1',true]]);
});

test('Les documents du dossier sont ceux que l’écran télécharge',async()=>{
  const {all,bill}=await busy(),{files}=await pack(all);
  assert.equal(pdfWords(files.get('factures/Facture-F-000001.pdf')),pdfWords(await makePDF(bill)));
  const quote=pdfWords(files.get('devis/Devis-D-000001.pdf'));
  for(const words of ['DEVIS D-000001',client.name,'Salle de bain','250,00 €'])assert.ok(flat(quote).includes(words)||quote.includes(words.replace(',00','')),words);
  // La signature s'ouvre toute seule dans un navigateur, sans rien d'autre que son tracé.
  assert.match(files.get('signatures/devis-D-000001.svg').toString('utf8'),/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 500 170"><path d="M10,10L30,30L50,20" [^<>]*\/><\/svg>$/);
});

test('L’archive des règlements du dossier se vérifie comme les autres',async()=>{
  const {all,payments}=await busy(),{files}=await pack(all,{trace:{seq:payments.length+1,at:'2026-12-25T13:31:00.000Z'}});
  const archive=files.get('reglements-archive.csv').toString('utf8');
  assert.deepEqual(readArchive(archive),payments);
  assert.match(archive,/"Créée le";"25 décembre 2026 à 14:31"/);
  assert.match(guide(files),/reglements-archive\.csv : /);
  // Sans trace dans le journal, le dossier ne prétend pas contenir une archive.
  const without=(await pack(all)).files;
  assert.ok(!without.has('reglements-archive.csv'));
  assert.doesNotMatch(guide(without),/reglements-archive/);
});

test('Sans règlement nouveau, le dossier reprend la dernière archive complète au lieu d’en noter une autre',async()=>{
  const {me,all,payments}=await busy(),keep=async period=>{
    const {status,entry}=await me.pay({action:'archive',period,last:(await me.log()).length});
    assert.equal(status,200);
    return entry;
  };
  assert.deepEqual([archivedAll([]),archivedAll(payments)],[undefined,undefined]);
  const whole=await keep('');
  assert.equal(archivedAll([...payments,whole]),whole);
  // Le même fichier que la première fois, sans la ligne qui note l'archive.
  const archive=async(list,trace)=>(await pack({...all,rows:{...all.rows,payments:list}},{trace})).files.get('reglements-archive.csv').toString('utf8');
  const again=await archive([...payments,whole],whole);
  assert.equal(again,await archive(payments,whole));
  assert.deepEqual(readArchive(again),payments);
  // L'archive d'une seule année ne contient pas tout.
  assert.equal(archivedAll([...payments,whole,await keep(day.slice(0,4))]),undefined);
});

test('Un texte qui ressemble à un calcul reste un texte dans chaque tableau',async()=>{
  const trap='=HYPERLINK("https://exemple.test";"Ouvrir")',who={...client,name:trap,notes:'+1',city:'@ville',street:'-2'};
  const visit=work({label:trap,work:'\t=1+1',signer:trap}),quote={...newQuote(firm,day,who.id,seller),seq:1,label:trap,lines:[{...tray,label:trap}],note:'=1',timing:'+1',address:'-rue'};
  const rows=arrange([who,visit,quote,{...newExpense(day),label:trap,notes:trap,amount:1},{...newDevice(who.id),label:trap,serial:trap,notes:trap},newTask(day,who.id,trap)]);
  const {files}=await pack({rows,book:{...emptyBook(),issuer:{...seller,legal:trap}},company:{...firm,name:trap,contact:trap,services:[{...services[0],label:trap}]}});
  let seen=0;
  for(const [name,data] of files)if(name.endsWith('.csv'))for(const cell of cells(data).flat()){
    assert.doesNotMatch(cell,/^\s*[=+@]|^\s*-(?!\d+(,\d+)?$)/,name);
    if(cell.includes('HYPERLINK'))seen++;
  }
  assert.ok(seen>=12,'le texte lui-même est gardé, '+seen+' fois');
});

test('Les tableaux portent les mots du métier',async()=>{
  const visit=newVisit(day,client.id),beast={...newDevice(client.id),label:'Rex',serial:'250',notes:'Craintif'};
  const names=async(trade,more=[])=>[...(await pack({rows:arrange([client,{...visit,label:'Essai',place:'workshop'},...more]),book:emptyBook(),company:{...newCompany(),name:'Essai',contact:'Essai',trade}})).files];
  const only=list=>list.map(([name])=>name).filter(name=>name.endsWith('.csv'));
  assert.deepEqual(only(await names('coiffeur')),['clients.csv','rendez-vous.csv','entreprise.csv']);
  assert.deepEqual(only(await names('graphiste')),['clients.csv','missions.csv','entreprise.csv']);
  assert.deepEqual(only(await names('toiletteur',[beast])),['clients.csv','rendez-vous.csv','animaux.csv','entreprise.csv']);
  assert.deepEqual(only(await names('mecanicien',[beast])),['clients.csv','interventions.csv','vehicules.csv','entreprise.csv']);
  // Après un changement de métier, le matériel déjà noté part aussi, même si le nouveau métier n'a rien à suivre.
  const hair=await names('coiffeur',[beast]);
  assert.deepEqual(only(hair),['clients.csv','rendez-vous.csv','materiel.csv','entreprise.csv']);
  const files=new Map(hair);
  assert.match(guide(files),/rendez-vous\.csv : tes rendez-vous \(1\)/);
  assert.doesNotMatch([...files.values()].map(data=>data.toString('utf8')).join('\n').replace(/"trade":|"rev":/g,''),/intervention/i);
  assert.deepEqual(sheet(files,'rendez-vous').map(row=>[row.Statut,row.Lieu]),[['Planifié','Dans mes locaux']]);
});

test('Un document impossible à écrire en PDF est signalé, et ses données restent dans le dossier',async()=>{
  const {all}=await busy(),strange='株式会社 Test',docs=all.book.docs.map(b=>b.seq===1?{...b,draft:{...b.draft,buyer:strange}}:b);
  const {files,notes}=await pack({...all,book:{...all.book,docs}});
  assert.ok(!files.has('factures/Facture-F-000001.pdf')&&files.has('factures/Facture-F-000002.pdf'));
  assert.equal(notes.length,1);
  assert.match(flat(notes[0]),/Facture-F-000001.*imprime/);
  assert.ok(guide(files).includes(flat(notes[0])),'le mode d’emploi le dit aussi');
  assert.equal(sheet(files,'factures').find(row=>row['Numéro']==='F-000001').Client,strange);
});

test('Un devis sans l’identité légale de l’entreprise n’a pas de PDF, et le dossier dit pourquoi',async()=>{
  const quote={...newQuote(firm,day,client.id,null),seq:7,label:'Essai',lines:[tray]};
  const {files,notes}=await pack({rows:arrange([client,quote]),book:emptyBook(),company:firm});
  assert.deepEqual([...files.keys()].filter(name=>name.includes('/')),[]);
  assert.match(flat(notes.join('\n')),/Devis-D-000007.*identité légale/);
  assert.equal(sheet(files,'devis').length,1);
  assert.equal(sheet(files,'devis-lignes').length,1);
});

test('Un module désactivé ne retire rien du dossier',async()=>{
  const {all}=await busy(),names=files=>[...files.keys()].sort();
  const full=await pack(all),quiet=await pack({...all,company:{...all.company,modules:[]}});
  assert.deepEqual(names(quiet.files),names(full.files));
});

test('Une entreprise toute neuve a un dossier simple',async()=>{
  const {files,notes}=await pack({rows:arrange([]),book:emptyBook(),company:firm});
  assert.deepEqual([[...files.keys()],notes],[['LISEZ-MOI.txt','entreprise.csv','tout.json'],[]]);
});

test('Le mode d’emploi annonce chaque fichier du dossier, et rien d’autre',async()=>{
  const {all,payments}=await busy(),{files}=await pack(all,{trace:{seq:payments.length+1,at}}),said=guide(files);
  const inside=new Set([...files.keys()].map(name=>name.replace(/\/.*/,'')));
  const told=[...said.matchAll(/^- ([\w.-]+) : /gm)].map(([,name])=>name);
  assert.deepEqual(new Set([...told,'LISEZ-MOI.txt']),inside);
  assert.match(said,/- clients\.csv : tes clients \(2\)/);
  assert.match(said,/- factures : .*PDF \(3\)/);
  for(const words of ['Martin Plomberie','25 décembre 2026 à 14:32','pas protégé par un mot de passe','apostrophe','centimes','10 ans'])assert.ok(said.includes(words),words);
  // Le bloc-notes de Windows veut ses propres fins de ligne.
  assert.doesNotMatch(files.get('LISEZ-MOI.txt').toString('utf8'),/[^\r]\n/);
});

test('La préparation avance document par document, et s’arrête quand la fenêtre se ferme',async()=>{
  const {all}=await busy(),seen=[];
  await handover(all,{at,step:async(done,total)=>{seen.push([done,total]);return true}});
  assert.deepEqual(seen,[0,1,2,3,4].map(done=>[done,5]));
  assert.equal(await handover(all,{at,step:async done=>done<2}),null);
});

test('Les réglages proposent d’emporter ses fiches, et la fenêtre prévient que le dossier n’est pas protégé',()=>{
  assert.match(text(render({page:'settings'})),/Emporter mes fiches[\s\S]*Préparer mon dossier/);
  const window=text(render({panel:{type:'handover'}}));
  assert.match(window,/tableaux/);
  assert.match(window,/pas protégé par un mot de passe/);
  assert.match(window,/Préparer le dossier/);
  // Les mots du métier, ici aussi.
  assert.match(window,/interventions/);
  assert.match(text(render({panel:{type:'handover'},company:{...firm,trade:'coiffeur'}})),/rendez-vous/);
});

test('Les photos partent dans le dossier, et une photo illisible est comptée',async()=>{
  const {all,done}=await busy(),shot=(id,when)=>({id,visit:done.id,when,at:day+'T09:00:00.000Z'}),photos=[shot('11111111-0000-4000-8000-000000000001','before'),shot('22222222-0000-4000-8000-000000000002','after')];
  const {files,notes}=await pack({...all,photos},{photo:async id=>{if(id.startsWith('2'))throw Error();return new Uint8Array([255,216,1])}});
  const [before,after]=sheet(files,'photos');
  assert.deepEqual([before.Moment,after.Moment,before.Client],['Avant','Après',client.name]);
  assert.deepEqual([...files.get(before.Fichier)],[255,216,1]);assert.ok(!files.has(after.Fichier));
  assert.match(before.Fichier,/^photos\/\d{4}-\d\d-\d\d-avant-11111111\.jpg$/);
  assert.match(notes.join(),/Photos qui n’ont pas pu être lues.*1/);
  assert.match(guide(files),/photos : les photos de tes travaux \(1\)/);
  assert.equal(JSON.parse(files.get('tout.json')).photos.length,2);
  // Sans photo dans l'espace, le dossier n'en parle pas.
  const plain=await pack(all);assert.ok(!('photos' in JSON.parse(plain.files.get('tout.json'))));assert.doesNotMatch(guide(plain.files),/photo/i);
});
test('Les fichiers des documents partent aussi, chacun sous son nom, et un fichier absent est compté',async()=>{
  const {all,done}=await busy(),hash='a'.repeat(64),doc=(n,more)=>({...newRow('doc',{label:'Plan / cuisine',cat:'plan',size:3,type:'pdf',hash,at:day+'T09:00:00.000Z',...more}),id:n+n.repeat(6)+n+'-0000-4000-8000-000000000001'.replace('1',n),rev:1});
  const docs=[doc('1',{clientId:done.clientId,visitId:done.id}),doc('2',{label:'Décennale',cat:'decennale'}),doc('3',{label:'Kbis',cat:'kbis',size:0,type:'',hash:''})];
  const {files,notes}=await pack({...all,rows:{...all.rows,more:{...all.rows.more,doc:docs}}},{file:async id=>{if(id.startsWith('2'))throw Error();return new Uint8Array([37,80,68,70])}});
  const rows=Object.fromEntries(sheet(files,'documents').map(r=>[r.Nom,r]));
  assert.equal(rows['Plan / cuisine'].Fichier,'documents/Plan-cuisine-11111111.pdf');assert.deepEqual([...files.get('documents/Plan-cuisine-11111111.pdf')],[37,80,68,70]);
  assert.ok(!files.has(rows['Décennale'].Fichier));assert.equal(rows.Kbis.Fichier,'','sans fichier déposé, la case reste vide');
  assert.match(notes.join(),/Documents qui n’ont pas pu être lus.*1/);assert.match(guide(files),/documents : les fichiers de tes documents \(1\)/);
});

test('Un papier de prise en charge et un travail confié se lisent en clair, sans « [object Object] »',async()=>{
  const job={...newVisit(day,client.id),label:'Freins',rev:1},paper={...newRow('intake',{visitId:job.id,object:'Véhicule\u00a0: Clio',date:day,time:'08:10',asked:'Freins',marks:[{zone:'Côté droit',harm:'Rayure',note:'portière'},{zone:'Avant',harm:'Éclat',note:''}],specs:{km:84000},signer:'Alice',signature:'M1,1L2,2',receipt:'M3,3L4,4',back:day,taken:'Bob'}),rev:1};
  const errand={...newRow('errand',{visitId:job.id,what:'Poser le ballon',date:day,things:[{label:'Ballon 200 L',qty:1,unit:'u'},{label:'Raccord',qty:2.5,unit:'m'}]}),rev:1};
  const {files}=await pack({rows:arrange([client,job,paper,errand]),book:emptyBook(),company:firm}),text=[...files].filter(([name])=>name.endsWith('.csv')).map(([,data])=>data.toString('utf8')).join('\n');
  assert.doesNotMatch(text,/\[object|undefined/);
  const [row]=sheet(files,'prises-en-charge');assert.equal(row['À signaler à l’arrivée'].replace(/\u00a0/g,' '),'Côté droit : rayure, portière\nAvant : éclat');assert.match(row['Relevés à l’arrivée'],/Kilométrage/);
  // Les deux signatures sont des dessins, chacune dans son fichier.
  assert.match(row.Signature,/^signatures\/.+\.svg$/);assert.notEqual(row.Signature,row['Signature au retour']);for(const name of [row.Signature,row['Signature au retour']])assert.ok(files.has(name),name);
  assert.equal(sheet(files,'travaux-confies')[0]['Matériel'],'Ballon 200 L\u00a0: 1\nRaccord\u00a0: 2,5 m');
});
