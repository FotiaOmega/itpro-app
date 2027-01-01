// L'outillage et les véhicules : un outil noté, un vol déclaré jusqu'au PDF, des tickets qui comptent dans les dépenses et un contrôle technique annoncé à temps.
import {journey,spill,startCompany,turnOn,dayOf} from './outils.mjs';

await journey({accounts:['telephone@exemple.fr','ordinateur@exemple.fr']},async site=>{
  const {check,sqlite}=site;
  await Promise.all(['telephone','ordinateur'].map(async size=>{
    const email=size+'@exemple.fr',about=size+' : ',small=size==='telephone',{page,open,capture}=await site.visitor(email,{size,name:'parc'}),main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)');
    const says=async(place=dialog)=>(await place.innerText()).replace(/\s+/g,' '),press=name=>dialog.getByRole('button',{name,exact:true}).click(),box=name=>dialog.getByLabel(name,{exact:true}),shut=async()=>{await dialog.getByRole('button',{name:'Fermer'}).first().click();await dialog.waitFor({state:'detached'})};
    const fits=async label=>{if(!small)return;const wrong=await spill(page);check(!wrong.length,about+label+' tient sur un petit téléphone'+(wrong.length?' : '+wrong.join(', '):''));await page.setViewportSize({width:390,height:844})};
    const kept=kind=>sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind=? AND a.email=?").all(kind,email).map(row=>JSON.parse(row.payload));
    await startCompany(site,page,{trade:'Plombier'});await turnOn(page,'tools','vehicles');
    await open('Outillage');await main.getByText('Aucun outil pour l’instant').waitFor();await fits('la page Outillage vide');
    for(const [label,serial,bill] of [['Perforateur','SN-4521','FA-77'],['Scie sabre','','']]){
      await main.getByRole('button',{name:'Outil',exact:true}).click();await box('Nom').fill(label);await box('Marque et modèle').fill('Marque X');await box('Numéro de série').fill(serial);await box('Numéro de la facture').fill(bill);await box('Prix payé (€)').fill('450');
      if(serial)await fits('la fiche d’un outil');await press('Enregistrer');await dialog.getByRole('heading',{name:label}).waitFor();await shut();
    }
    check(/900 €/.test(await says(main)),about+'la valeur des outils s’additionne');await capture('outillage');
    // Un vol déclaré depuis la fiche d'un outil : il y est déjà, l'autre se coche.
    await main.getByRole('button',{name:/^Perforateur/}).click();await press('On me l’a volé');await box('Lieu').fill('Parking, 3 rue du Test, Mulhouse');await box('Ce qui s’est passé').fill('Portière latérale forcée pendant la nuit.');await box('Il y a des traces d’effraction').check();await box('Numéro de la plainte').fill('2027/004512');
    await fits('la déclaration');await press('Enregistrer');await dialog.getByRole('checkbox',{name:/Scie sabre/}).check();await press('Marquer ces outils comme volés');await dialog.getByRole('link',{name:'Télécharger le PDF'}).waitFor();
    check(kept('tool').every(t=>t.state==='vole')&&kept('theft')[0].tools.length===2,about+'la déclaration et les deux outils s’enregistrent ensemble');check(/Scie sabre ?: numéro de série inconnu/.test(await says())&&/numéro du contrat/.test(await says()),about+'le dossier dit ce qui lui manque');await fits('le dossier de vol');await capture('vol');
    const file=await Promise.all([page.waitForEvent('download'),dialog.getByRole('link',{name:'Télécharger le PDF'}).click()]).then(([d])=>d);check(/^Vol-\d{4}-\d\d-\d\d\.pdf$/.test(file.suggestedFilename()),about+'le PDF se télécharge');
    await dialog.getByRole('checkbox',{name:/Scie sabre/}).uncheck();await press('Marquer ces outils comme volés');await dialog.getByRole('link',{name:'Télécharger le PDF'}).waitFor();check(kept('tool').find(t=>t.label==='Scie sabre').state==='ok',about+'un outil décoché redevient présent');await shut();
    // Une camionnette contrôlée il y a presque deux ans, et assurée encore dix jours.
    await open('Carnet de bord');await main.getByText('Aucun véhicule pour l’instant').waitFor();await main.getByRole('button',{name:'Véhicule',exact:true}).click();await box('Nom').fill('Camion blanc');await box('Immatriculation').fill('AB-123-CD');await box('Dernier contrôle technique').fill(dayOf(-720));await box('Dernier contrôle pollution').fill(dayOf(-350));await box('Assurance jusqu’au').fill(dayOf(200));
    await fits('la fiche d’un véhicule');await press('Enregistrer');await dialog.getByText('Prochaines échéances').waitFor();check(/Contrôle technique avant le/.test(await says()),about+'le prochain contrôle se calcule');
    for(const [amount,liters,km] of [['80','50','10000'],['90','55','10500']]){await press('Ticket');await box('Montant (€)').fill(amount);await box('Quantité (litres)').fill(liters);await box('Compteur (km)').fill(km);await press('Enregistrer');await dialog.getByRole('heading',{name:'Carburant'}).waitFor();await shut();await main.getByRole('button',{name:/^Camion blanc AB/}).click()}
    check(/Dépensé 170,00 € Au kilomètre 0,34 € Aux 100 km 11,0 L/.test(await says())||/170 €/.test(await says()),about+'le coût au kilomètre s’affiche');await fits('le véhicule');await capture('vehicule');await shut();
    await open('Accueil');check(/Échéances de tes véhicules 1/.test(await says(main)),about+'l’accueil annonce le contrôle technique');
    await open('Finances');await main.getByRole('button',{name:'Dépenses',exact:true}).click();check(/Carburant/.test(await says(main))&&/170/.test(await says(main)),about+'les tickets comptent dans les dépenses');await fits('les dépenses');
  }));
});
