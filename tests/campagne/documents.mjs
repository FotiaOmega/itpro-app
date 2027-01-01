// PDF, dossier à emporter et sauvegarde chiffrée.
import {run,ok,eq,hostile} from './outils.mjs';
import {readFileSync} from 'node:fs';
import {pdfText,pdfOverlaps} from '../support/pdf.mjs';
import {unzip} from '../support/zip.mjs';
import {zip} from '../../app/zip.ts';
import {handover} from '../../app/handover.ts';
import {makeQuotePDF} from '../../app/quotePdf.ts';
import {makePDF} from '../../app/billPdf.ts';
import {newQuote} from '../../app/quotes.ts';
import {newCompany} from '../../app/company.ts';
import {makeInvoice,emptyBook} from '../../app/invoicing.ts';
import {newPerson,arrange,euros} from '../../app/model.ts';
import {quoteTotal} from '../../app/quotes.ts';
import {sealBackup,openBackup,restorePlan,BackupError} from '../../app/backup.ts';
import {ordered} from '../../app/seal.ts';
import {seller,vat,day} from '../support/shop.mjs';
const fonts=async url=>new Response(readFileSync('public'+url));globalThis.fetch=fonts;
const G='PDF et dossiers',plumber={...newCompany(),rev:1,name:'M',contact:'L',trade:'plombier'};
const words=(r,n)=>Array.from({length:r.int(1,n)},()=>r.pick(['Pose','chauffe-eau','évacuation','àéèêëïôùç','200','litres','n°','«','»','’','–','€','œuvre','Mulhouse','robinetterie','anticonstitutionnellement','m²','&','<b>','%'])).join(' ');
const lines=(r,taxed)=>Array.from({length:r.int(1,30)},()=>({label:words(r,18).slice(0,160).trim(),qty:r.pick([1,r.int(1,99999)/100]),unit:r.int(1,r.pick([300,3000])),rate:taxed?r.pick([550,1000,2000]):0,...(r.chance(.5)?{measure:r.pick(['heure','m²','forfait'])}:{})}));
await run(G,'devis au hasard, de 1 à 30 lignes : le PDF sort, porte le bon total et rien ne se chevauche',250,async r=>{
  const taxed=r.chance(.5),q={...newQuote(plumber,day,r.guid(),taxed?vat:seller),seq:r.int(1,999999),label:words(r,10).slice(0,120).trim(),lines:lines(r,taxed),timing:words(r,8).slice(0,160).trim(),waste:words(r,20).slice(0,500).trim(),note:words(r,30).slice(0,600).trim(),deposit:r.pick([0,30]),withdrawal:r.pick(['','services','goods']),housing:r.chance(.3)};
  const pdf=await makeQuotePDF(q,{issuer:taxed?vat:seller,buyer:words(r,6),address:words(r,8)+'\n68100 Mulhouse',place:'x'});
  const plain=s=>s.replace(/[\u00a0\u202f]/g,' ');ok(plain(pdfText(pdf)).includes(plain(euros(quoteTotal(q)))),'total absent');const bad=await pdfOverlaps(pdf);eq(bad.length,0,bad[0]);
});
await run(G,'factures au hasard : le PDF sort et rien ne se chevauche',250,async r=>{
  const taxed=r.chance(.5),s=taxed?vat:seller,b=makeInvoice(s,{kind:'billDraft',rev:1,visitId:r.guid(),clientId:r.guid(),buyer:words(r,8).slice(0,150),address:words(r,10),business:r.chance(.5),buyerSiren:'123456782',buyerVat:'',delivery:words(r,10),purchase:'',operation:'Prestations de services',due:day,note:words(r,20),lines:lines(r,taxed)},day,day,r.int(1,99999));
  const bad=await pdfOverlaps(await makePDF(b));eq(bad.length,0,bad[0]);
});
const signs=[['polonais','Łukasz Wójcik'],['tchèque','Jiří Dvořák'],['roumain','Ștefan Țurcanu'],['turc','Ayşe Yıldırım'],['croate','Ivan Đurić'],['hongrois','Erdő Győző'],['alsacien','Müller Straßer'],['vietnamien','Nguyễn Văn'],['grec','Γιώργος'],['coche','✓ Pose'],['flèche','Dépose → pose'],['inférieur','≤ 10 m'],['diamètre','⌀ 32 mm'],['diamètre courant','Ø 32 mm'],['fraction','Raccord ½ et ¾'],['trois huitièmes','Raccord ⅜'],['oméga','10 Ω'],['delta','Δ 5']];
await run(G,'nom de client ou texte courant avec un signe particulier : le PDF sort',signs,async([,text])=>{const q={...newQuote(plumber,day,crypto.randomUUID(),seller),seq:1,label:'x',lines:[{label:'Pose',qty:1,unit:100,rate:0}]};await makeQuotePDF(q,{issuer:seller,buyer:text,address:'x',place:'x'})});
await run(G,'signe qu’aucune police ne sait écrire : un refus, jamais une case vide',['Pose 🔧','株式会社','مرحبا','ไทย','\u202eabc'],async text=>{const q={...newQuote(plumber,day,crypto.randomUUID(),seller),seq:1,label:'x',lines:[{label:'Pose',qty:1,unit:100,rate:0}]};let refused=false;try{await makeQuotePDF(q,{issuer:seller,buyer:text,address:'x',place:'x'})}catch{refused=true}ok(refused,'accepté')});
await run(G,'« Emporter mes fiches » : le ZIP s’ouvre et contient chaque fiche, même avec des noms piégés',60,async r=>{
  const people=Array.from({length:r.int(1,15)},()=>({...newPerson(),rev:1,name:(r.pick(hostile).replace(/[\u0000-\u001f]/g,'')||'x')+r.text(9)})),out=await handover({rows:arrange(people),company:plumber,book:emptyBook()},{at:new Date().toISOString()}),files=unzip(Buffer.concat(zip(out.files,new Date().toISOString())));
  eq(JSON.parse(files.get('tout.json').toString()).people.length,people.length);ok([...files.keys()].every(n=>!/\.\.|^\/|\\/.test(n)),'nom de fichier dangereux');
});
const H='Sauvegarde chiffrée',pass='une phrase bien assez longue',snap={space:'a'.repeat(64),day,rows:arrange([{...newPerson(),rev:1,name:'Secret'}]),company:plumber},file=await sealBackup(snap,pass);
await run(H,'sauvegarde ouverte avec la bonne phrase : fiches identiques',1,async()=>{const back=await openBackup(file,pass);eq(JSON.stringify(ordered(back.rows)),JSON.stringify(ordered(snap.rows)));ok(!Buffer.from(file).toString('latin1').includes('Secret'),'texte en clair')});
await run(H,'sauvegarde abîmée d’un seul bit, coupée ou rallongée : toujours refusée',100,async r=>{let f=file.slice();const how=r.int(0,2);if(how===0){const i=r.int(0,f.length-1);f[i]^=1<<r.int(0,7)}else if(how===1)f=f.slice(0,r.int(0,f.length-1));else f=new Uint8Array([...f,1]);let refused=false;try{await openBackup(f,pass)}catch(e){refused=e instanceof BackupError}ok(refused,'acceptée')});
await run(H,'mauvaise phrase : toujours refusée',30,async r=>{let refused=false;try{await openBackup(file,pass+r.int(0,9999))}catch(e){refused=e instanceof BackupError}ok(refused)});
await run(H,'un client effacé ne revient pas avec une vieille sauvegarde',200,r=>{const people=Array.from({length:r.int(1,8)},()=>({...newPerson(),rev:1,name:'N'})),gone=people.filter(()=>r.chance(.5)).map(p=>p.id),plan=restorePlan({...snap,rows:arrange(people)},{...snap,rows:arrange([]),erased:gone});eq(plan.excluded,gone.length);ok(!plan.pending.some(p=>gone.includes(p.id)))});
