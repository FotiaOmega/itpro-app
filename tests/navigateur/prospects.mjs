// Le suivi commercial : une demande arrive, avance, se relance, se chiffre et se gagne. Puis un ancien client à recontacter et deux fiches en double.
import {customer,dayOf,job,journey,legal,post,put,spill,startCompany} from './outils.mjs';

await journey({accounts:['telephone@exemple.fr','ordinateur@exemple.fr']},async site=>{
  const {check,sqlite}=site;
  await Promise.all(['telephone','ordinateur'].map(async size=>{
    const email=size+'@exemple.fr',about=size+' : ',{page,open,capture}=await site.visitor(email,{size,name:'prospects'}),main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)');
    const says=async(place=dialog)=>(await place.innerText()).replace(/\s+/g,' '),press=name=>dialog.getByRole('button',{name,exact:true}).click(),box=name=>dialog.getByLabel(name,{exact:true}),fits=async label=>{const wrong=size==='telephone'?await spill(page):[];check(!wrong.length,about+label+' tient sur un petit téléphone'+(wrong.length?' : '+wrong.join(', '):''));if(size==='telephone')await page.setViewportSize({width:390,height:844})};
    const kept=kind=>sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind=? AND a.email=?").all(kind,email).map(row=>JSON.parse(row.payload));
    await startCompany(site,page,{trade:'Plombier'});
    // Le module s'allume dans les réglages, comme le ferait l'artisan.
    await open('Réglages');await main.getByRole('button',{name:'Métier et modules'}).click();await dialog.getByRole('checkbox',{name:/^Prospects/}).check();await press('Enregistrer');await dialog.waitFor({state:'hidden'});
    await open('Prospects');await main.getByText('Aucune affaire à cette étape').waitFor();await fits('la page vide');
    // Une demande au téléphone : le client s'écrit sur place, sans passer par une autre fiche.
    await main.getByRole('button',{name:'Affaire',exact:true}).click();await dialog.getByPlaceholder('Nom, ou début du nom').fill('Mme Schmitt');await box('Téléphone').fill('06 00 00 00 09');
    await box('Ce qu’il demande').fill('Refaire la salle de bains');await box('Montant espéré (€)').fill('4 500');await box('À relancer le').fill(dayOf(0));await fits('le formulaire');await press('Enregistrer');
    await dialog.getByRole('heading',{name:'Refaire la salle de bains'}).waitFor();
    check(/Mme Schmitt/.test(await says())&&/4 500/.test(await says()),about+'l’affaire s’ouvre avec son client et son montant');await fits('l’affaire');await capture('affaire');
    await dialog.getByRole('button',{name:/^Passer à/}).click();await dialog.getByText('Étape : Rendez-vous pris').waitFor();
    // Ce qui s'est dit reste sur la fiche.
    await press('Échange');await box('Ce qui s’est dit').fill('Elle veut une douche à l’italienne');await press('Enregistrer');await dialog.getByRole('heading',{name:'Appel'}).waitFor();await dialog.getByRole('button',{name:'Fermer'}).click();
    await open('Accueil');const follow=main.getByRole('button',{name:/Recontacter Mme Schmitt/});await follow.waitFor();check(true,about+'l’accueil rappelle la relance du jour');
    // Le devis reprend le client et la demande : rien à retaper.
    if((await post(page,'/api/records',{billing:{action:'seller',value:legal}})).status!==200)throw Error('Identité refusée');
    await page.reload();await follow.click();check(/douche à l’italienne/.test(await says()),about+'l’échange est sur l’affaire');
    await press('Préparer le devis');await dialog.getByText('Mme Schmitt').first().waitFor();
    check(await dialog.locator('input').evaluateAll(list=>list.some(i=>i.value==='Refaire la salle de bains')),about+'le devis reprend la demande');
    await dialog.getByRole('button',{name:'Fermer'}).click();if(await dialog.getByRole('button',{name:'Abandonner'}).count())await press('Abandonner');
    await follow.click();await press('Gagnée');await dialog.getByText(/^Gagnée le/).waitFor();
    const [won]=kept('deal');check(won.closed===dayOf(0)&&!won.lost&&!won.next,about+'l’affaire est classée gagnée, sans relance');
    await dialog.getByRole('button',{name:'Fermer'}).click();
    // D'anciens clients : un seul est à recontacter, et le message vouvoie.
    const old=customer({name:'M. Ancien',phone:'06 00 00 00 03'}),twin=customer({name:'Monsieur Ancien',phone:'+33 6 00 00 00 03',email:''}),recent=customer({name:'Mme Récente',phone:'06 00 00 00 04',email:'r@exemple.fr'});
    await put(page,old,twin,recent,job(old,'Pose d’un robinet',{date:dayOf(-500),state:'fini',work:'Fait'}),job(recent,'Fuite',{date:dayOf(-20),state:'fini',work:'Fait'}));await page.reload();
    await open('Prospects');await main.getByRole('button',{name:'Clients à recontacter'}).click();await dialog.getByRole('button',{name:/M\. Ancien/}).waitFor();
    check(!/Mme Récente/.test(await says()),about+'un client récent n’y est pas');await dialog.getByRole('button',{name:/M\. Ancien/}).click();
    const text=await dialog.locator('textarea').inputValue(),link=await dialog.getByRole('link',{name:'Ouvrir un SMS'}).getAttribute('href');
    check(/Pose d’un robinet/.test(text)&&/STOP/.test(text)&&link.startsWith('sms:0600000003?')&&decodeURIComponent(link).includes('STOP'),about+'le SMS est prêt, avec le bon numéro et de quoi dire non');await fits('le message');
    await press('C’est envoyé, le noter');await page.waitForFunction(()=>![...document.querySelectorAll('dialog[open] button')].some(b=>b.innerText.includes('le noter')));
    check(kept('exchange').some(x=>x.clientId===old.id&&x.way==='sms'),about+'l’envoi est noté dans l’historique');
    await press('Ne plus le recontacter');await dialog.getByText('Personne à recontacter').waitFor();await dialog.locator('.sheet-head').getByRole('button',{name:'Fermer'}).click();
    await main.getByRole('button',{name:'Fiches en double'}).click();await dialog.getByRole('button',{name:/Monsieur Ancien/}).waitFor();
    check(/2 dossiers/.test(await says())&&/Vide/.test(await says()),about+'le doublon vide se voit');await fits('les doublons');await dialog.locator('.sheet-head').getByRole('button',{name:'Fermer'}).click();
    // Ses propres étapes, puis une perte avec son motif.
    await main.getByRole('button',{name:'Mes étapes'}).click();await box('Étape 1').fill('Premier appel');await press('Ajouter une étape');await box('Étape 5').fill('Banque');await press('Enregistrer');await dialog.waitFor({state:'hidden'});
    await main.getByRole('button',{name:/^Premier appel/}).waitFor();await main.getByRole('button',{name:'Affaire',exact:true}).click();await dialog.getByPlaceholder('Nom, ou début du nom').fill('Mme Réc');await dialog.getByRole('button',{name:/Mme Récente/}).click();await box('Ce qu’il demande').fill('Chauffe-eau');await press('Enregistrer');
    await press('Perdue');await press('Trop cher');await dialog.getByText(/^Perdue le/).waitFor();await dialog.getByRole('button',{name:'Fermer'}).click();
    check(/50 %/.test(await says(main)),about+'une affaire gagnée sur deux classées');await capture('resultats');await fits('la page remplie');
    // Plusieurs critères à la fois.
    await open('Clients');await main.getByText('Plus de critères').click();await main.getByLabel('Dernier travail').selectOption('3');await main.getByText('Tes clients 1').waitFor();check(/Mme Récente/.test(await says(main))&&!/M\. Ancien/.test(await says(main)),about+'la recherche garde le client vu depuis moins de trois mois');await fits('la recherche');
  }));
});
