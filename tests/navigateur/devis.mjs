// Du devis à la facture : Léa prépare un devis avec TVA, son client signe au doigt, elle planifie, termine et facture.
import {readFileSync} from 'node:fs';
import {identity,journey,sizes} from './outils.mjs';

for(const size of process.argv[2]?[process.argv[2]]:Object.keys(sizes)){
  console.log('\nDu devis à la facture, '+size);
  await journey({},async site=>{
    const {check,sqlite}=site,{page,capture,open}=await site.visitor('lea@exemple.fr',{size,name:'devis'});
    const dialog=page.getByRole('dialog'),main=page.getByRole('main'),paper=dialog.locator('.bill-paper');
    const press=(name,place=dialog)=>place.getByRole('button',{name,exact:true}).click();
    // Le titre de la fenêtre : le devis porte aussi son numéro sur son papier.
    const sheet=name=>dialog.locator('#modal-heading').getByText(name,{exact:true}).waitFor(),fill=(name,text)=>dialog.getByLabel(name,{exact:true}).fill(text);
    const wide=()=>page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog')].every(box=>box.scrollWidth<=box.clientWidth));
    const stored=kind=>sqlite.prepare("SELECT payload FROM records WHERE json_extract(payload,'$.kind')=? ORDER BY json_extract(payload,'$.seq')").all(kind).map(row=>JSON.parse(row.payload));
    const line=async(n,name,qty,unit,price,rate)=>{
      const row=dialog.locator('.bill-edit').nth(n-1);
      await row.getByLabel('Désignation '+n).fill(name);await row.getByLabel('Quantité').fill(qty);
      await row.getByLabel('Unité').selectOption(unit);await row.getByLabel('Prix TTC (€)').fill(price);await row.getByLabel('TVA').selectOption(rate);
    };
    const sign=async()=>{
      const pad=dialog.getByLabel('Zone de signature');await pad.scrollIntoViewIfNeeded();
      const box=await pad.boundingBox();
      await page.mouse.move(box.x+30,box.y+50);await page.mouse.down();
      for(let i=1;i<30;i++)await page.mouse.move(box.x+30+i*7,box.y+50+Math.sin(i/2)*20);
      await page.mouse.up();
    };

    await page.goto(site.base+'/');
    await page.getByRole('searchbox',{name:/Chercher un métier/}).fill('plombier');
    await page.getByRole('radio',{name:'Plombier',exact:true}).check();
    await press('Continuer',page);await page.getByRole('heading',{name:/Quels modules/}).waitFor();await press('Continuer',page);
    await page.getByLabel('Nom de l’entreprise').fill('Martin Plomberie');
    await page.getByLabel('Ton prénom et ton nom').fill('Léa Martin');
    await press('Ouvrir mon espace',page);
    await page.getByRole('heading',{name:'Bonjour Léa'}).waitFor();

    // Le premier devis demande l'identité légale, puis reprend.
    await open('Devis');
    await press('Devis',main);
    await sheet('Tes informations légales');
    await identity(dialog,{vat:'FR00123456782'});
    await fill('Téléphone','03 00 00 00 00');await fill('E-mail de contact','contact@exemple.fr');
    await dialog.getByLabel('Assurance professionnelle').fill('Assureur fictif, 1 rue du Test, 75000 Paris. France entière.');
    await press('Enregistrer');
    await sheet('Nouveau devis');

    // Un client créé depuis le devis : la saisie reprend là où elle en était.
    await fill('Objet du devis','Salle de bain');
    await press('Client');
    await sheet('Nouveau client');
    await fill('Nom ou raison sociale','Camille Durand');await fill('Adresse','3 rue des Lilas');await fill('Code postal et ville','68100 Mulhouse');await fill('E-mail','camille@exemple.fr');
    await press('Reprendre le devis');
    await sheet('Nouveau devis');
    check(await dialog.getByLabel('Objet du devis').inputValue()==='Salle de bain','le devis en cours est gardé pendant la création du client');
    await line(1,'Pose de carrelage','12,5','m²','45','1000');
    await press('Ajouter une ligne');
    await line(2,'Receveur de douche','1','','320','2000');
    check((await dialog.locator('.billtotal').innerText()).replace(/\s+/g,' ').includes('882,50 € TTC'),'le total suit la saisie : 562,50 € + 320 € = 882,50 €');
    check(await dialog.getByLabel('Droit de rétractation').inputValue()==='services','particulier chez lui : le formulaire de rétractation est joint');
    await dialog.getByLabel('Droit de rétractation').selectOption('goods');
    await dialog.getByLabel('Logement achevé').check();
    await fill('Délai ou date de réalisation','3 jours, à partir du 1er février');
    check(await wide(),'le formulaire tient en largeur');
    await capture('formulaire');
    await press('Enregistrer le devis');
    await sheet('Devis D-000001');
    check(await wide(),'le devis tient en largeur');
    await capture('en-attente');

    // Le PDF que le client reçoit.
    const link=dialog.getByRole('link',{name:'Télécharger le PDF'});await link.waitFor();
    const [file]=await Promise.all([page.waitForEvent('download'),link.click()]),bytes=readFileSync(await file.path());
    check(file.suggestedFilename()==='Devis-D-000001.pdf'&&bytes.subarray(0,5).toString()==='%PDF-','le PDF « Devis-D-000001.pdf » se télécharge');
    await press('Envoyer');
    await sheet('Envoyer le devis');
    await dialog.getByRole('link',{name:'Télécharger le PDF'}).waitFor();
    check(/882,50\s€/.test(await dialog.getByLabel('Message').inputValue())&&/pièce jointe/.test(await dialog.getByLabel('Message').inputValue()),'le message annonce le montant et la pièce jointe, avec le PDF juste au-dessus');
    await capture('message');
    await press('Retour');
    await sheet('Devis D-000001');

    // Le client signe sur l'écran.
    await press('Accord du client');
    await sheet('Accord du client');
    await press('Enregistrer l’accord');
    check(/Il manque la signature du client/.test(await dialog.getByRole('alert').innerText())&&!stored('quote')[0].accepted,'sans signature, l’accord est refusé');
    check(!/(?<!\p{L})(tu|ton|tes)(?!\p{L})/iu.test(await dialog.innerText()),'l’écran tendu au client ne contient aucun conseil pour l’artisan');
    await sign();
    await capture('accord');
    await press('Enregistrer l’accord');
    await sheet('Devis D-000001');
    await paper.getByText(/^Empreinte : [0-9a-f]{64}$/).waitFor();
    const [signed]=stored('quote');
    check(signed.accepted&&signed.signature.startsWith('M')&&signed.proof?.hash.length===64&&!!signed.proof.device,'la signature, l’heure, l’appareil et l’empreinte sont en base');
    check(await dialog.getByRole('button',{name:'Modifier',exact:true}).count()===0,'le devis signé ne se modifie plus');
    await capture('accepte');

    // Du devis au travail, puis à la facture : rien n'est ressaisi.
    await press('Planifier l’intervention');
    await dialog.getByText(/^Devis D-000001 accepté/).waitFor();
    await dialog.getByRole('button',{name:/^Enregistrer/}).click();
    await sheet('Intervention');
    check(await dialog.getByRole('button',{name:'Devis D-000001'}).count()===1,'l’intervention rappelle son devis');
    await capture('intervention');
    await press('Démarrer');
    await press('Terminer et faire signer');
    await sheet('Compte rendu');
    await dialog.locator('[name=work]').fill('Carrelage posé, étanchéité testée.');
    await dialog.getByRole('button',{name:/^Terminer/}).click();
    await sheet('Intervention');
    await press('Préparer la facture');
    await sheet('Brouillon de facture');
    const lines=await dialog.locator('.bill-edit').evaluateAll(rows=>rows.map(row=>[...row.querySelectorAll('input,select')].map(field=>field.value).join(' | ')));
    check(lines.join(' / ')==='Pose de carrelage | 12,5 | m² | 45,00 | 1000 / Receveur de douche | 1 |  | 320,00 | 2000','les lignes du devis passent seules dans la facture');
    await capture('brouillon');
    await press('Enregistrer et vérifier');
    await sheet('Vérifier le brouillon');
    await dialog.getByRole('checkbox').check();
    await dialog.getByRole('button',{name:/^Émettre/}).click();
    await sheet('Facture émise');
    const [bill]=stored('invoice');
    check(bill.number==='F-000001'&&bill.draft.lines.reduce((sum,l)=>sum+Math.round(l.qty*l.unit),0)===88250,'la facture F-000001 vaut 882,50 €, comme le devis');
    await capture('facture');
    await press('Fermer');

    // La page Devis range le devis accepté, et l'accueil ne le réclame plus.
    await open('Devis');
    await press('Acceptés · 1',main);
    check(await main.getByRole('button',{name:/D-000001.*Salle de bain/}).count()===1,'le devis est rangé dans « Acceptés »');
    check(await wide(),'la page Devis tient en largeur');
    await capture('page-devis',{fullPage:true});
  });
}
