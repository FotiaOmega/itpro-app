// L'abonnement, avec un paiement simulé : l'essai, le choix d'une formule, les extensions, le changement, l'arrêt, puis la lecture seule. Aucun argent ne bouge.
import {newPerson} from '../../app/model.ts';
import {audit,journey,post,put,spill,startCompany,until} from './outils.mjs';

await journey({vars:{ABONNEMENTS:'ouverts',PAIEMENT:'simulation',EXTENSIONS:'user=900,storage=500'},accounts:['patron-a@exemple.fr','patron-b@exemple.fr']},async site=>{
  const {check,sqlite}=site;
  await Promise.all([['telephone','a'],['ordinateur','b']].map(async([size,letter])=>{
    const about=letter+' : ',email='patron-'+letter+'@exemple.fr',boss=await site.visitor(email,{size,name:'abonnement-'+letter,reducedMotion:'reduce',expected:/status of 402/}),{page}=boss,main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)');
    const fits=async label=>{const back=page.viewportSize(),wrong=await spill(page);await page.setViewportSize(back);check(!wrong.length,about+label+' tient à l’écran'+(wrong.length?' : '+wrong.join(', '):''));const faults=[];await audit(page,faults,label);check(!faults.length,about+label+' : rien à redire pour l’accessibilité'+(faults.length?' : '+faults.join(' ; '):''))};
    const row=()=>({...sqlite.prepare('SELECT s.* FROM subscriptions s JOIN members m ON m.company=s.company JOIN accounts a ON a.id=m.account WHERE a.email=?').get(email)}),says=async()=>(await dialog.innerText()).replace(/\s+/g,' '),press=name=>dialog.getByRole('button',{name,exact:true}).click();
    const open=async()=>{await boss.open('Réglages');await main.getByRole('button',{name:/Mon abonnement/}).click();await dialog.getByText('Ce que tu utilises').waitFor()},shut=async()=>{await page.keyboard.press('Escape');await until(()=>dialog.count().then(n=>!n),'la fenêtre fermée')};
    await startCompany(site,page,{trade:'Plombier'});await put(page,{...newPerson(),name:'Cliente gardée',phone:'06 11 22 33 44'});

    // L'essai, puis la formule Pro. Trois jours avant la fin, l'accueil prévient.
    sqlite.prepare('UPDATE subscriptions SET until=? WHERE company=?').run(Date.now()+3*864e5,row().company);await page.reload();await main.getByRole('button',{name:/Ton essai finit dans 3 jours/}).waitFor();await boss.capture('bientot');await fits('l’accueil avant la fin de l’essai');
    await open();check(/Essai de la formule Pro/.test(await says())&&row().status==='trial',about+'une entreprise neuve commence par un essai');check(!/Extensions/.test(await says()),about+'pas d’extension pendant l’essai');await boss.capture('essai',{fullPage:true});await fits('les formules');
    await press('Choisir Pro');await boss.capture('choix',{fullPage:true});await press('Commencer');await dialog.getByText(/Formule Pro, 59,99/).waitFor();check(row().status==='active'&&row().provider==='simulation',about+'la formule Pro est en cours');

    // Deux personnes et vingt gigaoctets de plus, tout de suite. Puis une personne de moins, à la prochaine échéance.
    const people=dialog.getByRole('combobox',{name:/Une personne de plus/}),space=dialog.getByRole('combobox',{name:/10\sGo de plus/});await people.selectOption({label:'2 personnes de plus'});await space.selectOption('2');check(/passe à 87,99 € HT par mois, tout de suite/.test(await says()),about+'le nouveau prix s’affiche avant de confirmer');
    await people.evaluate(box=>box.scrollIntoView({block:'start'}));await boss.capture('extensions');await fits('les extensions');await press('Confirmer les extensions');await dialog.getByText(/1 sur 5/).waitFor();await dialog.getByText(/sur 70\sGo/).waitFor();check(row().extras==='{"user":2,"storage":2}',about+'les limites montent tout de suite');
    await people.selectOption('1');check(/passe à 78,99 € HT par mois le /.test(await says()),about+'enlever attend la fin de la période payée');await press('Confirmer les extensions');await dialog.getByText(/Il restera alors comme extension/).waitFor();check(row().extras==='{"user":2,"storage":2}'&&row().fewer==='{"user":1,"storage":2}',about+'rien ne se perd avant la date');await boss.capture('moins',{fullPage:true});

    // Monter, puis descendre : la personne en plus ne se vend pas avec la petite formule.
    await press('Choisir Entreprise');check(/s’ouvre tout de suite/.test(await says()),about+'monter est immédiat');await press('Confirmer le changement');await dialog.getByText(/Formule Entreprise, 168,99/).waitFor();check(row().plan==='entreprise'&&row().fewer==='',about+'la formule Entreprise garde les extensions choisies');
    await press('Choisir Essentiel');check(/Elle ne garde pas\s: 1 personne de plus/.test(await says()),about+'ce qui s’arrête se dit avant de confirmer');await boss.capture('descendre',{fullPage:true});await press('Confirmer le changement');await dialog.getByText(/La formule Essentiel commence ce jour-là/).waitFor();check(row().plan==='entreprise'&&row().next==='essentiel',about+'descendre attend la fin de la période payée');

    // Arrêter, reprendre.
    await press('Arrêter mon abonnement');await boss.capture('arreter',{fullPage:true});await press('Arrêter');await dialog.getByText(/arrêtée\. Tu gardes tout jusqu’au/).waitFor();check(!await people.count(),about+'un abonnement arrêté ne vend plus d’extension');await press('Reprendre mon abonnement');await dialog.getByText(/Prochain paiement le/).waitFor();check(row().ending===0,about+'l’abonnement est repris');check(/Assistance prioritaire/.test(await says()),about+'la formule Entreprise dit ce qu’elle contient');await shut();

    // Le message à l'assistance part de la messagerie de l'artisan. Depuis l'aide, il dit l'écran ; avec la formule Entreprise, il passe devant.
    const letter2=async()=>{const url=new URL(await dialog.getByRole('link',{name:'Ouvrir ma messagerie'}).getAttribute('href'));return {to:url.pathname,subject:url.searchParams.get('subject').replace(/\s/g,' '),body:url.searchParams.get('body').replace(/\s+/g,' ')}},panel=page.locator('.help-panel');
    await boss.open('Clients');await page.getByRole('button',{name:'Aide',exact:true}).last().click();await panel.getByRole('button',{name:'Je suis bloqué ou perdu'}).click();await panel.getByRole('button',{name:'Écrire à l’assistance'}).click();await dialog.getByRole('heading',{name:'Écrire à l’assistance'}).waitFor();
    check(await dialog.getByRole('button',{name:'Ouvrir ma messagerie'}).isDisabled(),about+'un message vide ne s’ouvre pas');await dialog.getByLabel('Ta question ou ton problème').fill('Le PDF reste blanc & vide');const sent=await letter2();
    check(sent.to==='contact@itpro68.com'&&sent.subject==='Assistance prioritaire : Martin Plomberie'&&/^Le PDF reste blanc & vide Entreprise : Martin Plomberie Formule : Entreprise Écran : .*lients.* Appareil : /.test(sent.body),about+'le message dit la formule, l’écran et l’appareil : '+JSON.stringify(sent));
    await boss.capture('assistance',{fullPage:true});await fits('le message à l’assistance');await page.keyboard.press('Escape');await press('Abandonner');await until(()=>dialog.count().then(n=>!n),'le message abandonné');

    // Fini : tout se lit, rien ne s'ajoute.
    sqlite.prepare("UPDATE subscriptions SET status='ended',until=0 WHERE company=?").run(row().company);await page.reload();await main.waitFor();await main.getByRole('button',{name:/Ton abonnement est terminé/}).waitFor();check(true,about+'l’accueil dit que l’abonnement est terminé');await boss.capture('fini',{fullPage:true});await boss.open('Clients');await main.getByText('Cliente gardée').first().waitFor();check(true,about+'les fiches se lisent encore');
    const refused=await post(page,'/api/records',{row:{...newPerson(),name:'Nouveau'},remove:false});check(refused.status===402&&/lire et emporter/.test(refused.message),about+'rien ne s’ajoute sans abonnement : '+refused.status+' '+refused.message);
    await open();check(/Ton abonnement est terminé/.test(await says())&&!/sur 11|sur 220/.test(await says()),about+'l’abonnement fini le dit, sans montrer d’anciennes limites');await boss.capture('termine',{fullPage:true});await fits('l’abonnement fini');
  }));
});
