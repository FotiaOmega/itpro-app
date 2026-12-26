import {randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {captures,identity,journey,startCompany} from './outils.mjs';
import {jpeg,png} from '../support/image.mjs';
import {pdfWords} from '../support/pdf.mjs';

// Le nom et le logo en haut des documents, avec un métier du bâtiment, un métier à rendez-vous et un indépendant.
// L'image choisie passe par le vrai navigateur : elle y est réduite, puis lue dans le devis, sur la feuille imprimée et dans le PDF.
const trades=[
  {trade:'Plombier',name:'Martin Plomberie',contact:'Léa Martin',logo:{name:'logo.png',mimeType:'image/png',buffer:png(1800,700)}},
  {trade:'Coiffeur à domicile',name:'Salon des Lilas',contact:'Paul Dupont',logo:{name:'vitrine.jpg',mimeType:'image/jpeg',buffer:jpeg}},
  {trade:'Graphiste',name:'Studio Encre',contact:'Zoé Petit',logo:{name:'carre.png',mimeType:'image/png',buffer:png(900,900,[24,118,84])}}
];
const both='deux-appareils@exemple.fr',accounts=[both,...trades.flatMap((_,i)=>['telephone','ordinateur'].map(size=>size+i+'@exemple.fr'))];

await journey({accounts},async site=>{
  const {check}=site;
  await Promise.all(trades.flatMap(({trade,name,contact,logo},i)=>['telephone','ordinateur'].map(async size=>{
    const {page,capture,open}=await site.visitor(size+i+'@exemple.fr',{size,name:'entete-'+trade.split(' ')[0].toLowerCase()}),dialog=page.getByRole('dialog'),about=trade+', '+size+' : ';
    const press=label=>dialog.getByRole('button',{name:label,exact:true}).click();
    await startCompany(site,page,{trade,name,contact});
    await open('Réglages');
    await page.getByRole('button',{name:'Modifier mon entreprise'}).click();
    // Un fichier qui n'est pas une image est refusé sans rien perdre.
    await dialog.getByLabel('Logo').setInputFiles({name:'notes.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4')});
    check(await dialog.getByRole('alert').textContent()==='Cette image ne peut pas être lue. Choisis un fichier PNG ou JPEG.',about+'un fichier qui n’est pas une image est refusé avec un message clair');
    await dialog.getByLabel('Logo').setInputFiles(logo);
    await dialog.getByAltText('Ton logo').waitFor();
    // Enlevé puis repris : le même fichier compte encore.
    await press('Enlever le logo');
    check(!await dialog.getByAltText('Ton logo').count()&&await dialog.getByLabel('Logo').inputValue()==='',about+'le logo enlevé disparaît, avec le nom du fichier');
    await dialog.getByLabel('Logo').setInputFiles(logo);
    await dialog.getByAltText('Ton logo').waitFor();
    await capture('logo-choisi');
    await press('Enregistrer');
    await dialog.waitFor({state:'detached'});
    const [{payload}]=site.sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind='logo' AND a.email=?").all(size+i+'@exemple.fr'),kept=JSON.parse(payload).data;
    check(kept.length<=30_000,about+'le logo est réduit avant l’envoi, '+Math.ceil(kept.length*.75/1024)+' ko');

    // Un devis, avec l'identité légale demandée une seule fois.
    await page.getByRole('button',{name:'Ajouter',exact:true}).click();
    await press('Devis');
    await identity(dialog,{legal:contact});
    await press('Enregistrer');
    await dialog.getByRole('button',{name:'Client',exact:true}).click();
    await dialog.getByLabel('Nom ou raison sociale').fill('Cliente d’essai');
    await press('Reprendre le devis');
    await dialog.getByLabel('Objet du devis').fill('Travail d’essai');
    await dialog.getByLabel('Désignation 1').fill('Travail d’essai');
    await dialog.getByLabel('Prix (€)').fill('120');
    await press('Enregistrer le devis');
    const paper=dialog.locator('.bill-paper'),image=paper.locator('.letterhead img');
    await image.waitFor();
    check(await paper.locator('.letterhead strong').textContent()===name,about+'le devis porte le nom de l’entreprise');
    check((await paper.locator('.bill-parties').textContent()).includes(contact+' EI'),about+'le nom légal reste dans le devis');
    check(await image.evaluate(img=>img.complete&&img.naturalWidth>0),about+'le logo s’affiche');
    await paper.scrollIntoViewIfNeeded();
    await capture('devis');
    const [file]=await Promise.all([page.waitForEvent('download'),dialog.getByRole('link',{name:'Télécharger le PDF'}).click()]),place=join(captures,'entete-'+trade.split(' ')[0].toLowerCase()+'-'+size+'.pdf');
    await file.saveAs(place);
    const words=pdfWords(readFileSync(place)).replace(/\s+/g,' ');
    check(words.startsWith(name+' DEVIS D-000001')&&words.includes(contact+' EI'),about+'le PDF porte les deux noms');
    check(readFileSync(place).toString('latin1').includes('/Subtype /Image'),about+'le PDF contient le logo');
    // La feuille imprimée depuis le navigateur, à regarder avec les captures.
    if(size==='ordinateur')writeFileSync(place.replace('.pdf','-imprime.pdf'),await page.pdf({format:'A4',printBackground:true}));

    // Le client signe, puis l'entreprise change de nom et enlève son logo : le devis signé garde les siens.
    await press('Accord du client');
    const pad=dialog.getByLabel('Zone de signature');await pad.scrollIntoViewIfNeeded();
    const box=await pad.boundingBox();
    await page.mouse.move(box.x+30,box.y+50);await page.mouse.down();
    for(let i=1;i<30;i++)await page.mouse.move(box.x+30+i*7,box.y+50+Math.sin(i/2)*20);
    await page.mouse.up();
    await press('Enregistrer l’accord');
    await paper.getByText(/^Empreinte\s: /).waitFor();
    await press('Fermer');
    await open('Réglages');
    await page.getByRole('button',{name:'Modifier mon entreprise'}).click();
    await dialog.getByLabel('Nom de l’entreprise').fill('Nouveau nom');
    await press('Enlever le logo');
    await press('Enregistrer');
    await dialog.waitFor({state:'detached'});
    await open('Devis');
    await page.getByRole('button',{name:'Acceptés · 1',exact:true}).click();
    await page.getByRole('button',{name:/D-000001.*Travail d’essai/}).click();
    await image.waitFor();
    check(await paper.locator('.letterhead strong').textContent()===name,about+'le devis signé garde son nom et son logo');
  })));

  // Le nom et le logo changent sur l'ordinateur pendant que le téléphone vérifie sa facture : elle part avec ceux du jour, et les montre aussitôt.
  const [phone,desk]=[await site.visitor(both,{size:'telephone',name:'entete-deux'}),await site.visitor(both,{name:'entete-deux'})],sheet=phone.page.getByRole('dialog');
  await startCompany(site,phone.page);
  const day=new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris'}).format(new Date()),client={id:randomUUID(),rev:0,kind:'person',name:'Camille Durand',phone:'',email:'',plan:'Particulier',street:'3 rue des Lilas',city:'68100 Mulhouse',notes:''};
  await phone.page.evaluate(async rows=>{
    const {space}=await (await fetch('/api/records')).json();
    for(const row of rows)await fetch('/api/records',{method:'POST',body:JSON.stringify({row,remove:false}),headers:{'Content-Type':'application/json','X-App-Request':'manager','X-App-Space':space}});
  },[client,{id:randomUUID(),rev:0,kind:'visit',clientId:client.id,service:'custom',label:'Dépannage',date:day,time:'09:00',minutes:60,state:'fini',place:'onsite',price:10000,travel:0,parts:0,work:'',signature:'',signer:''}]);
  await phone.page.reload();
  await phone.open('Facturation');
  await phone.page.locator('#waiting-bills').getByRole('button',{name:/Camille Durand/}).click();
  await identity(sheet);
  await sheet.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await sheet.getByRole('button',{name:'Enregistrer et vérifier'}).click();
  await sheet.getByRole('checkbox').check();
  await desk.page.goto(site.base+'/');
  await desk.open('Réglages');
  await desk.page.getByRole('button',{name:'Modifier mon entreprise'}).click();
  await desk.page.getByLabel('Nom de l’entreprise').fill('Martin et Filles');
  await desk.page.getByLabel('Logo').setInputFiles(trades[0].logo);
  await desk.page.getByAltText('Ton logo').waitFor();
  await desk.page.getByRole('dialog').getByRole('button',{name:'Enregistrer',exact:true}).click();
  await desk.page.getByRole('dialog').waitFor({state:'detached'});
  await sheet.getByRole('button',{name:/^Émettre/}).click();
  const issued=sheet.locator('.bill-paper .letterhead');
  await issued.getByText('Martin et Filles').waitFor();
  check(await issued.locator('img').waitFor({timeout:5000}).then(()=>true,()=>false),'deux appareils : la facture montre tout de suite le logo choisi sur l’autre');
});
