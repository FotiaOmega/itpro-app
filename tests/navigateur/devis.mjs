// Du devis à la facture : Léa prépare un devis avec TVA, son client signe au doigt, elle encaisse un acompte et le corrige,
// puis elle planifie, termine, facture le reste et l'encaisse.
import {readFileSync} from 'node:fs';
import {identity,journey,rateLines,sizes,startCompany} from './outils.mjs';
import {cells,unzip} from '../support/zip.mjs';

for(const size of process.argv[2]?[process.argv[2]]:Object.keys(sizes)){
  console.log('\nDu devis à la facture, '+size);
  await journey({},async site=>{
    const {check,sqlite}=site,{page,capture,open}=await site.visitor('lea@exemple.fr',{size,name:'devis'});
    const dialog=page.getByRole('dialog'),main=page.getByRole('main'),paper=dialog.locator('.bill-paper');
    const press=(name,place=dialog)=>place.getByRole('button',{name,exact:true}).click();
    // Le titre de la fenêtre : le devis porte aussi son numéro sur son papier.
    const sheet=name=>dialog.locator('#modal-heading').getByText(name,{exact:true}).waitFor(),fill=(name,text)=>dialog.getByLabel(name,{exact:true}).fill(text);
    const says=async(place=dialog)=>(await place.innerText()).replace(/\s+/g,' ');
    const wide=()=>page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog')].every(box=>box.scrollWidth<=box.clientWidth));
    // Deux messages collés se lisent comme un seul.
    const apart=()=>dialog.locator('.info,.warning,.errorblock').evaluateAll(boxes=>boxes.every(box=>{
      const next=box.nextElementSibling;
      return !next?.matches('.info,.warning,.errorblock,.btn')||next.getBoundingClientRect().top-box.getBoundingClientRect().bottom>=8;
    }));
    const stored=kind=>sqlite.prepare("SELECT payload FROM records WHERE json_extract(payload,'$.kind')=? ORDER BY json_extract(payload,'$.seq')").all(kind).map(row=>JSON.parse(row.payload));
    // La case d'attente devient la ligne suivante dès sa première lettre.
    const line=async(n,name,qty,unit,price)=>{
      await dialog.getByLabel(n>1?'Ajouter une ligne':'Désignation 1',{exact:true}).fill(name);
      const row=dialog.getByRole('group',{name:'Ligne '+n,exact:true});
      check(await row.getByLabel('Désignation '+n,{exact:true}).inputValue()===name,'la ligne '+n+' porte son nom');
      await row.getByLabel('Quantité').fill(qty);await row.getByLabel('Unité').selectOption(unit);await row.getByLabel('Prix TTC (€)').fill(price);
    };
    const sign=async()=>{
      const pad=dialog.getByLabel('Zone de signature');await pad.scrollIntoViewIfNeeded();
      const box=await pad.boundingBox();
      await page.mouse.move(box.x+30,box.y+50);await page.mouse.down();
      for(let i=1;i<30;i++)await page.mouse.move(box.x+30+i*7,box.y+50+Math.sin(i/2)*20);
      await page.mouse.up();
    };

    await startCompany(site,page);

    // Le premier devis demande l'identité légale, puis reprend.
    await open('Devis');
    await press('Devis',main);
    await sheet('Tes informations légales');
    await identity(dialog,{vat:'FR00123456782'});
    await fill('Téléphone','03 00 00 00 00');await fill('E-mail de contact','contact@exemple.fr');
    await dialog.getByLabel('Assurance professionnelle').fill('Assureur fictif, 1 rue du Test, 75000 Paris. France entière.');
    await press('Enregistrer');
    await sheet('Nouveau devis');

    // Un nouveau client s'écrit dans le devis, sans quitter l'écran.
    await fill('Objet du devis','Salle de bain');
    await fill('Client','Camille Durand');await fill('Adresse','3 rue des Lilas');await fill('Code postal et ville','68100 Mulhouse');await fill('E-mail','camille@exemple.fr');
    check(await dialog.getByLabel('Objet du devis').inputValue()==='Salle de bain','le devis en cours est gardé pendant la création du client');
    await line(1,'Pose de carrelage','12,5','m²','45');
    await line(2,'Receveur de douche','1','','320');
    await rateLines(dialog,{'Pose de carrelage':'1000','Receveur de douche':'2000'});
    check((await dialog.locator('.billtotal').innerText()).replace(/\s+/g,' ').includes('882,50 € TTC'),'le total suit la saisie : 562,50 € + 320 € = 882,50 €');
    check(await dialog.getByLabel('Droit de rétractation').inputValue()==='services','particulier chez lui : le formulaire de rétractation est joint');
    await dialog.getByLabel('Droit de rétractation').selectOption('goods');
    await dialog.getByLabel('Logement achevé').check();
    await fill('Délai ou date de réalisation','3 jours, à partir du 1er février');
    await dialog.locator('summary',{hasText:'Lieu, dates, acompte, note'}).click();
    await fill('Acompte demandé (%)','30');
    check(/Soit 264,75 €/.test(await says()),'30 % d’acompte : 264,75 €');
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
    await paper.getByText(/^Empreinte\s: [0-9a-f]{64}$/).waitFor();
    const [signed]=stored('quote');
    check(signed.accepted&&signed.signature.startsWith('M')&&signed.proof?.hash.length===64&&!!signed.proof.device,'la signature, l’heure, l’appareil et l’empreinte sont en base');
    check(await dialog.getByRole('button',{name:'Modifier',exact:true}).count()===0,'le devis signé ne se modifie plus');
    await capture('accepte');

    // L'acompte : la loi fait attendre sept jours, sauf urgence. L'écran le dit, sans bloquer.
    check(/Acompte demandé : 264,75 €/.test(await says())&&await apart(),'le devis accepté rappelle l’acompte demandé, dans un message à part');
    await press('Encaisser l’acompte');
    await sheet('Encaisser un acompte');
    check(/N’encaisse rien avant le \d/.test(await says())&&await dialog.getByLabel('Montant reçu (€)').inputValue()==='264,75','l’écran donne la date à attendre et propose le bon montant');
    check(await dialog.getByLabel('Client à facturer').inputValue()==='Camille Durand'&&await dialog.getByLabel('Adresse de facturation').inputValue()==='3 rue des Lilas\n68100 Mulhouse','le client et son adresse viennent du devis signé');
    check(await wide()&&await apart(),'le formulaire de l’acompte tient en largeur, chaque message à sa place');
    await capture('acompte',{fullPage:true});
    await press('Enregistrer l’acompte');
    check(await dialog.locator('select:invalid').count()===1&&!stored('payment').length,'sans mode de règlement, rien n’est enregistré');
    await dialog.getByLabel('Mode de règlement').selectOption('Chèque');
    await dialog.getByRole('button',{name:'Enregistrer l’acompte',exact:true}).dblclick();
    await sheet('Facture émise');
    check(stored('payment').length===1&&stored('invoice').length===1,'un double clic : une seule ligne au journal, une seule facture');
    check(/Facture d’acompte F-000001/.test(await says(paper))&&/Total TTC 264,75 €/.test(await says(paper)),'la facture d’acompte F-000001 vaut 264,75 €');
    check(await dialog.getByRole('button',{name:/relance|règlement|avoir/i}).count()===0,'elle est déjà réglée : ni relance, ni règlement');
    check(await wide(),'la facture d’acompte tient en largeur');
    await capture('acompte-facture',{fullPage:true});

    // Le chèque revient impayé : la ligne et la facture s'annulent ensemble.
    await press('Corriger l’acompte');
    await sheet('Corriger R-000001');
    check(/l’avoir F-000002 annule la facture F-000001/.test(await says()),'l’écran annonce l’avoir qui part avec la correction');
    await press('J’ai rendu l’acompte');
    await capture('acompte-rendre');
    await press('Erreur de saisie');
    await dialog.locator('[name=reason]').fill('Chèque refusé par la banque');
    await press('Annuler R-000001');
    await sheet('Avoir');
    check(stored('payment').map(p=>p.amount).join(' ')==='26475 -26475'&&stored('credit')[0].original==='F-000001','la ligne inverse et l’avoir sont écrits ensemble');
    await press('Voir le devis');
    await sheet('Devis D-000001');
    check(/Acompte demandé : 264,75 €/.test(await says()),'l’acompte est de nouveau demandé');
    await press('Encaisser l’acompte');
    await sheet('Encaisser un acompte');
    await dialog.getByLabel('Mode de règlement').selectOption('Virement');
    await press('Enregistrer l’acompte');
    await sheet('Facture émise');
    const advance=dialog.getByRole('link',{name:'Télécharger le PDF'});await advance.waitFor();
    const [receipt]=await Promise.all([page.waitForEvent('download'),advance.click()]);
    check(receipt.suggestedFilename()==='Facture-acompte-F-000003.pdf','le PDF « Facture-acompte-F-000003.pdf » se télécharge');
    await press('Voir le devis');
    await sheet('Devis D-000001');
    check(/Acompte reçu : 264,75 €/.test(await says())&&await dialog.getByRole('button',{name:'Encaisser l’acompte'}).count()===0,'le devis dit que l’acompte est reçu');
    await capture('acompte-recu');

    // Du devis au travail, puis à la facture : rien n'est ressaisi.
    await press('Planifier l’intervention');
    await dialog.getByText(/^Devis D-000001 accepté/).waitFor();
    await dialog.getByRole('button',{name:/^Enregistrer/}).click();
    await sheet('Intervention');
    check(await dialog.getByRole('button',{name:'Devis D-000001'}).count()===1,'l’intervention rappelle son devis');
    await capture('intervention');
    // Connexion lente : le compte rendu attend que le début soit enregistré, sinon le serveur le refuserait avec la signature.
    await page.route('**/api/records',async route=>{if(route.request().method()!=='POST')return route.continue();const answer=await route.fetch();await page.waitForTimeout(800);await route.fulfill({response:answer})});
    await press('Démarrer');
    check(await dialog.getByRole('button',{name:'Terminer et faire signer'}).isDisabled(),'le compte rendu ne s’ouvre pas pendant l’enregistrement');
    await press('Terminer et faire signer');await page.unroute('**/api/records');
    await sheet('Compte rendu');
    await dialog.locator('[name=work]').fill('Carrelage posé, étanchéité testée.');
    await dialog.getByRole('button',{name:/^Terminer/}).click();
    await sheet('Intervention');
    await press('Préparer la facture');
    await sheet('Brouillon de facture');
    const lines=await dialog.locator('.line-row').allInnerTexts();
    check(lines.map(text=>text.replace(/\s+/g,' ')).join(' / ')==='Pose de carrelage 12,5 m² × 45,00 € · TVA 10 % 562,50 € / Receveur de douche 1 unité × 320,00 € · TVA 20 % 320 €','les lignes du devis passent seules dans la facture');
    check(/Acomptes déduits : 264,75 €/.test(await says())&&await dialog.getByLabel('Nature de l’opération').inputValue()==='Prestations de services et livraisons de biens','le brouillon annonce l’acompte déduit et garde la nature de l’opération');
    await capture('brouillon');
    await press('Enregistrer et vérifier');
    await sheet('Vérifier le brouillon');
    check(/Acompte F-000003 du .* -264,75 €/.test(await says(paper))&&/Reste à payer 617,75 €/.test(await says(paper)),'la facture finale cite la facture d’acompte et ne demande que 617,75 €');
    await dialog.getByRole('checkbox').check();
    await dialog.getByRole('button',{name:/^Émettre/}).click();
    await sheet('Facture émise');
    const bill=stored('invoice').at(-1);
    check(bill.number==='F-000004'&&bill.draft.lines.reduce((sum,l)=>sum+Math.round(l.qty*l.unit),0)===88250,'la facture F-000004 vaut 882,50 €, comme le devis');
    check(await wide(),'la facture finale tient en largeur');
    await capture('facture',{fullPage:true});
    // L'acompte n'est pas l'argent de cette facture : il n'empêche pas de l'annuler.
    await press('Annuler par avoir intégral');
    check(await dialog.getByLabel('Motif de l’avoir').isVisible()&&!/Un règlement est enregistré/.test(await says()),'l’acompte seul ne bloque pas l’avoir de la facture finale');
    await press('Annuler par avoir intégral');

    // Le solde.
    await press('Enregistrer le règlement');
    await sheet('Enregistrer un règlement');
    check(await dialog.getByLabel('Montant reçu (€)').inputValue()==='617,75','le règlement proposé est le reste à payer');
    await dialog.getByLabel('Mode de règlement').selectOption('Virement');
    await press('Enregistrer le règlement');
    await sheet('Intervention');
    check(/Réglée le/.test(await says())&&/Acompte R-000003/.test(await says()),'l’intervention est réglée, son acompte est à côté du solde');
    await capture('reglee',{fullPage:true});
    // Depuis cette fiche, on ne rend que l'argent de cette fiche.
    await dialog.getByRole('button',{name:/R-000004/}).click();
    await sheet('Règlement R-000004');
    await press('Corriger');
    await sheet('Corriger R-000004');
    await press('J’ai rendu de l’argent');
    await dialog.getByLabel('Montant rendu (€)').fill('700');
    await dialog.getByLabel('Mode de règlement').selectOption('Virement');
    await dialog.locator('[name=reason]').fill('Geste commercial');
    await press('Enregistrer le remboursement');
    check(/entre 0,01 € et 617,75 €/.test((await dialog.getByRole('alert').innerText()).replace(/\s/g,' '))&&stored('payment').length===4,'l’acompte ne se rend pas depuis l’intervention');
    await press('Fermer');
    await press('Abandonner');

    // Le registre et le journal disent la même chose.
    await open('Facturation');
    const ledger=await says(main.locator('#ledger'));
    check(['F-000004 · Camille Durand','F-000003 · Camille Durand','F-000002 · Camille Durand','F-000001 · Camille Durand'].every(text=>ledger.includes(text))&&/617,75 € Réglée.*264,75 € Réglée.*-264,75 € Avoir.*264,75 € Annulée/.test(ledger),'le registre : le solde, l’acompte, l’avoir et la facture annulée');
    check(await wide(),'le registre tient en largeur');
    await capture('registre',{fullPage:true});
    await open('Finances');
    check(/Encaissé 882,50 €/.test(await says(main)),'les Finances comptent 882,50 € encaissés, une seule fois');

    // La page Devis range le devis accepté, et l'accueil ne le réclame plus.
    await open('Devis');
    await press('Acceptés · 1',main);
    check(await main.getByRole('button',{name:/D-000001.*Salle de bain/}).count()===1,'le devis est rangé dans « Acceptés »');
    check(await wide(),'la page Devis tient en largeur');
    await capture('page-devis',{fullPage:true});

    // Tout emporter : un seul dossier, avec les documents de ce parcours et l'archive des règlements.
    const pack=async()=>{
      await open('Réglages');
      await press('Préparer mon dossier',main);
      await sheet('Emporter mes fiches');
    };
    await pack();
    check(/pas protégé par un mot de passe/.test(await says())&&await wide()&&await apart(),'la fenêtre prévient que le dossier n’est pas protégé');
    await capture('emporter');
    await press('Préparer le dossier');
    const folder=dialog.getByRole('link',{name:'Télécharger le dossier'});await folder.waitFor();
    check(await wide()&&await dialog.locator('.warning').count()===0,'le dossier est prêt, aucun document ne manque');
    await capture('dossier-pret');
    const [parcel]=await Promise.all([page.waitForEvent('download'),folder.click()]),inside=unzip(readFileSync(await parcel.path()));
    check(/^Burodepoche-fiches-\d{4}-\d\d-\d\d\.zip$/.test(parcel.suggestedFilename()),'le dossier porte la date du jour');
    check(['devis/Devis-D-000001.pdf','factures/Facture-acompte-F-000001.pdf','factures/Avoir-F-000002.pdf','factures/Facture-acompte-F-000003.pdf','factures/Facture-F-000004.pdf','signatures/devis-D-000001.svg','LISEZ-MOI.txt'].every(name=>inside.has(name)),
      'le devis, les factures, l’avoir et la signature sont dans le dossier');
    check(cells(inside.get('factures.csv')).length===5&&cells(inside.get('reglements.csv')).length===5&&JSON.parse(inside.get('tout.json')).quotes[0].id===stored('quote')[0].id,'les tableaux et le fichier complet disent la même chose que la base');
    const kept=stored('payment');
    check(kept.length===5&&kept[4].action==='archive'&&inside.has('reglements-archive.csv'),'l’archive des règlements est dedans, et le journal en garde la trace');
    await press('Fermer',dialog.locator('.file-ready'));
    await pack();
    await press('Préparer le dossier');
    await folder.waitFor();
    check(stored('payment').length===5,'refaire le dossier sans nouveau règlement n’ajoute rien au journal');
  });
}
