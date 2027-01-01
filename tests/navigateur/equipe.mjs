// L'équipe : inviter un technicien, lui confier un travail, le voir travailler sans les prix, répondre à son congé, lire ses heures et ses messages, puis retirer son accès.
import {customer,dayOf,job,journey,put,spill,startCompany,turnOn} from './outils.mjs';

await journey({accounts:['patron-a@exemple.fr','patron-b@exemple.fr']},async site=>{
  const {check,sqlite}=site;
  // L'administrateur est sur l'ordinateur et le technicien au téléphone, puis l'inverse.
  await Promise.all([['ordinateur','telephone','a'],['telephone','ordinateur','b']].map(async([size,other,letter])=>{
    const mail='tom-'+letter+'@exemple.fr',about=letter+' : ',boss=await site.visitor('patron-'+letter+'@exemple.fr',{size,name:'patron-'+letter});
    const tools=visitor=>{
      const {page}=visitor,main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)');
      return {...visitor,main,dialog,says:async place=>(await place.innerText()).replace(/\s+/g,' '),press:name=>dialog.getByRole('button',{name,exact:true}).click(),tab:name=>main.locator('.team>.tabs').getByRole('button',{name,exact:true}).click(),
        shut:async()=>{while(await dialog.count()){await page.keyboard.press('Escape');await page.waitForTimeout(250)}},
        fits:async label=>{const back=page.viewportSize(),wrong=await spill(page);await page.setViewportSize(back);check(!wrong.length,about+label+' tient à l’écran'+(wrong.length?' : '+wrong.join(', '):''))}};
    };
    const b=tools(boss),kept=kind=>sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind=? AND a.email=?").all(kind,'patron-'+letter+'@exemple.fr').map(row=>JSON.parse(row.payload));
    await startCompany(site,b.page,{trade:'Plombier'});await turnOn(b.page,'team');await turnOn(b.page,'profit');
    const who=customer(),elsewhere={...customer(),id:crypto.randomUUID(),name:'Client du patron'},work=job(who,'Changer le ballon',{state:'plan',price:40000,minutes:60}),his=job(elsewhere,'Visite du patron',{state:'plan',price:12300,time:'16:00'});
    await put(b.page,who,elsewhere,work,his);await b.page.reload();await b.main.waitFor();
    // Inviter, puis relire le message prêt.
    await b.open('Équipe');await b.main.getByRole('button',{name:'Inviter',exact:true}).click();await b.dialog.getByLabel('Son nom').fill('Tom Petit');await b.dialog.getByLabel('Son adresse e-mail').fill(mail);
    check(await b.dialog.getByRole('combobox',{name:'Rôle'}).inputValue()==='terrain',about+'le rôle proposé est celui qui en voit le moins');await b.capture('inviter');await b.fits('l’invitation');
    await b.press('Inviter');await b.dialog.getByText('peut maintenant se connecter').waitFor();const text=await b.dialog.getByLabel('Message').inputValue();
    check(text.includes(mail)&&text.includes('Rejoindre')&&text.includes('http://localhost'),about+'le message dit où aller et avec quelle adresse');await b.capture('message');await b.shut();
    // Le technicien arrive : il voit qui l'invite et avec quel rôle, puis rejoint.
    const t=tools(await site.visitor(mail,{size:other,name:'tom-'+letter}));await t.page.goto(site.base);await t.page.getByRole('heading',{name:'Une équipe t’attend'}).waitFor();
    check(/Technicien/.test(await t.says(t.page.locator('main'))),about+'il lit son rôle avant de rejoindre');await t.capture('rejoindre');await t.fits('la page d’arrivée');
    await t.page.getByRole('button',{name:'Rejoindre',exact:true}).click();await t.page.getByText('Rien pour l’instant').waitFor();check(!await t.main.getByRole('button',{name:'Planifier une intervention'}).count(),about+'il arrive sur un accueil encore vide, sans bouton qui ne mènerait à rien');await t.capture('accueil-vide');
    // Le patron lui confie un travail.
    await b.page.reload();await b.main.waitFor();await b.open('Planning');await b.main.locator('.vline',{hasText:'À confier'}).first().waitFor();await b.main.getByRole('button',{name:/Changer le ballon/}).first().click();await b.press('Modifier');
    await b.dialog.locator('.crew-field').getByRole('button',{name:'Tom Petit',exact:true}).click();await b.capture('confier');await b.fits('la fiche à confier');await b.press('Enregistrer l’intervention');await b.dialog.getByText('Confié à Tom Petit').waitFor();await b.shut();
    // Il le voit, sans aucun prix, et jamais celui du patron.
    await t.page.reload();await t.main.waitFor();await t.main.getByRole('button',{name:/Changer le ballon/}).first().waitFor();let seen=await t.says(t.main);check(!/€|Visite du patron|Client du patron/.test(seen),about+'aucun prix, et rien des autres');await t.capture('accueil');await t.fits('son accueil');
    const answer=await t.page.evaluate(async()=>(await fetch('/api/records')).text());check(!answer.includes('40000')&&!answer.includes('12300')&&!answer.includes('Client du patron'),about+'le serveur n’envoie ni prix, ni autre client');
    await t.main.getByRole('button',{name:'Démarrer',exact:true}).click();await t.page.waitForFunction(()=>document.querySelector('.next-job')?.innerText.includes('en cours'));
    await t.main.getByRole('button',{name:/Changer le ballon/}).first().click();await t.dialog.getByRole('button',{name:'Arrêter le chrono'}).waitFor();await t.dialog.locator('summary',{hasText:'Écrire à l’équipe'}).click();
    await t.dialog.getByLabel('Écrire à l’équipe sur ce travail').fill('Il manque un raccord de 22.');await t.press('Envoyer à l’équipe');await t.dialog.getByText('Il manque un raccord de 22.').first().waitFor();await t.capture('travail');await t.fits('sa fiche de travail');
    await t.dialog.getByRole('button',{name:/^Terminer/}).click();await t.dialog.getByLabel('Travail réalisé').fill('Ballon remplacé.');await t.press('Terminer l’intervention');await t.dialog.getByText('Ballon remplacé.').waitFor();await t.shut();
    const done=kept('visit').find(v=>v.id===work.id);check(done.state==='fini'&&done.price===40000&&done.who.length===1,about+'le travail est fini, et son prix est intact');check(kept('stint')[0]?.who===done.who[0],about+'le chrono porte son nom');
    // Un congé demandé, puis accordé.
    await t.open('Équipe');await t.tab('Absences');await t.main.getByRole('button',{name:'Demander',exact:true}).click();await t.dialog.getByLabel('Du',{exact:true}).fill(dayOf(3));await t.dialog.getByLabel('Au',{exact:true}).fill(dayOf(4));await t.dialog.getByRole('combobox',{name:'Pourquoi'}).selectOption({label:'Congés'});await t.press('Enregistrer');
    await t.dialog.getByText('Demandée').waitFor();check(!await t.dialog.getByRole('button',{name:'Accorder'}).count(),about+'il ne s’accorde pas son congé lui-même');await t.capture('conge');await t.shut();
    await b.page.reload();await b.main.waitFor();await b.open('Accueil');await b.main.getByText('Absences à accorder').waitFor();check(/Messages de l’équipe/.test(await b.says(b.main)),about+'l’accueil du patron annonce le message et l’absence');await b.capture('accueil');
    await b.main.getByRole('button',{name:/Absences à accorder/}).click();await b.tab('Absences');await b.main.getByRole('button',{name:/Congés/}).first().click();await b.press('Accorder');await b.dialog.getByText('Accordée').waitFor();await b.shut();await b.capture('absences');await b.fits('les absences');
    // Les heures, les messages et l'historique.
    await b.tab('Heures');await b.main.getByRole('heading',{name:'Tom Petit'}).waitFor();await b.capture('heures');await b.fits('les heures');const [file]=await Promise.all([b.page.waitForEvent('download'),b.main.getByRole('button',{name:/Exporter la semaine/}).click()]);check(/^Arwetowa-heures-.*\.csv$/.test(file.suggestedFilename()),about+'la semaine s’exporte');
    await b.tab('Messages');await b.main.getByText('Il manque un raccord de 22.').waitFor();await b.main.getByLabel('Écrire à toute l’équipe').fill('Réunion lundi à 8 h.');await b.main.getByRole('button',{name:'Envoyer à l’équipe'}).click();await b.main.getByText('Réunion lundi à 8 h.').first().waitFor();await b.page.waitForTimeout(1200);await b.capture('messages');await b.fits('les messages');
    await b.page.reload();await b.main.waitFor();await b.open('Accueil');await b.main.waitFor();await b.page.waitForTimeout(400);check(!/Messages de l’équipe/.test(await b.says(b.main)),about+'un message lu ne s’annonce plus');
    await b.open('Planning');await b.main.getByRole('combobox',{name:'Filtrer les interventions'}).selectOption({label:'Toutes les interventions'}).catch(()=>{});await b.main.getByRole('button',{name:/Changer le ballon/}).last().click();await b.press('Historique des modifications');await b.dialog.getByText('Confié à').waitFor();seen=await b.says(b.dialog);check(/Tom Petit/.test(seen)&&/Compte rendu/.test(seen)&&!/Montant/.test(seen),about+'l’historique dit qui a changé quoi, et n’accuse personne du reste');await b.capture('historique');await b.shut();
    // Son accès retiré, son écran se ferme et son nom reste.
    await b.open('Équipe');await b.main.getByRole('button',{name:/Tom Petit/}).click();await b.capture('membre');await b.fits('la fiche d’une personne');await b.press('Retirer de l’équipe');await b.press('Retirer');await b.dialog.waitFor({state:'detached'});
    await t.page.reload();await t.page.getByLabel('Adresse e-mail').waitFor();check(true,about+'son accès s’arrête tout de suite');
    await b.tab('Messages');await b.main.getByText('Il manque un raccord de 22.').waitFor();check(/Tom Petit/.test(await b.says(b.main)),about+'son nom reste sur ses messages');
  }));
});
