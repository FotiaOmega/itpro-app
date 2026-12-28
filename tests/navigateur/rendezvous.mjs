// La page de rendez-vous : Léa l'ouvre, un inconnu demande une heure depuis son téléphone, Léa l'accepte. Puis elle répond à un appel raté.
import {journey,sizes,startCompany} from './outils.mjs';

for(const size of process.argv[2]?[process.argv[2]]:Object.keys(sizes)){
  console.log('\nRendez-vous en ligne, '+size);
  // Le serveur de développement ne demande aucune vérification contre les robots : ses clés ne sont pas posées.
  await journey({dev:true,accounts:['lea@exemple.fr']},async site=>{
    const {check,sqlite}=site;
    // La base de l'ordinateur sert ici : l'essai retire d'abord ce qu'il y avait laissé.
    const mine="(SELECT m.company FROM members m JOIN accounts a ON a.id=m.account WHERE a.email='lea@exemple.fr')",owner=sqlite.prepare('SELECT '+mine+' AS id').get().id;
    if(owner){
      sqlite.prepare('UPDATE companies SET closed=1 WHERE id=?').run(owner);
      for(const [table,column] of [['signings','owner'],['desks','company'],['lines','company'],['agreements','company'],['records','owner'],['members','company'],['companies','id']])sqlite.prepare('DELETE FROM '+table+' WHERE '+column+'=?').run(owner);
    }
    sqlite.exec('DELETE FROM limits');
    const lea=await site.visitor('lea@exemple.fr',{size,name:'rendezvous'}),{page}=lea,dialog=page.getByRole('dialog');
    const press=(label,place=page)=>place.getByRole('button',{name:label,exact:true}).click(),says=async place=>(await place.innerText()).replace(/\s+/g,' ');
    page.setDefaultTimeout(40_000);
    await startCompany(site,page);
    await lea.open('Réglages');await press('Rendez-vous en ligne');
    await dialog.getByLabel('Samedi').check();await dialog.getByLabel('Dimanche').check();
    await lea.capture('reglages');
    await press('Ouvrir ma page',dialog);
    await dialog.getByText(/^Ta page est ouverte/).waitFor();
    const link=await dialog.getByRole('link',{name:'Voir ma page'}).getAttribute('href');
    check(/\/rdv#[a-z2-9]{10}$/.test(link),'la page a une adresse courte');
    await press('Fermer',dialog);

    const paul=await site.visitor(undefined,{size:'telephone',name:'rendezvous-client'}),his=paul.page;his.setDefaultTimeout(40_000);
    await his.goto(new URL(link,site.base).href);
    await his.getByRole('heading',{name:'Demander un rendez-vous'}).waitFor();
    check(/Martin Plomberie/.test(await says(his.locator('body')))&&!/Léa/.test(await says(his.locator('body'))),'il voit le nom de l’entreprise');
    await his.waitForTimeout(600);
    const send='Envoyer ma demande';
    await his.getByLabel('Votre nom et votre prénom').fill('Paul Durand');await his.getByLabel('Votre téléphone').fill('06 11 22 33 44');await his.getByLabel(/^Ce qu’il vous faut/).fill('Fuite sous l’évier');
    await press(send,his);
    check(/Choisissez une heure/.test(await says(his.locator('.errorblock'))),'sans heure, rien ne part');
    const hour=his.locator('.hours label').nth(2),time=(await hour.innerText()).trim();await hour.click();
    check(await his.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'rien ne dépasse sur son téléphone');
    await paul.capture('demande',{fullPage:true});
    await press(send,his);
    await his.getByRole('heading',{name:'Votre demande est envoyée'}).waitFor();
    check(/pas encore confirmé/.test(await says(his.locator('body'))),'la page dit que rien n’est encore confirmé');await paul.capture('envoyee');
    await his.reload();await his.getByRole('heading',{name:'Demander un rendez-vous'}).waitFor();
    check(!(await his.locator('.hours label').allInnerTexts()).map(t=>t.trim()).includes(time),'l’heure demandée n’est plus proposée');

    await page.reload();await page.getByRole('heading',{name:/^Bonjour/}).waitFor();
    await lea.capture('accueil');
    await page.getByRole('button',{name:/Demande de rendez-vous/}).click();
    check(/Paul Durand.*Fuite sous l’évier/.test(await says(dialog)),'Léa lit la demande');await lea.capture('recue');
    await press('Ajouter à mon planning',dialog);
    await dialog.getByRole('button',{name:'Démarrer'}).waitFor();
    const {rows,asks}=await page.evaluate(async()=>(await fetch('/api/records')).json());
    check(rows.some(r=>r.kind==='person'&&r.name==='Paul Durand')&&rows.some(r=>r.kind==='visit'&&r.time===time&&r.label==='Fuite sous l’évier')&&!asks.length,'le client et le rendez-vous sont créés, la demande est classée');
    await press('Fermer',dialog);

    await press('Ajouter');await press('Appel raté',dialog);
    await dialog.getByLabel(/^Numéro qui t’a appelé/).fill('06 55 44 33 22');
    check(new RegExp('Martin Plomberie.*/rdv#').test(await says(dialog)),'le SMS prêt porte le nom et le lien');await lea.capture('sms');
    await press('Fermer',dialog);await dialog.getByRole('button',{name:'Abandonner'}).click();

    await lea.open('Réglages');await press('Rendez-vous en ligne');await press('Fermer ma page',dialog);
    await dialog.getByRole('button',{name:'Ouvrir ma page'}).waitFor();
    await his.reload();await his.getByRole('heading',{name:'Cette page n’est pas ouverte'}).waitFor();check(true,'une page fermée ne montre plus rien');
  });
}
