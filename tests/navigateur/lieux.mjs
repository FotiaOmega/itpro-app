// Un syndic qui paie pour ses résidences, puis une mairie : le lieu, le bon de commande, la facture et son dépôt sur Chorus Pro.
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {PDFDocument,PDFName} from 'pdf-lib';
import {audit,job,journey,legal,post,put,spill,startCompany,turnOn} from './outils.mjs';

await journey({accounts:['lieux-a@exemple.fr','lieux-b@exemple.fr']},async site=>{
  const {check,sqlite}=site;
  await Promise.all([['ordinateur','a'],['telephone','b']].map(async([size,letter])=>{
    const email='lieux-'+letter+'@exemple.fr',about=letter+' : ',boss=await site.visitor(email,{size,name:'lieux-'+letter,reducedMotion:'reduce'}),{page}=boss,main=page.getByRole('main'),dialog=page.locator('dialog[open]');
    const plain=text=>text.replace(/[\s\u00a0\u202f]+/g,' '),says=async(place=dialog)=>plain(await place.innerText()),press=(name,exact=true)=>dialog.getByRole('button',{name,exact}).first().click(),shut=async()=>{while(await dialog.count()){await page.keyboard.press('Escape');await page.waitForTimeout(150)}};
    const fits=async label=>{const back=page.viewportSize(),wrong=await spill(page);await page.setViewportSize(back);check(!wrong.length,about+label+' tient sur un petit téléphone'+(wrong.length?' : '+wrong.join(' ; '):''));const faults=[];await audit(page,faults,label);check(!faults.length,about+label+' est accessible'+(faults.length?' : '+faults.join(' ; '):''))};
    const kept=kind=>sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind=? AND a.email=?").all(kind,email).map(row=>JSON.parse(row.payload)),refresh=async()=>{await page.reload();await page.getByRole('heading',{name:/^Bonjour/}).waitFor()};
    await startCompany(site,page,{trade:'Plombier'});await turnOn(page,'estates');if((await post(page,'/api/records',{billing:{action:'seller',value:{...legal,siret:'12345678200010'}}})).status!==200)throw Error('Identité légale refusée');await refresh();

    // Le syndic, écrit à la main : il paie, et il refuse une facture sans son numéro.
    await boss.open('Clients');await main.getByRole('button',{name:'Client',exact:true}).first().click();await dialog.getByLabel('Nom ou raison sociale').fill('Cabinet Beaurivage');await dialog.getByLabel('Type de client').selectOption('Professionnel');
    await dialog.getByLabel('Son SIRET').fill('987 654 324 00019');await dialog.getByLabel('Ce qu’il est').selectOption('syndic');await dialog.getByLabel('Pas de facture sans son bon de commande').check();await dialog.getByLabel('Adresse').first().fill('1 place de la Gare');await dialog.getByLabel('Code postal et ville').fill('68300 Saint-Louis');
    await fits('la fiche d’un syndic');await boss.capture('syndic');await dialog.getByRole('button',{name:/Enregistrer/}).click();await dialog.getByRole('heading',{name:/Syndic de copropriété/}).waitFor();
    // La résidence, depuis sa fiche.
    await press('Lieu');await dialog.getByLabel('Résidence ou bâtiment').fill('Résidence Les Tilleuls');await dialog.getByLabel('Bâtiment, étage ou lot').fill('Bât. B, 2e étage, lot 14');await dialog.getByLabel('Adresse').first().fill('4 rue du Port');await dialog.getByLabel('Code postal et ville').fill('68330 Huningue');
    await dialog.getByLabel('Personne sur place').fill('Mme Roth, gardienne');await dialog.getByLabel('Son téléphone').fill('06 00 00 00 08');await fits('la fiche d’une résidence');await dialog.getByRole('button',{name:/Enregistrer/}).click();await dialog.getByRole('button',{name:'Intervention ici'}).waitFor();await boss.capture('residence');await fits('la résidence');
    // Un travail sur place : l'adresse et le client sont déjà là.
    await press('Intervention ici');await dialog.getByLabel('Intitulé').fill('Fuite sur la colonne');const filled=await dialog.getByLabel(/Adresse de l’intervention/).inputValue();check(/Les Tilleuls\nBât. B, 2e étage, lot 14\n4 rue du Port\n68330 Huningue/.test(filled),about+'l’adresse vient de la résidence : '+filled.replace(/\n/g,', '));
    await dialog.getByLabel('Service (€)').fill('180');await fits('le travail d’un syndic');await dialog.getByRole('button',{name:/^Enregistrer/}).click();await dialog.getByRole('button',{name:/Démarrer/}).waitFor();
    const card=await says();check(/Mme Roth/.test(card)&&/Les Tilleuls/.test(card)&&/demande un bon de commande/.test(card),about+'la fiche dit où aller, qui ouvre, et ce qui manque');const route=await dialog.locator('[data-help="contact.route"]').first().getAttribute('href');check(/Port/.test(decodeURIComponent(route))&&!/Gare/.test(decodeURIComponent(route)),about+'l’itinéraire mène à la résidence, pas au syndic');await boss.capture('travail-syndic');await fits('la fiche du travail');await shut();

    // Terminé, mais sans numéro : la page le dit, et la facture attend.
    const [visit]=kept('visit');await put(page,{...visit,state:'fini',work:'Colonne réparée.'});await refresh();await boss.open('Syndics et mairies');await main.getByRole('heading',{name:/Bon de commande à demander/}).waitFor();await boss.capture('page-syndics');await fits('la page des syndics');
    await main.getByRole('button',{name:/Fuite sur la colonne/}).click();await press('Modifier');await dialog.getByLabel('Numéro de son bon de commande').fill('BC-2026-118');await dialog.getByRole('button',{name:/^Enregistrer/}).click();await dialog.getByText('Bon de commande BC-2026-118').waitFor();
    await press('Préparer la facture');await dialog.getByRole('button',{name:'Enregistrer et vérifier'}).waitFor();check((await dialog.getByLabel('Bon de commande').inputValue())==='BC-2026-118'&&/Tilleuls/.test(await dialog.getByLabel(/Adresse des travaux/).inputValue()),about+'le numéro et le lieu sont repris sur la facture');await fits('le brouillon de facture');
    const issue=async()=>{await press('Enregistrer et vérifier');await dialog.getByRole('heading',{name:'Vérifier le brouillon'}).waitFor();await dialog.getByRole('checkbox').check();await dialog.getByRole('button',{name:/^Émettre/}).click();await dialog.getByRole('heading',{name:'Facture émise'}).waitFor()};
    await issue();const bill=await says();check(/BC-2026-118/.test(bill)&&/4 rue du Port/.test(bill)&&/1 place de la Gare/.test(bill),about+'la facture porte les deux adresses et le numéro');await boss.capture('facture-syndic',{fullPage:true});await fits('la facture d’un syndic');
    // La même facture, avec ses données dedans.
    const coming=page.waitForEvent('download');await press('Télécharger au format Factur-X');const file=await coming,data=readFileSync(await file.path()),doc=await PDFDocument.load(data);
    check(/-facturx\.pdf$/.test(file.suggestedFilename())&&!!doc.catalog.get(PDFName.of('AF'))&&data.includes('factur-x.xml'),about+'le PDF porte ses données : '+file.suggestedFilename());await shut();

    // Une mairie : son SIRET, son service, puis le dépôt sur Chorus Pro que l'artisan fait lui-même.
    const town={id:randomUUID(),rev:0,kind:'person',name:'Commune de Rosheim-Exemple',phone:'',email:'',plan:'Professionnel',street:'1 place de la Mairie',city:'68300 Saint-Louis',notes:'',siret:'55555555600011',sector:'public',desk:'VOIRIE'};
    const school=job(town,'Robinet de l’école',{state:'fini',work:'Robinet changé.',price:9000,po:'ENG-4417',site:'École des Lilas\n2 rue des Écoles\n68300 Saint-Louis',time:'14:00'});await put(page,town,school);await refresh();
    await boss.open('Planning');await main.getByRole('button',{name:/Robinet de l’école/}).first().click();await press('Préparer la facture');await issue();await dialog.getByRole('button',{name:'Déposer sur Chorus Pro'}).waitFor();await shut();
    await boss.open('Syndics et mairies');await main.getByRole('heading',{name:/À déposer sur Chorus Pro/}).waitFor();await boss.capture('a-deposer');await fits('la page avec un dépôt à faire');await main.getByRole('button',{name:/Commune de Rosheim/}).first().click();await dialog.getByRole('heading',{name:/^Facture F-/}).waitFor();
    const sheet=await says();check(/55555555600011/.test(sheet)&&/VOIRIE/.test(sheet)&&/ENG-4417/.test(sheet)&&/n’envoie rien à ta place/.test(sheet),about+'les trois numéros sont là, et rien n’est promis');await boss.capture('chorus',{fullPage:true});await fits('la fenêtre Chorus Pro');
    check(await dialog.locator('a[data-help="chorus.site"]').getAttribute('href')==='https://chorus-pro.gouv.fr',about+'le lien mène au site officiel');
    await press('C’est déposé');await dialog.getByLabel('Où elle en est').or(dialog.getByText('Déposée',{exact:true})).first().waitFor();await boss.capture('depose');check(kept('filing').length===1&&kept('filing')[0].state==='depose',about+'le dépôt est noté');await shut();
    await boss.open('Syndics et mairies');check(!await main.getByRole('heading',{name:/À déposer/}).count()&&await main.getByText('Factures déposées').count()===1,about+'la facture déposée quitte la liste');
  }));
});
