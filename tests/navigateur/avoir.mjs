// Une remise après la facture : Léa baisse sa facture avant d'être payée, puis après, puis rend de l'argent avant d'avoir fait l'avoir.
// Elle finit par tout annuler et refaire sa facture. Enfin, Paul baisse une facture qui a deux taux de TVA.
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pdfWords} from '../support/pdf.mjs';
import {identity,journey,sizes,startCompany} from './outils.mjs';

for(const size of process.argv[2]?[process.argv[2]]:Object.keys(sizes)){
  console.log('\nL’avoir partiel, '+size);
  await journey({},async site=>{
    const {check,sqlite}=site;
    const stored=kind=>sqlite.prepare('SELECT payload FROM records WHERE kind=? ORDER BY revision').all(kind).map(row=>JSON.parse(row.payload));
    const credits=()=>stored('credit').map(b=>b.number+' '+b.draft.lines.reduce((n,l)=>n+l.unit*l.qty,0)).join(', ');
    // Une personne devant son écran, avec une cliente et un travail terminé de 120 €.
    async function seat(email,name,vat=''){
      const {page,context,capture,open}=await site.visitor(email,{size,name}),dialog=page.getByRole('dialog'),main=page.getByRole('main');
      const press=(label,place=dialog)=>place.getByRole('button',{name:label,exact:true}).click();
      const sheet=label=>dialog.locator('#modal-heading').getByText(label,{exact:true}).waitFor();
      const says=async(place=dialog)=>(await place.innerText()).replace(/\s+/g,' ');
      const wide=()=>page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog')].every(box=>box.scrollWidth<=box.clientWidth));
      const close=()=>press('Fermer',dialog.locator('.sheet-head'));
      await startCompany(site,page,{contact:name==='avoir-tva'?'Paul Martin':'Léa Martin'});
      const client={id:randomUUID(),rev:0,kind:'person',name:'Camille Durand',phone:'',email:'camille@exemple.fr',plan:'Particulier',street:'3 rue des Lilas',city:'68100 Mulhouse',notes:''};
      const day=await page.evaluate(()=>new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris'}).format(new Date()));
      const job={id:randomUUID(),rev:0,kind:'visit',clientId:client.id,service:'custom',label:'Remplacement du chauffe-eau',date:day,time:'09:00',minutes:60,state:'fini',place:'onsite',price:10000,travel:2000,parts:0,work:'',signature:'',signer:''};
      // Les fiches passent par le vrai serveur, sans leur formulaire : il est essayé ailleurs.
      const saved=await page.evaluate(async rows=>{
        const {space}=await (await fetch('/api/records')).json(),out=[];
        for(const row of rows)out.push((await fetch('/api/records',{method:'POST',body:JSON.stringify({row,remove:false}),headers:{'Content-Type':'application/json','X-App-Request':'manager','X-App-Space':space}})).status);
        return out.join(' ');
      },[client,job]);
      if(saved!=='200 200')throw Error('Fiches de départ refusées : '+saved);
      await page.reload();
      await page.getByRole('heading',{name:/^Bonjour/}).waitFor();
      // De la liste « À facturer » à la facture émise. « first » : l'identité légale est encore à remplir.
      async function bill(first,rates){
        await open('Facturation');
        await main.locator('#waiting-bills').getByRole('button',{name:/Camille Durand/}).click();
        if(first){await sheet('Tes informations légales');await identity(dialog,{vat});await press('Enregistrer')}
        await sheet('Brouillon de facture');
        for(const [i,row] of (await dialog.locator('.bill-edit').all()).entries())if(rates)await row.getByLabel('TVA').selectOption(rates[i]);
        await press('Enregistrer et vérifier');
        await sheet('Vérifier le brouillon');
        await dialog.getByRole('checkbox').check();
        await dialog.getByRole('button',{name:/^Émettre/}).click();
        await sheet('Facture émise');
      }
      return {page,context,dialog,main,capture,press,sheet,says,wide,close,bill};
    }

    const {page,context,dialog,main,capture,press,sheet,says,wide,close,bill}=await seat('lea@exemple.fr','avoir');
    const amount=dialog.getByLabel(/^Somme à enlever/),reason=dialog.getByLabel(/^Motif/),tick=dialog.getByRole('checkbox');
    await bill(true);
    await capture('facture',{fullPage:true});

    // Une remise avant le paiement.
    await press('Baisser le montant par un avoir');
    await sheet('Baisser le montant');
    const emit=number=>dialog.getByRole('button',{name:'Émettre l’avoir '+number,exact:true});
    check(/Au plus 120 €/.test(await says())&&await emit('F-000002').isDisabled(),'la fenêtre dit la somme possible, et attend la confirmation');
    await amount.fill('120,01');await reason.fill('Geste commercial');await tick.check();await emit('F-000002').click();
    check(/au plus 120 €/.test((await dialog.getByRole('alert').innerText()).replace(/\s/g,' '))&&!credits(),'enlever plus que la facture est refusé, et l’écran dit pourquoi');
    await capture('trop');
    await amount.fill('20');
    check(await emit('F-000002').isDisabled()&&/La facture passe de 120 € à 100 €/.test(await says()),'une somme changée se confirme de nouveau, et le nouveau montant s’affiche');
    check(await dialog.getByRole('alert').count()===0,'l’erreur corrigée disparaît');
    await tick.check();
    check(await wide(),'la fenêtre tient en largeur');
    await capture('baisser',{fullPage:true});
    await emit('F-000002').dblclick();
    await sheet('Avoir');
    check(credits()==='F-000002 2000','un double clic ne crée qu’un avoir');
    check(/Avoir partiel sur la facture F-000001 .* Geste commercial/.test(await says())&&/Total de la facture F-000001 après cet avoir : 100 €/.test(await says()),'l’avoir dit la facture, le motif et le nouveau total');
    check(await wide(),'l’avoir tient en largeur');
    await capture('avoir',{fullPage:true});
    const [file]=await Promise.all([page.waitForEvent('download'),dialog.getByRole('link',{name:/Télécharger/}).or(dialog.getByRole('button',{name:/Télécharger/})).first().click()]);
    const words=pdfWords(readFileSync(await file.path()));
    check(file.suggestedFilename()==='Avoir-F-000002.pdf'&&/Avoir partiel sur la facture F-000001/.test(words)&&/après cet avoir\s: 100\s€/.test(words),'son PDF dit la même chose');
    await press('Voir la facture F-000001');
    await sheet('Facture émise');
    check(/Total TTC 120 €/.test(await says())&&/Montant ramené de 120 € à 100 € par avoir\. Reste à régler 100 €/.test(await says()),'la facture ne change pas, et l’écran dit ce qui reste à payer');
    await capture('facture-baissee',{fullPage:true});

    // Le client paie le nouveau montant, pas l'ancien.
    await press('Enregistrer le règlement');
    await sheet('Enregistrer un règlement');
    check(await dialog.getByLabel('Montant reçu (€)').inputValue()==='100','le règlement proposé est de 100 €');
    await dialog.getByLabel('Montant reçu (€)').fill('120');await dialog.getByLabel('Mode de règlement').selectOption('Carte');
    await press('Enregistrer le règlement');
    check(/entre 0,01 € et 100 €/.test((await dialog.getByRole('alert').innerText()).replace(/\s/g,' '))&&!stored('payment').length,'l’ancien montant est refusé');
    await dialog.getByLabel('Montant reçu (€)').fill('100');
    await press('Enregistrer le règlement');
    await sheet('Intervention');
    check(/Montant ramené de 120 € à 100 € par avoir\. Réglée le/.test(await says()),'la fiche est réglée avec 100 €');

    // Une remise après le paiement : il faut rendre la différence.
    await press('Facture F-000001');
    await press('Baisser le montant par un avoir');
    await amount.fill('15');await reason.fill('Heure comptée en trop');
    check(/La facture passe de 100 € à 85 €/.test(await says())&&/a déjà payé 100 € : il faudra lui rendre 15 €/.test(await says()),'la fenêtre annonce la somme à rendre avant d’émettre');
    await tick.check();
    await capture('deja-paye',{fullPage:true});
    await emit('F-000003').click();
    await sheet('Avoir');
    check(/Ton client a payé 15 € de trop/.test(await says()),'l’avoir rappelle la somme à rendre');
    await capture('a-rendre',{fullPage:true});
    await press('Noter l’argent rendu');
    await sheet('Noter l’argent rendu');
    check(await dialog.getByLabel('Montant rendu (€)').inputValue()==='15'&&await dialog.getByLabel('Motif').inputValue()==='Avoir F-000003','la somme et le motif sont déjà remplis');
    await capture('noter',{fullPage:true});
    await dialog.getByLabel('Mode de règlement').selectOption('Virement');
    await press('Enregistrer le remboursement');
    await sheet('Intervention');
    check(/15 € rendus au client/.test(await says())&&!/de trop|Il manque un avoir/.test(await says()),'une fois rendue, la somme n’est plus demandée');

    // L'argent d'abord, l'avoir ensuite.
    await dialog.getByRole('button',{name:/R-000001/}).click();
    await press('Corriger');
    await press('J’ai rendu de l’argent');
    await dialog.getByLabel('Montant rendu (€)').fill('10');await dialog.getByLabel('Mode de règlement').selectOption('Espèces');await dialog.getByLabel('Motif').fill('Porte rayée');
    await press('Enregistrer le remboursement');
    await sheet('Intervention');
    check(/Il manque un avoir de 10 €/.test(await says()),'de l’argent rendu sans avoir se voit sur la fiche');
    await capture('manque',{fullPage:true});
    await press('Faire l’avoir');
    await sheet('Baisser le montant');
    check(await amount.inputValue()==='10'&&/La facture passe de 85 € à 75 €/.test(await says())&&!/déjà payé/.test(await says()),'la somme rendue est déjà remplie, et rien de plus n’est à rendre');
    await reason.fill('Porte rayée');await tick.check();await emit('F-000004').click();
    await sheet('Avoir');
    await press('Voir l’intervention');
    check(/Montant ramené de 120 € à 75 € par avoir/.test(await says())&&!/Il manque un avoir|de trop/.test(await says()),'la fiche et ses trois avoirs sont d’accord');
    await capture('fiche',{fullPage:true});
    await close();

    // Un deuxième onglet, resté sur l'ancien état, n'ajoute rien.
    const other=await context.newPage();
    await other.goto(site.base+'/');
    await other.getByRole('heading',{name:/^Bonjour/}).waitFor();
    async function prepare(tab,value){
      const sheet=tab.getByRole('dialog');
      if(size==='ordinateur')await tab.locator('.side').getByRole('button',{name:'Facturation',exact:true}).click();
      else{await tab.getByRole('button',{name:'Plus d’options'}).click();await sheet.getByRole('button',{name:'Facturation',exact:true}).click()}
      await tab.locator('#ledger').getByRole('button',{name:/^F-000001/}).click();
      await sheet.getByRole('button',{name:'Baisser le montant par un avoir',exact:true}).click();
      await sheet.getByLabel(/^Somme à enlever/).fill(value);await sheet.getByLabel(/^Motif/).fill('Essai');await sheet.getByRole('checkbox').check();
      return sheet.getByRole('button',{name:/^Émettre l’avoir/});
    }
    const late=await prepare(other,'5'),early=await prepare(page,'5');
    await early.click();
    await sheet('Avoir');
    await late.click();
    await other.getByRole('dialog').getByRole('alert').first().waitFor();
    check(credits()==='F-000002 2000, F-000003 1500, F-000004 1000, F-000005 500','un onglet en retard ne crée pas un deuxième avoir');
    await other.close();
    await close();

    // Le registre garde chaque document, et les recettes ne comptent que l'argent gardé.
    const ledger=await says(main.locator('#ledger'));
    check(/F-000005 · Camille Durand [^€]* -5 € Avoir/.test(ledger)&&/F-000001 · Camille Durand [^€]* 120 € Réglée/.test(ledger),'le registre montre la facture et ses avoirs');
    await capture('registre',{fullPage:true});

    // Tout est rendu : la facture s'annule, puis se refait et se réclame de nouveau.
    await main.locator('#ledger').getByRole('button',{name:/^F-000001/}).click();
    await press('Noter l’argent rendu');
    await dialog.getByLabel('Montant rendu (€)').fill('75');await dialog.getByLabel('Mode de règlement').selectOption('Virement');
    await press('Enregistrer le remboursement');
    await sheet('Intervention');
    check(/Tu as tout rendu\. Il reste à annuler la facture F-000001 par un avoir intégral/.test(await says()),'quand tout est rendu, la fiche dit d’annuler la facture');
    await press('Facture F-000001');
    await press('Annuler par avoir intégral');
    await dialog.getByLabel('Motif de l’avoir').fill('Client mécontent');await tick.check();
    await press('Confirmer l’avoir');
    await sheet('Avoir');
    check(/Avoir intégral sur la facture F-000001/.test(await says())&&/Avoir F-000005 du \S+ 5 € Total de l’avoir TTC -70 €/.test(await says()),'le dernier avoir n’annule que les 70 € restants');
    await capture('annulation',{fullPage:true});
    await close();
    await bill(false);
    check(/F-000007/.test(await says())&&!/ramené|rendus au client|Réglée/.test(await says()),'la facture refaite repart du prix entier');
    await close();
    check(/À encaisser 120 € 1 facture/.test(await says(main)),'et ses 120 € sont de nouveau à encaisser');

    // Deux taux de TVA : une somme par taux.
    const paul=await seat('paul@exemple.fr','avoir-tva','FR00123456782');
    await paul.bill(true,['1000','2000']);
    await paul.press('Baisser le montant par un avoir');
    await paul.dialog.getByLabel(/taux de 20\s%/).fill('6');
    check(/La facture passe de 120 € à 114 €/.test(await paul.says()),'une seule des deux sommes suffit');
    await paul.dialog.getByLabel(/taux de 10\s%/).fill('30');await paul.dialog.getByLabel(/^Motif/).fill('Remise');await paul.dialog.getByRole('checkbox').check();
    check(/La facture passe de 120 € à 84 €/.test(await paul.says())&&await paul.wide(),'les deux sommes s’ajoutent, et la fenêtre tient en largeur');
    await paul.capture('deux-taux',{fullPage:true});
    await paul.press('Émettre l’avoir F-000002');
    await paul.sheet('Avoir');
    check(/TVA 10 % sur -27,27 € -2,73 €/.test(await paul.says())&&/TVA 20 % sur -5 € -1 €/.test(await paul.says())&&/après cet avoir : 75,31 € HT, 8,69 € de TVA, 84 € TTC/.test(await paul.says()),'la TVA est rendue taux par taux, au centime');
    await paul.capture('avoir',{fullPage:true});
  });
}
