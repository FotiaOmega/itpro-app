import {test} from 'node:test';
import assert from 'node:assert/strict';
import {jpeg,picture,png} from './support/image.mjs';
import {pdfOverlaps,pdfWords} from './support/pdf.mjs';
import {flat,render,text} from './support/screen.mjs';
import {bench,cancel,client,credit,day,firm,invoice,rebate,seller,shop,vat,work} from './support/shop.mjs';
import {cells,unzip} from './support/zip.mjs';
import {arrange} from '../app/model.ts';
import {emptyBook,sellerSchema} from '../app/invoicing.ts';
import {accept,depositOf,newQuote,parties,placeText,signedText} from '../app/quotes.ts';
import {openBackup,restorePlan,sealBackup} from '../app/backup.ts';
import {makePDF} from '../app/billPdf.ts';
import {makeQuotePDF} from '../app/quotePdf.ts';
import {handover} from '../app/handover.ts';
import {maxLogo} from '../app/logo.ts';
import {branded,headName} from '../app/seller.ts';
import {digest} from '../app/seal.ts';
import {zip} from '../app/zip.ts';
import {keepLogo} from '../lib/logo-service.ts';

// Le nom de l'entreprise et son logo, en haut des documents. Le nom légal reste, et un document déjà signé ou émis ne bouge pas.
const legal={...seller,legal:'Léa Martin'},blue=picture(png()),red=picture(png(40,40,[200,30,30])),photo=picture(jpeg,'jpeg');
const ok=answer=>{assert.equal(answer.status,200,answer.message);return answer};
const change=async(me,next)=>{const {company,space}=await me.read(),r=await me.user.company({...company,...next},space);return {status:r.status,...await r.json()}};
// L'image est rangée d'abord, puis choisie dans le profil.
const wear=async(me,image,next={})=>{const {logo}=ok(await me.send({logo:image}));ok(await change(me,{...next,logo}));return logo};
const sent=async(me,more={})=>{const {company,book}=await me.read();return ok(await me.write({...newQuote(company,day,client.id,book.issuer),label:'Salle de bain',lines:[{label:'Receveur',qty:1,unit:30000,rate:0}],...more})).row};
// L'écran d'accord fige l'identité légale avec le nom et le logo du jour.
const sign=async(me,q)=>{const {company,book}=await me.read();return ok(await me.write(accept(q,{accepted:day,signer:client.name,signature:''},branded(book.issuer,company),client))).row};
const screen=(state,panel)=>render({entries:state.rows,payments:state.payments,book:state.book,company:state.company,logos:state.logos,panel});
// Le haut du document affiché : le nom de l'entreprise, avec son logo s'il y en a un.
const head=markup=>{const [,top]=markup.match(/<article class="bill-paper paper">(.*?)<div class="bill-parties">/s);return {name:text(top.match(/<strong>(.*?)<\/strong>/s)[1]).trim(),image:top.match(/<img[^>]* src="([^"]*)"/)?.[1]??''}};
const quotePaper=(state,q)=>{
  const {issuer,...sides}=parties(q,branded(state.book.issuer,state.company),client);
  return makeQuotePDF(q,{...sides,issuer,place:placeText(q,state.company.trade),logo:state.logos[issuer.logo]});
};
const billPaper=(state,b)=>makePDF(b,state.logos[b.issuer.logo]);
const words=async bytes=>flat(pdfWords(await bytes)).replace(/\s+/g,' ');
const images=async bytes=>Buffer.from(await bytes).toString('latin1').match(/\/Subtype \/Image/g)?.length??0;

test('Le devis et la facture portent le nom de l’entreprise, et gardent le nom légal',async()=>{
  const me=await shop(legal),q=await sent(me),bill=await invoice(me,ok(await me.write(work())).row),state=await me.read();
  for(const [panel,paper] of [[{type:'quote',id:q.id},quotePaper(state,q)],[{type:'document',bill},billPaper(state,bill)]]){
    const markup=screen(state,panel);
    assert.deepEqual(head(markup),{name:'Martin Plomberie',image:''},panel.type);
    assert.match(text(markup),/Léa Martin EI/,panel.type);
    const lines=await words(paper);
    assert.match(lines,/Martin Plomberie/,panel.type);assert.match(lines,/Léa Martin EI/,panel.type);
    assert.deepEqual(await pdfOverlaps(await paper),[],panel.type);
  }
  // Le brouillon à vérifier montre déjà le document tel qu'il sera émis.
  const other=ok(await me.write(work({label:'Fuite'}))).row,{book:{issuer}}=await me.read();
  ok(await me.bill({action:'draft',value:{...bill.draft,visitId:other.id,rev:0},visitRev:other.rev,issuerRev:issuer.rev}));
  assert.equal(head(screen(await me.read(),{type:'issue',id:other.id})).name,'Martin Plomberie');
  // La relance d'une facture est signée du nom que le client connaît.
  assert.match(decodeURIComponent(screen(state,{type:'document',bill}).match(/&body=([^"]*)"/)[1]),/Cordialement,\nMartin Plomberie$/);
});

test('Le logo se range une seule fois et se lit sur l’écran, dans le PDF et sur le rapport',async()=>{
  const me=await shop(legal),logo=await wear(me,blue);
  assert.equal(logo,await digest(blue));
  assert.equal(ok(await me.send({logo:blue})).logo,logo);
  assert.equal(me.site.sqlite.prepare("SELECT COUNT(*) AS n FROM records WHERE kind='logo'").get().n,1);
  const q=await sent(me),job=ok(await me.write(work())).row,bill=await invoice(me,job),state=await me.read();
  assert.deepEqual(state.logos,{[logo]:blue});
  // Il ne se mêle ni aux fiches, ni à chaque document : ceux-ci n'en gardent que l'empreinte.
  assert.ok(state.rows.every(row=>row.kind!=='logo'));
  assert.ok(!JSON.stringify([state.rows,state.book,state.company]).includes('base64'));
  for(const [panel,paper] of [[{type:'quote',id:q.id},quotePaper(state,q)],[{type:'document',bill},billPaper(state,bill)]]){
    assert.deepEqual(head(screen(state,panel)),{name:'Martin Plomberie',image:blue},panel.type);
    assert.equal(await images(paper),1,panel.type);
    assert.match(await words(paper),/Martin Plomberie/);assert.deepEqual(await pdfOverlaps(await paper),[]);
  }
  assert.ok(screen(state,{type:'print',row:job}).includes(blue));
  // Une image JPEG convient aussi.
  await wear(me,photo);
  assert.equal(await images(quotePaper(await me.read(),q)),1);
});

test('Un devis accepté et une facture émise gardent le nom et le logo de ce jour-là',async()=>{
  const me=await shop(legal),first=await wear(me,blue),signed=await sign(me,await sent(me)),waiting=await sent(me),bill=await invoice(me,ok(await me.write(work())).row);
  const kept=()=>me.site.sqlite.prepare("SELECT id,payload FROM records WHERE kind='invoice' OR id=? ORDER BY id").all(signed.id);
  const before=kept(),lines=await words(billPaper(await me.read(),bill));
  assert.deepEqual([signed.issuer.brand,signed.issuer.logo,bill.issuer.brand,bill.issuer.logo],['Martin Plomberie',first,'Martin Plomberie',first]);
  const second=await wear(me,red,{name:'Martin et Filles'}),state=await me.read();
  assert.deepEqual(kept(),before);
  assert.deepEqual(state.logos,{[first]:blue,[second]:red});
  for(const panel of [{type:'quote',id:signed.id},{type:'document',bill:state.book.docs[0]}])assert.deepEqual(head(screen(state,panel)),{name:'Martin Plomberie',image:blue},panel.type);
  assert.equal(await words(billPaper(state,state.book.docs[0])),lines);
  // Le devis encore en attente montre l'entreprise d'aujourd'hui.
  assert.deepEqual(head(screen(state,{type:'quote',id:waiting.id})),{name:'Martin et Filles',image:red});
  // Sans logo, les anciens documents gardent le leur, et l'image essayée qui ne sert à rien ne voyage plus.
  ok(await change(me,{logo:''}));
  const bare=await me.read();
  assert.deepEqual(bare.logos,{[first]:blue});
  assert.deepEqual(head(screen(bare,{type:'quote',id:waiting.id})),{name:'Martin et Filles',image:''});
  assert.deepEqual(head(screen(bare,{type:'quote',id:signed.id})),{name:'Martin Plomberie',image:blue});
});

test('Les documents d’avant n’ont ni nom ni logo ajoutés : leur empreinte et leur en-tête ne changent pas',async()=>{
  const me=await shop(legal),{book:{issuer}}=await me.read(),q=await sent(me);
  const old=ok(await me.write(accept(q,{accepted:day,signer:client.name,signature:''},issuer,client))).row;
  await wear(me,blue);
  const state=await me.read(),now=state.rows.find(row=>row.id===old.id);
  assert.deepEqual(now,old);
  assert.doesNotMatch(signedText(now),/brand|logo/);
  assert.deepEqual(Object.keys(sellerSchema.parse(issuer)).sort(),Object.keys(issuer).sort());
  assert.deepEqual(head(screen(state,{type:'quote',id:old.id})),{name:'Léa Martin',image:''});
  assert.equal(await images(quotePaper(state,now)),0);
  assert.equal(headName(issuer),'Léa Martin');
});

test('Un acompte et un avoir portent le même en-tête que leur facture',async()=>{
  const me=await shop({...vat,legal:'Léa Martin'}),logo=await wear(me,blue);
  const signed=await sign(me,await sent(me,{lines:[{label:'Receveur',qty:1,unit:30000,rate:2000}],deposit:30}));
  const buyer={buyer:client.name,address:'3 rue des Lilas\n68100 Mulhouse',business:false,buyerSiren:'',buyerVat:'',purchase:'',operation:'Prestations de services'};
  const {item:deposit,entry}=ok(await me.advance({action:'take',quote:signed.id,day,method:'Carte',amount:depositOf(signed),bill:{seq:1,...buyer}}));
  assert.deepEqual([deposit.issuer.brand,deposit.issuer.logo],['Martin Plomberie',logo]);
  const job=ok(await me.write(work())).row,bill=await invoice(me,job);
  await wear(me,red,{name:'Martin et Filles'});
  const {item:undone}=ok(await me.advance({...cancel(entry),target:undefined,quote:signed.id,credit:3}));
  const {item:lower}=ok(await me.bill(rebate(job,bill,[[1000,2000]],{seq:4})));
  const {item:whole}=ok(await me.bill(credit(job,bill,5)));
  for(const item of [undone,lower,whole])assert.deepEqual([item.issuer.brand,item.issuer.logo],['Martin Plomberie',logo],item.number);
});

test('Le serveur choisit lui-même le nom et le logo d’une facture',async()=>{
  const me=await shop(null);
  // L'identité légale envoyée par le navigateur ne peut pas en glisser d'autres.
  ok(await me.bill({action:'seller',value:{...legal,brand:'Faux nom',logo:'a'.repeat(64)}}));
  const {book:{issuer}}=await me.read();
  assert.deepEqual([issuer.brand,issuer.logo],[undefined,undefined]);
  const bill=await invoice(me,ok(await me.write(work())).row);
  assert.deepEqual([bill.issuer.brand,'logo' in bill.issuer],['Martin Plomberie',false]);
});

test('Seule une petite image PNG ou JPEG entre, et seulement par sa propre demande',async()=>{
  const me=await shop(legal),count=()=>me.site.sqlite.prepare("SELECT COUNT(*) AS n FROM records WHERE kind='logo'").get().n;
  const heavy='data:image/png;base64,iVBORw0KGgo'+'A'.repeat(maxLogo);
  for(const bad of ['','logo.png','https://exemple.fr/logo.png','data:image/svg+xml;base64,'+Buffer.from('<svg onload="alert(1)"/>').toString('base64'),'data:text/html;base64,PGI+',
    // Le contenu ne correspond pas au type annoncé, ou une autre donnée suit l'image.
    picture(png(),'jpeg'),picture(jpeg),picture(png(),'gif'),blue+'" onerror="alert(1)',blue+'\n',heavy,null,12,{data:blue},
    // Un texte coupé en route ne se relit nulle part : il bloquerait le dossier « Emporter mes fiches ».
    'data:image/png;base64,iVBORw0KGgoAA','data:image/png;base64,iVBORw0KGgoA=A=='])
    assert.equal((await me.send({logo:bad})).status,422,String(bad).slice(0,40));
  assert.notEqual((await me.send({logo:blue,remove:true})).status,200);
  assert.equal((await me.write({kind:'logo',id:crypto.randomUUID(),rev:0,data:blue})).status,422);
  assert.equal(count(),0);
  // Un profil ne désigne que le logo rangé dans cette entreprise.
  for(const [logo,status] of [['a'.repeat(64),409],['../x',422],[blue,422]])assert.equal((await change(me,{logo})).status,status,logo.slice(0,20));
  assert.equal((await me.read()).company.logo,'');
  // Une entreprise neuve n'a encore rien rangé.
  const paul=await me.site.enter('voisin@exemple.fr');
  assert.equal((await paul.company({...firm,rev:0,logo:'a'.repeat(64)})).status,422);
  assert.equal((await paul.read()).setup,true);
});

test('Le logo d’une entreprise reste invisible et inutilisable pour une autre',async()=>{
  const site=bench(),me=await shop(legal,site),other=await shop(seller,site,'voisin@exemple.fr'),logo=await wear(me,blue);
  assert.equal((await change(other,{logo})).status,409);
  const seen=await other.read();
  assert.deepEqual([seen.logos,seen.company.logo],[{},'']);
  assert.ok(!JSON.stringify(seen).includes(logo));
  // La même image dans deux entreprises : chacune a la sienne.
  assert.equal(await wear(other,blue),logo);
  ok(await change(other,{logo:''}));
  assert.deepEqual((await me.read()).logos,{[logo]:blue});
  assert.equal((await site.browser()('/api/records',{method:'POST',body:JSON.stringify({logo:blue}),headers:{'Content-Type':'application/json','X-App-Request':'manager'}})).status,401);
});

test('Un compte fermé ne reçoit plus de logo, et son effacement les emporte',async()=>{
  const me=await shop(legal);await wear(me,blue);
  const {space}=await me.read();
  assert.equal((await me.user.closing(true,space)).status,200);
  assert.equal((await me.send({logo:red})).status,412);
  // Même envoyé à l'instant où le compte se ferme, il n'entre pas.
  const {id}=me.site.sqlite.prepare('SELECT id FROM companies').get(),before=me.site.count('records');
  assert.equal((await keepLogo(me.site.db,id,red)).status,409);assert.equal(me.site.count('records'),before);
  await me.site.night(Date.now()+40*86_400_000);
  assert.equal(me.site.count('records'),0);
});

test('Un nom très long, un émoji ou une image abîmée n’empêchent jamais le PDF',async()=>{
  const me=await shop(legal),q=await sent(me),state=await me.read(),paper=(name,logo)=>quotePaper({...state,company:{...state.company,name,logo:logo?'a'.repeat(64):''},logos:{['a'.repeat(64)]:logo}},q);
  const long='Société de plomberie, de chauffage et de couverture de la vallée de Munster et des environs, Martin et Filles';
  for(const logo of ['',blue,picture(png(640,60))]){
    assert.match(await words(paper(long,logo)),/Société de plomberie.*…/);
    assert.deepEqual(await pdfOverlaps(await paper(long,logo)),[]);
  }
  assert.match(await words(paper('L’Atelier d’Élodie ✨ Cœur & Cie')),/L’Atelier d’Élodie Cœur & Cie/);
  // Rien ne peut s'écrire : le nom légal reprend sa place.
  assert.match(await words(paper('✨🔧')),/^Léa Martin /);
  // Bien écrites, mais sans image lisible : le serveur ne regarde pas les pixels, le document part avec le nom seul.
  for(const broken of ['data:image/png;base64,iVBORw0KGgo'+'A'.repeat(41),picture(png(0,0))]){
    ok(await me.send({logo:broken}));
    assert.match(await words(paper('Martin Plomberie',broken)),/^Martin Plomberie /);
    assert.doesNotMatch(Buffer.from(await paper('Martin Plomberie',broken)).toString('latin1'),/NaN/);
  }
});

test('Le devis de plusieurs pages garde son en-tête, et l’image n’y est qu’une fois',async()=>{
  const me=await shop(legal);await wear(me,blue);
  const q=await sent(me,{lines:Array.from({length:30},(_,i)=>({label:'Ligne '+(i+1)+' : fourniture et pose, dépose de l’ancien appareil comprise',qty:1,unit:1000,rate:0})),withdrawal:'services'});
  const paper=await quotePaper(await me.read(),q);
  assert.ok((await words(paper)).match(/Martin Plomberie/g).length>=3);
  assert.equal(await images(paper),1);assert.deepEqual(await pdfOverlaps(paper),[]);
});

test('La sauvegarde chiffrée garde les logos, et les remet avant le profil et les devis',async()=>{
  const password='quatre mots faciles à garder',me=await shop(legal),logo=await wear(me,blue),signed=await sign(me,await sent(me));
  const snap=async who=>{const {space,rows,payments,company,book,logos}=await who.read();return {space,day,rows:arrange(rows,payments),company,book,logos}};
  const mine=await snap(me),file=await openBackup(new Uint8Array(await sealBackup(mine,password)),password);
  assert.deepEqual(file.logos,{[logo]:blue});
  // Une entreprise recréée après une panne : le logo passe d'abord, puis le profil et le devis le retrouvent.
  const next=await shop(null);ok(await next.write({...client,rev:1},true));
  const plan=restorePlan(file,{...await snap(next),erased:[]});
  assert.deepEqual(plan.logos,{[logo]:blue});
  assert.equal((await change(next,{...plan.profile,rev:1})).status,409);
  for(const image of Object.values(plan.logos))ok(await next.send({logo:image}));
  ok(await change(next,{...plan.profile,rev:1}));
  assert.equal((await next.read()).logos[logo],blue);
  assert.equal(plan.pending.find(row=>row.id===signed.id).issuer.logo,logo);
  // Sans logo, le fichier garde sa forme d'avant. Le relire n'enlève pas le logo choisi depuis.
  const plain=await openBackup(new Uint8Array(await sealBackup({...mine,logos:{},company:{...mine.company,logo:''}},password)),password);
  assert.ok(!('logos' in plain));
  assert.equal(restorePlan(plain,{...mine,erased:[]}).profile,undefined);
  const former=restorePlan(plain,{...mine,company:{...mine.company,name:'Martin et Filles'},erased:[]}).profile;
  assert.deepEqual([former.name,former.logo],['Martin Plomberie',logo]);
});

test('« Emporter mes fiches » contient le logo, ses PDF le portent et le mode d’emploi l’annonce',async()=>{
  const me=await shop(legal),logo=await wear(me,photo),q=await sent(me),{rows,payments,book,company,logos}=await me.read(),at='2026-12-25T13:32:00.000Z';
  const {files}=await handover({rows:arrange(rows,payments),book,company,logos},{at}),folder=unzip(Buffer.concat(zip(files,at))),name='logos/'+logo+'.jpg';
  assert.deepEqual(Buffer.from(folder.get(name)),jpeg);
  assert.equal(Object.fromEntries(cells(folder.get('entreprise.csv'))).Logo,name);
  assert.match(flat(folder.get('LISEZ-MOI.txt').toString('utf8')),/- logos : .*\(1\)/);
  assert.equal(await images(folder.get('devis/Devis-D-000001.pdf')),1);
  assert.equal(JSON.parse(folder.get('tout.json')).company.logo,logo);
  assert.equal(q.issuer,null);
});

test('Une copie d’archive ouverte depuis une sauvegarde montre son logo, même absent d’ici',async()=>{
  const me=await shop(legal);await wear(me,blue);
  const bill=await invoice(me,ok(await me.write(work())).row);
  assert.deepEqual(head(render({panel:{type:'document',bill,archive:true,logo:blue},book:emptyBook()})),{name:'Martin Plomberie',image:blue});
});

test('Le profil dit où vont le nom et le logo, et laisse enlever ce dernier',async()=>{
  const me=await shop(legal);
  assert.match(text(screen(await me.read(),{type:'company'})),/Logo/);
  assert.doesNotMatch(text(screen(await me.read(),{type:'company'})),/Enlever le logo/);
  await wear(me,blue);
  const markup=screen(await me.read(),{type:'company'});
  assert.ok(markup.includes(blue));assert.match(text(markup),/Enlever le logo/);
});
