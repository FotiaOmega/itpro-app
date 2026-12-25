// L'argent d'un travail : Léa encaisse en deux fois, corrige une erreur, rend 20 €, puis télécharge et vérifie son archive.
// Elle facture, et fait l'avoir des 20 € rendus. Sa sauvegarde est ensuite reprise dans une entreprise recréée. Enfin, une ligne changée à la main dans la base se voit.
import {createHash,randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {identity,journey,sizes,startCompany} from './outils.mjs';

const sha=text=>createHash('sha256').update(text).digest('hex'),phrase='quatre mots pour ce contrôle';
for(const size of process.argv[2]?[process.argv[2]]:Object.keys(sizes)){
  console.log('\nLes règlements, '+size);
  await journey({},async site=>{
    const {check,sqlite}=site;
    // Les gestes d'une personne devant son écran.
    async function seat(email,name){
      const {page,capture,open}=await site.visitor(email,{size,name}),dialog=page.getByRole('dialog'),main=page.getByRole('main');
      const press=(label,place=dialog)=>place.getByRole('button',{name:label,exact:true}).click();
      const close=()=>press('Fermer',dialog.locator('.sheet-head'));
      const sheet=label=>dialog.locator('#modal-heading').getByText(label,{exact:true}).waitFor();
      const fill=(label,text)=>dialog.getByLabel(label,{exact:true}).fill(text),pick=(label,value)=>dialog.getByLabel(label).selectOption(value);
      const says=async(place=dialog)=>(await place.innerText()).replace(/\s+/g,' ');
      const wide=()=>page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog')].every(box=>box.scrollWidth<=box.clientWidth));
      // Une fiche écrite par le vrai serveur, sans passer par son formulaire.
      const write=row=>page.evaluate(async row=>{
        const {space}=await (await fetch('/api/records')).json();
        const answer=await fetch('/api/records',{method:'POST',body:JSON.stringify({row,remove:false}),headers:{'Content-Type':'application/json','X-App-Request':'manager','X-App-Space':space}});
        return answer.status;
      },row);
      await startCompany(site,page);
      return {page,dialog,main,capture,open,press,close,sheet,fill,pick,says,wide,write};
    }
    const owners=()=>sqlite.prepare("SELECT DISTINCT owner FROM records WHERE kind='payment'").all().length;
    const lines=()=>sqlite.prepare("SELECT payload FROM records WHERE kind='payment' ORDER BY owner,revision").all().map(row=>JSON.parse(row.payload));
    const amounts=()=>lines().map(p=>p.amount).join(' ');

    const lea=await seat('lea@exemple.fr','reglements'),{page,dialog,main,capture,open,press,close,sheet,fill,pick,says,wide}=lea;
    const client={id:randomUUID(),rev:0,kind:'person',name:'Camille Durand',phone:'',email:'camille@exemple.fr',plan:'Particulier',street:'3 rue des Lilas',city:'68100 Mulhouse',notes:''};
    const day=await page.evaluate(()=>new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris'}).format(new Date()));
    const job={id:randomUUID(),rev:0,kind:'visit',clientId:client.id,service:'custom',label:'Remplacement du chauffe-eau',date:day,time:'09:00',minutes:60,state:'fini',place:'onsite',price:10000,travel:2000,parts:0,work:'',signature:'',signer:''};
    check(await lea.write(client)===200&&await lea.write(job)===200,'une cliente et un travail terminé de 120 €');
    await page.reload();
    await page.getByRole('heading',{name:'Bonjour Léa'}).waitFor();

    // Premier versement : Burodepoche ne connaît pas encore la TVA de Léa, il la demande.
    await open('Finances');
    check(/À encaisser 120 €/.test(await says(main)),'les Finances attendent 120 €');
    await main.getByRole('button',{name:/Camille Durand/}).click();
    await sheet('Intervention');
    await press('Enregistrer le règlement');
    await sheet('Enregistrer un règlement');
    check(await dialog.getByLabel('Montant reçu (€)').inputValue()==='120','le montant proposé est celui du travail');
    await capture('formulaire');
    await press('Enregistrer le règlement');
    check(await dialog.locator('select:invalid').count()===2&&!lines().length,'sans mode ni taux de TVA choisis, rien n’est enregistré');
    await pick('TVA de ce travail','1000');await pick('Mode de règlement','Espèces');
    await fill('Montant reçu (€)','120,01');
    await press('Enregistrer le règlement');
    check(/entre 0,01 € et 120 €/.test((await dialog.getByRole('alert').innerText()).replace(/\s/g,' '))&&!lines().length,'plus que le montant du travail : refusé, et l’écran dit pourquoi');
    await capture('trop');
    await fill('Montant reçu (€)','50');
    await press('Enregistrer le règlement');
    await sheet('Intervention');
    check(/Reste à régler 70 €/.test(await says())&&/R-000001 · .* · Espèces 50 €/.test(await says()),'la fiche montre les 50 € reçus et les 70 € qui restent');
    check(await dialog.getByRole('button',{name:'Modifier',exact:true}).count()===0,'une fiche réglée en partie ne se modifie plus');
    check(await wide(),'la fiche tient en largeur');
    await capture('en-partie',{fullPage:true});

    // Le solde, avec un double clic : une seule ligne.
    await press('Enregistrer le règlement');
    await sheet('Enregistrer un règlement');
    check(await dialog.getByLabel('Montant reçu (€)').inputValue()==='70'&&await dialog.getByLabel('TVA de ce travail').count()===0,'le reste est proposé, et la TVA n’est pas redemandée');
    await pick('Mode de règlement','Carte');
    await dialog.getByRole('button',{name:'Enregistrer le règlement',exact:true}).dblclick();
    await sheet('Intervention');
    check(amounts()==='5000 7000','un double clic n’enregistre qu’une ligne');
    check(/Réglée le/.test(await says())&&!/Reste à régler/.test(await says()),'le travail est réglé');

    // Le mode était faux : une ligne inverse l'annule, puis la bonne est ajoutée.
    await dialog.getByRole('button',{name:/R-000002/}).click();
    await sheet('Règlement R-000002');
    await capture('ligne');
    await press('Corriger');
    await sheet('Corriger R-000002');
    await capture('corriger');
    await press('Annuler R-000002');
    check(amounts()==='5000 7000','une correction sans motif est refusée');
    await fill('Motif','Payé par chèque');
    await press('Annuler R-000002');
    await sheet('Intervention');
    check(amounts()==='5000 7000 -7000'&&/Reste à régler 70 €/.test(await says()),'la ligne fausse reste, une ligne inverse l’annule');
    await press('Enregistrer le règlement');
    await sheet('Enregistrer un règlement');
    await pick('Mode de règlement','Chèque');
    await press('Enregistrer le règlement');
    await sheet('Intervention');

    // Un geste commercial : 20 € rendus, qui ne sont pas réclamés de nouveau.
    await dialog.getByRole('button',{name:/R-000004/}).click();
    await sheet('Règlement R-000004');
    await press('Corriger');
    await press('J’ai rendu de l’argent');
    await fill('Montant rendu (€)','120,50');await pick('Mode de règlement','Virement');await fill('Motif','Geste commercial');
    await press('Enregistrer le remboursement');
    check(/entre 0,01 € et 120 €/.test((await dialog.getByRole('alert').innerText()).replace(/\s/g,' ')),'rendre plus que reçu est refusé');
    await fill('Montant rendu (€)','20');
    await capture('rendre',{fullPage:true});
    await press('Enregistrer le remboursement');
    await sheet('Intervention');
    check(/Réglée le .* Chèque 20 € rendus au client/.test(await says()),'la fiche reste réglée et dit que 20 € sont rendus');
    await capture('rendu',{fullPage:true});
    await close();
    check(/À encaisser 0 €/.test(await says(main)),'rien n’est réclamé au client');
    await press('Recettes',main);
    check(/Règlements 100 €/.test(await says(main))&&await main.locator('.dueline').count()===3,'les recettes comptent 100 €, sans la ligne annulée');
    await capture('recettes',{fullPage:true});

    // Le journal : tout y est, l'archive se télécharge et se vérifie sans Burodepoche.
    await press('Journal des règlements',main);
    await sheet('Journal des règlements');
    await dialog.getByText('Journal intact, 5 lignes vérifiées.').waitFor();
    check(/Total depuis le début 100 €/.test(await says())&&await dialog.locator('.dueline').count()===5,'le journal montre ses cinq lignes et le total');
    check(await wide(),'le journal tient en largeur');
    await capture('journal',{fullPage:true});
    await press('Mois');
    check(/5 lignes · Cumul 100 €/.test(await says()),'les totaux du mois et le cumul');
    await capture('journal-mois');
    await press('Lignes');
    const [file]=await Promise.all([page.waitForEvent('download'),press('Télécharger l’archive')]),path=await file.path(),csv=readFileSync(path,'utf8');
    await dialog.getByText(/^Archive téléchargée/).waitFor();
    check(/^Burodepoche-reglements-complet-\d{4}-\d\d-\d\d\.csv$/.test(file.suggestedFilename())&&csv.includes('Martin Plomberie'),'l’archive porte le nom de l’entreprise et une date');
    const sealed=[...csv.matchAll(/;"(\{(?:[^"]|"")*\})";"([0-9a-f]{64})"/g)].map(([,text,hash])=>[text.replaceAll('""','"'),hash]);
    check(sealed.length===5&&sealed.every(([text,hash],i)=>sha(text)===hash&&JSON.parse(text).prev===(sealed[i-1]?.[1]??'')),'cinq empreintes recalculées sans Burodepoche, chacune liée à la précédente');
    check(lines().at(-1).action==='archive'&&lines().at(-1).original===5,'le journal garde la trace de l’archive');
    const verify=dialog.getByLabel('Vérifier une archive');
    await verify.setInputFiles(path);
    await dialog.getByText(/^Archive intacte\s: 5 lignes, de R-000001 à R-000005/).waitFor();
    check(true,'Burodepoche reconnaît l’archive intacte');
    writeFileSync(path+'.faux',csv.replace('""amount"":7000','""amount"":6000'));
    await verify.setInputFiles({name:'retouchee.csv',mimeType:'text/csv',buffer:readFileSync(path+'.faux')});
    await dialog.getByText(/^Archive modifiée ou abîmée\s: la ligne R-000002/).waitFor();
    check(true,'un montant changé dans le fichier se voit, avec le numéro de la ligne');
    await capture('archive');
    await close();

    // La facture émise ensuite connaît le règlement, et son avoir attend que l'argent soit rendu.
    await open('Facturation');
    await main.getByRole('button',{name:/Camille Durand/}).click();
    await sheet('Tes informations légales');
    await identity(dialog,{vat:'FR00123456782'});
    await press('Enregistrer');
    await sheet('Brouillon de facture');
    for(const row of await dialog.locator('.bill-edit').all())await row.getByLabel('TVA').selectOption('1000');
    await press('Enregistrer et vérifier');
    await sheet('Vérifier le brouillon');
    await dialog.getByRole('checkbox').check();
    await dialog.getByRole('button',{name:/^Émettre/}).click();
    await sheet('Facture émise');
    check(/Réglée le .* Chèque 20 € rendus au client/.test(await says())&&!/Préparer une relance/.test(await says()),'la facture se sait réglée et ne propose pas de relance');
    await press('Annuler par avoir intégral');
    check(/annule sa saisie ou note l’argent rendu/.test(await says())&&await dialog.getByRole('button',{name:'Confirmer l’avoir'}).count()===0,'l’avoir attend que l’argent soit rendu, et l’écran l’explique');
    await capture('facture-avoir',{fullPage:true});
    await press('Voir l’intervention');
    await sheet('Intervention');
    await dialog.getByRole('button',{name:/R-000001/}).click();
    await press('Corriger');
    await press('J’ai rendu de l’argent');
    check(/La facture F-000001 ne change pas/.test(await says())&&/avoir du même montant/.test(await says()),'rendre une partie rappelle qu’il faut un avoir');
    await close();
    await main.locator('#ledger').getByRole('button',{name:/^F-000001/}).click();
    await press('Faire l’avoir');
    await sheet('Baisser le montant');
    check(await dialog.getByLabel(/^Somme à enlever/).inputValue()==='20','l’avoir des 20 € rendus avant la facture est déjà préparé');
    await dialog.getByLabel(/^Motif/).fill('Geste commercial');await dialog.getByRole('checkbox').check();
    await press('Émettre l’avoir F-000002');
    await sheet('Avoir');
    await close();

    // Sauvegarde chiffrée, puis reprise dans une entreprise recréée après une perte.
    await open('Réglages');
    await press('Sauvegarde chiffrée',main);
    await sheet('Sauvegarde chiffrée');
    await fill('Phrase secrète',phrase);await fill('Confirme la phrase secrète',phrase);
    await press('Chiffrer la sauvegarde');
    const link=dialog.getByRole('link',{name:'Télécharger le fichier'});await link.waitFor();
    const [backup]=await Promise.all([page.waitForEvent('download'),link.click()]),saved=readFileSync(await backup.path());
    check(saved.subarray(0,11).toString()==='BURODEPOCHE'&&!saved.includes('Camille'),'la sauvegarde est chiffrée : aucun nom lisible');
    await close();

    const paul=await seat('paul@exemple.fr','reglements-reprise');
    await paul.open('Réglages');
    await paul.press('Journal des règlements',paul.main);
    check(/Aucun règlement/.test(await paul.says()),'une autre entreprise ne voit rien du journal de Léa');
    await paul.close();
    await paul.press('Vérifier ou restaurer',paul.main);
    await paul.sheet('Vérifier ou restaurer');
    await paul.dialog.getByLabel('Sauvegarde .burodepoche').setInputFiles({name:'Burodepoche.burodepoche',mimeType:'application/octet-stream',buffer:saved});
    await paul.fill('Phrase secrète du fichier',phrase);
    await paul.press('Vérifier le fichier');
    await paul.dialog.getByRole('button',{name:'Restaurer (8)'}).waitFor();
    await paul.dialog.locator('summary',{hasText:'Fiches manquantes'}).click();
    const listed=await paul.says(paul.dialog.locator('.import-preview').last());
    check(/R-000003 · − 70 € Annulation/.test(listed)&&/R-000005 · − 20 € Remboursement/.test(listed)&&/R-000006 Archive/.test(listed),'la sauvegarde nomme chaque ligne comme le journal');
    check(/L’avoir partiel F-000002 ne revient pas avec les fiches/.test(await paul.says()),'elle prévient que l’avoir partiel ne revient pas');
    await paul.capture('contenu',{fullPage:true});
    await paul.press('Restaurer (8)');
    await paul.dialog.getByText('Restauration terminée. Les fiches existantes ont été conservées.').waitFor();
    await paul.close();
    await paul.press('Journal des règlements',paul.main);
    await paul.dialog.getByText('Journal intact, 6 lignes vérifiées.').waitFor();
    check(/Total depuis le début 100 €/.test(await paul.says())&&owners()===2,'le journal revient entier et intact, à côté de celui de Léa');
    await paul.dialog.getByRole('button',{name:/R-000001/}).click();
    check(/Restaurée depuis une sauvegarde le/.test(await paul.says()),'chaque ligne reprise dit qu’elle vient d’une sauvegarde');
    await paul.capture('ligne-reprise');

    // La base refuse de changer ou d'effacer une ligne. Même en retirant ce verrou, la retouche se voit.
    const attempt=sql=>{try{sqlite.exec(sql);return 'fait'}catch(error){return error.message}};
    const change="UPDATE records SET payload=json_set(payload,'$.amount',json('100')) WHERE kind='payment' AND id='payment:2'";
    check([change,"DELETE FROM records WHERE kind='payment'"].every(sql=>/ne se modifie pas/.test(attempt(sql)))&&lines().length===12,'la base refuse de modifier ou d’effacer une ligne');
    check(attempt('DROP TRIGGER kept_update')==='fait'&&attempt(change)==='fait','verrou retiré à la main, montant changé en douce');
    await page.reload();
    await page.getByRole('heading',{name:'Bonjour Léa'}).waitFor();
    await open('Réglages');
    await press('Journal des règlements',main);
    const alarm=dialog.getByRole('alert');await alarm.waitFor();
    check(/à partir de la ligne R-000002/.test(await alarm.innerText()),'le journal signale la première ligne retouchée');
    await capture('journal-retouche');
  });
}
