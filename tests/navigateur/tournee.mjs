// Le trajet d'une journée : la carte du téléphone avec toutes les adresses, puis un ordre plus court calculé avec une carte simulée, une heure promise gardée, et les heures appliquées.
import {audit,customer,dayOf,job,journey,put,spill,startCompany,until} from './outils.mjs';

await journey({vars:{SIMULATIONS:'carte'},accounts:['patron-a@exemple.fr','patron-b@exemple.fr']},async site=>{
  const {check,sqlite}=site;
  await Promise.all([['telephone','a'],['ordinateur','b']].map(async([size,letter])=>{
    const email='patron-'+letter+'@exemple.fr',about=letter+' : ',boss=await site.visitor(email,{size,name:'tournee-'+letter,reducedMotion:'reduce'}),{page}=boss,main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)');
    const says=async(place=dialog)=>(await place.innerText()).replace(/[\s\u00a0\u202f]+/g,' '),fits=async label=>{const back=page.viewportSize(),wrong=await spill(page);await page.setViewportSize(back);check(!wrong.length,about+label+' tient sur un petit téléphone'+(wrong.length?' : '+wrong.join(' ; '):''));const faults=[];await audit(page,faults,label);check(!faults.length,about+label+' se lit à voix haute'+(faults.length?' : '+faults.join(', '):''))};
    const visits=()=>sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind='visit' AND a.email=?").all(email).map(row=>JSON.parse(row.payload)).sort((a,b)=>a.time.localeCompare(b.time));
    await startCompany(site,page,{trade:'Plombier'});
    const towns=[['1 rue du Lac','68000 Colmar'],['8 rue Haute','68100 Mulhouse'],['3 rue des Prés','68920 Wintzenheim'],['5 quai du Port','68300 Saint-Louis'],['9 place du Marché','68230 Turckheim']],people=towns.map(([street,city],i)=>customer({name:'Client '+'ABCDE'[i],phone:'06 00 00 00 0'+i,email:'client'+i+'@exemple.fr',street,city,notes:''}));
    await put(page,...people,...people.map((p,i)=>job(p,'Dépannage '+'ABCDE'[i],{time:['08:00','09:30','11:00','14:00','15:30'][i],minutes:45})));await page.reload();await main.waitFor();

    await boss.open('Planning');const link=main.getByRole('link',{name:'Trajet de la journée'});await link.waitFor();const url=new URL(await link.getAttribute('href'));check(url.hostname==='www.google.com'&&url.searchParams.get('waypoints').split('|').length===4&&/Turckheim/.test(url.searchParams.get('destination'))&&!/Client/.test(decodeURIComponent(url.href)),about+'la carte reçoit les cinq adresses dans l’ordre des heures, sans aucun nom');
    await main.getByRole('button',{name:'Raccourcir le trajet'}).click();await dialog.getByText('Ordre actuel').waitFor();const first=await says();check(/km et .* de route/.test(first),about+'la route de la journée est calculée');await fits('le trajet de la journée');await boss.capture('propose',{fullPage:true});
    check(/Tu gagnes/.test(first)&&/au lieu de/.test(first),about+'un ordre plus court est proposé, avec chaque heure changée');
    // Une heure promise se garde, et le reste se recalcule autour.
    const box=dialog.getByLabel('Garder 14:00');await box.check();await until(async()=>!/Calcul du trajet/.test(await says()),'le nouveau calcul');check(/14:00 Dépannage D/.test(await says()),about+'le rendez-vous promis reste à 14 h');await boss.capture('garde',{fullPage:true});
    const lines=await dialog.locator('.tour li b').allInnerTexts(),apply=dialog.getByRole('button',{name:'Appliquer ces heures'});check(await apply.count()===1,about+'il reste un ordre à appliquer');await apply.click();await dialog.waitFor({state:'detached'});
    const saved=visits().map(v=>v.time+' '+v.label);check(JSON.stringify(saved)===JSON.stringify([...lines].sort()),about+'le planning garde exactement ce qui était affiché'+(JSON.stringify(saved)===JSON.stringify([...lines].sort())?'':' : '+saved.join(', ')+' au lieu de '+lines.join(', ')));check(visits().find(v=>v.label==='Dépannage D').time==='14:00'&&visits().every(v=>v.date===dayOf(0)),about+'l’heure promise n’a pas bougé');
    await main.getByRole('button',{name:'Raccourcir le trajet'}).click();await dialog.getByText('Ordre actuel').waitFor();await boss.capture('apres',{fullPage:true});
  }));
});
