// La rentabilité : un chrono lancé avec le travail, un temps écrit à la main, un achat relié, puis ce que le travail laisse et le vrai salaire net du mois.
import {customer,dayOf,job,journey,put,spill,startCompany,turnOn} from './outils.mjs';

await journey({accounts:['telephone@exemple.fr','ordinateur@exemple.fr']},async site=>{
  const {check,sqlite}=site;
  await Promise.all(['telephone','ordinateur'].map(async size=>{
    const email=size+'@exemple.fr',about=size+' : ',small=size==='telephone',{page,open,capture}=await site.visitor(email,{size,name:'gain'}),main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)');
    const says=async(place=dialog)=>(await place.innerText()).replace(/\s+/g,' '),press=name=>dialog.getByRole('button',{name,exact:true}).click(),box=name=>dialog.getByLabel(name,{exact:true}),choose=(name,label)=>dialog.getByRole('combobox',{name,exact:true}).selectOption({label}),shut=async()=>{await dialog.getByRole('button',{name:'Fermer'}).first().click();await dialog.waitFor({state:'detached'})};
    const fits=async label=>{if(!small)return;const wrong=await spill(page);check(!wrong.length,about+label+' tient sur un petit téléphone'+(wrong.length?' : '+wrong.join(', '):''));await page.setViewportSize({width:390,height:844})};
    const kept=kind=>sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind=? AND a.email=?").all(kind,email).map(row=>JSON.parse(row.payload));
    await startCompany(site,page,{trade:'Plombier'});await turnOn(page,'profit');
    const who=customer(),work=job(who,'Changer le ballon',{state:'plan',price:40000,minutes:60});await put(page,who,work);await page.reload();await main.waitFor();
    // « Démarrer » commence le travail et le chrono ensemble. Le chrono survit à la page fermée.
    await open('Accueil');await main.getByRole('button',{name:'Démarrer',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.next-job')?.innerText.includes('en cours'));
    check(kept('visit')[0].state==='actif'&&kept('stint').length===1&&!kept('stint')[0].end,about+'le travail et son chrono commencent ensemble');
    await page.reload();await main.getByRole('button',{name:/Changer le ballon/}).first().click();await dialog.getByRole('button',{name:'Arrêter le chrono'}).waitFor();await fits('le chrono en cours');
    await press('Arrêter le chrono');await dialog.getByRole('button',{name:'Reprendre'}).waitFor();check(!!kept('stint')[0].end,about+'le chrono s’arrête');
    await press('Écrire un temps');await box('Début').fill('08:00');await box('Fin').fill('10:00');await press('Enregistrer');await dialog.getByRole('heading',{name:'08:00 à 10:00'}).waitFor();await shut();
    // Un achat fait pour ce travail, puis la fin et le règlement.
    await open('Finances');await main.getByRole('button',{name:'Dépense',exact:true}).click();await box('Libellé').fill('Ballon 200 litres');await box('Montant (€)').fill('150');const option=await dialog.getByRole('combobox',{name:'Pour quel travail'}).locator('option').last().innerText();await choose('Pour quel travail',option);await fits('la dépense');await press('Enregistrer');await dialog.waitFor({state:'detached'});
    check(kept('expense')[0].visitId===work.id,about+'l’achat est relié au travail');
    await open('Accueil');await main.getByRole('button',{name:/Changer le ballon/}).first().click();await dialog.getByRole('button',{name:/^Terminer/}).click();await dialog.getByLabel('Travail réalisé').fill('Ballon remplacé et testé.');await dialog.getByRole('button',{name:/^Terminer/}).last().click();await dialog.getByText('Ce qui reste').waitFor();
    check(/Achats pour ce travail − 150 €/.test(await says())&&/Ce qui reste 250 €/.test(await says()),about+'le travail laisse 250 €');await capture('travail');await fits('le travail fini');
    await press('Enregistrer le règlement');await dialog.getByRole('combobox',{name:'Mode de règlement'}).selectOption('Carte');await dialog.getByRole('combobox',{name:'TVA de ce travail'}).selectOption({label:'Pas de TVA, franchise en base'});await dialog.getByRole('button',{name:/^Enregistrer/}).last().click();await dialog.getByText(/^Réglée? le/).waitFor();await shut();
    await open('Rentabilité');await main.getByRole('button',{name:'Régler l’estimation'}).waitFor();check(/Tes cotisations ne sont pas encore comptées/.test(await says(main)),about+'aucun taux n’est inventé');await main.getByRole('button',{name:'Régler l’estimation'}).click();
    await press('Je suis micro-entrepreneur');await choose('Où est ton entreprise','Bas-Rhin ou Haut-Rhin');check(/Total 22,15 %/.test(await says()),about+'le taux d’Alsace s’additionne');await fits('le réglage');await capture('reglage');
    await press('Utiliser 22,15 %');await press('Enregistrer');await dialog.waitFor({state:'detached'});const text=await says(main);check(/− 88,60 €/.test(text)&&/161,40 €/.test(text),about+'400 € reçus, 150 € d’achat et 88,60 € de cotisations laissent 161,40 €');await fits('la page Rentabilité');await capture('rentabilite');
    await main.getByRole('button',{name:'Clients',exact:true}).click();check(/250 €/.test(await says(main)),about+'le client rapporte 250 €');
    await open('Accueil');await main.getByText('Vrai salaire net du mois').waitFor();check(/Vrai salaire net du mois Rentabilité 161,40 €/.test(await says(main)),about+'l’accueil montre le salaire net');
    // Un chrono oublié avant-hier se signale, sans gonfler le temps.
    await put(page,{id:crypto.randomUUID(),rev:0,kind:'stint',visitId:work.id,date:dayOf(-2),start:'08:00',end:'',notes:'',who:''});await page.reload();await main.getByText('Chronos à corriger').waitFor();
  }));
});
