// Les prix d'achat comparés : un article acheté, l'accord de participer, le calcul de nuit avec six entreprises, puis l'article payé trop cher. Et une facture de fournisseur entrée en stock.
import {randomUUID} from 'node:crypto';
import {newCompany} from '../../app/company.ts';
import {newRow} from '../../app/kinds.ts';
import {audit,dayOf,journey,legal,post,put,spill,startCompany,turnOn,until} from './outils.mjs';

await journey({vars:{SIMULATIONS:'prix'},accounts:['patron-a@exemple.fr','patron-b@exemple.fr']},async site=>{
  const {check,sqlite}=site,code='3245060000011';
  // Cinq autres entreprises, déjà là. Elles paient entre 10 et 10,40 €.
  for(let i=0;i<5;i++){
    const id=randomUUID(),item=newRow('item',{label:'Article confidentiel',code}),move=newRow('move',{itemId:item.id,why:'achat',qty:3,cost:1000+i*10,date:dayOf(-20)});sqlite.prepare('INSERT INTO companies (id,revision,created,payload) VALUES (?,1,?,?)').run(id,Date.now(),JSON.stringify({...newCompany(),name:'Concurrent '+i,contact:'Secret',address:'1 rue du Test\n68000 Colmar',compare:true}));
    for(const [row,client] of [[item,null],[move,item.id]])sqlite.prepare('INSERT INTO records (owner,id,kind,client,revision,payload) VALUES (?,?,?,?,1,?)').run(id,row.id,row.kind,client,JSON.stringify({...row,rev:1}));
  }
  const pages=await Promise.all([['telephone','a'],['ordinateur','b']].map(async([size,letter])=>{
    const email='patron-'+letter+'@exemple.fr',about=letter+' : ',boss=await site.visitor(email,{size,name:'prix-'+letter,reducedMotion:'reduce'}),{page}=boss,main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)');
    const says=async(place=dialog)=>(await place.innerText()).replace(/[\s\u00a0\u202f]+/g,' '),shut=async()=>{while(await dialog.count()){await page.keyboard.press('Escape');await page.waitForTimeout(250)}};
    const fits=async label=>{const back=page.viewportSize(),wrong=await spill(page);await page.setViewportSize(back);check(!wrong.length,about+label+' tient sur un petit téléphone'+(wrong.length?' : '+wrong.join(' ; '):''));const faults=[];await audit(page,faults,label);check(!faults.length,about+label+' se lit à voix haute'+(faults.length?' : '+faults.join(', '):''))};
    const kept=kind=>sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind=? AND a.email=?").all(kind,email).map(row=>JSON.parse(row.payload));
    await startCompany(site,page,{trade:'Plombier'});await turnOn(page,'stock');if((await post(page,'/api/records',{billing:{action:'seller',value:legal}})).status!==200)throw Error('Identité légale refusée');
    const {company}=await page.evaluate(async()=>(await fetch('/api/records')).json());if((await post(page,'/api/company',{company:{...company,address:'2 rue du Port\n68100 Mulhouse'}})).status!==200)throw Error('Adresse refusée');
    await put(page,newRow('item',{label:'Mitigeur de lavabo',code,ref:'MIT-400'}));await page.reload();await main.waitFor();

    // La facture du fournisseur remplit le stock, au prix payé.
    await boss.open('Finances');await main.getByRole('button',{name:'Noter une facture reçue'}).click();await dialog.locator('input[type=file]').setInputFiles({name:'facture.xml',mimeType:'text/xml',buffer:Buffer.from(`<Invoice><ID>FA-9</ID><IssueDate>${dayOf(-1)}</IssueDate><DocumentCurrencyCode>EUR</DocumentCurrencyCode><AccountingSupplierParty><Party><PartyLegalEntity><RegistrationName>Comptoir du Rhin</RegistrationName></PartyLegalEntity></Party></AccountingSupplierParty><TaxTotal><TaxAmount>0</TaxAmount></TaxTotal><LegalMonetaryTotal><TaxExclusiveAmount>26.00</TaxExclusiveAmount><TaxInclusiveAmount>26.00</TaxInclusiveAmount></LegalMonetaryTotal><InvoiceLine><InvoicedQuantity unitCode="C62">2</InvoicedQuantity><Item><Name>Mitigeur</Name><StandardItemIdentification><ID>${code}</ID></StandardItemIdentification></Item><Price><PriceAmount>13</PriceAmount></Price></InvoiceLine></Invoice>`)});
    await dialog.getByText(/Un article de ton stock est sur cette facture/).waitFor();await boss.capture('stock',{fullPage:true});await dialog.getByRole('button',{name:'Entrer en stock'}).click();await until(()=>kept('move').length===1,'le mouvement de stock');const [move]=kept('move');check(move.qty===2&&move.cost===1300&&move.notes==='Facture FA-9',about+'l’article entre en stock avec sa quantité, son prix et le numéro de la facture');await dialog.getByRole('button',{name:'Entrer en stock'}).waitFor({state:'detached'});check(true,about+'la même facture ne peut pas entrer deux fois');await shut();

    // Participer : le texte d'abord, l'accord ensuite.
    await boss.open('Stock');await main.getByRole('button',{name:'Comparer mes prix d’achat'}).click();await dialog.getByRole('button',{name:'Participer'}).waitFor();check(/sans ton nom, puis sont oubliés/.test(await says()),about+'ce que deviennent les prix est dit avant l’accord');await fits('la demande d’accord');await boss.capture('accord',{fullPage:true});
    await dialog.getByRole('button',{name:'Participer'}).click();await dialog.getByText(/Pas encore de prix à comparer/).waitFor();await shut();return {about,boss,page,main,dialog,says,fits,shut};
  }));
  // La nuit passe : Cloudflare lance la tâche, et l'indice se calcule.
  const night=await fetch(site.base+'/cdn-cgi/handler/scheduled?cron=17+2+*+*+*');check(night.ok,'la tâche de nuit se termine : '+night.status);const rows=sqlite.prepare('SELECT * FROM prices').all();check(rows.length===4&&rows.every(r=>r.price===1000||r.price===1050)&&!/Concurrent|confidentiel|Secret/.test(JSON.stringify(rows)),'l’indice garde un prix par zone, et aucun nom : '+rows.map(r=>r.zone+' '+r.price).join(', '));
  await Promise.all(pages.map(async({about,boss,page,main,dialog,says,fits,shut})=>{
    await page.reload();await main.waitFor();await boss.open('Stock');await main.getByRole('button',{name:'Comparer mes prix d’achat'}).click();await dialog.getByText(/plus cher que d’habitude/).waitFor();check(/Mitigeur de lavabo/.test(await says())&&/Tu le paies 13 €/.test(await says())&&/dans ton département \(68\)/.test(await says())&&/\+(30|24) %/.test(await says()),about+'l’article payé trop cher est montré, avec l’écart et la zone');await fits('les prix comparés');await boss.capture('compare',{fullPage:true});
    await dialog.getByRole('button',{name:'Ne plus participer'}).click();await dialog.getByRole('button',{name:'Participer',exact:true}).waitFor();check(!/Mitigeur/.test(await says()),about+'arrêter de participer ferme la comparaison');await shut();
  }));
});
