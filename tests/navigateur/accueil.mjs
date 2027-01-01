// L'accueil au réveil : le prochain travail d'abord, avec Appeler, Itinéraire et Démarrer, puis ce qui est à traiter.
// Un métier du bâtiment, un métier à rendez-vous et un indépendant, sur téléphone et sur ordinateur.
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {journey,startCompany} from './outils.mjs';

const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const android='Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36';
const trades=[
  {trade:'Plombier',next:'Prochaine intervention',running:'Intervention en cours',label:'Recherche et réparation de fuite',place:'onsite',phone:iphone,maps:'https://maps.apple.com/?daddr='},
  {trade:'Coiffeur à domicile',next:'Prochain rendez-vous',running:'Rendez-vous en cours',label:'Coupe et brushing',place:'onsite',phone:android,maps:'https://www.google.com/maps/dir/?api=1&destination='},
  {trade:'Graphiste',next:'Prochaine mission',running:'Mission en cours',label:'Logo et charte graphique',place:'remote',phone:iphone}
];
const shift=(day,n)=>new Date(Date.parse(day+'T12:00Z')+n*86_400_000).toISOString().slice(0,10);
const accounts=trades.flatMap((_,i)=>['telephone','ordinateur'].map(size=>size+i+'@exemple.fr'));

await journey({accounts},async site=>{
  const {check,sqlite}=site,states=email=>sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind='visit' AND a.email=?").all(email).map(row=>JSON.parse(row.payload)).sort((a,b)=>a.date.localeCompare(b.date)).map(v=>v.state).join(' ');
  await Promise.all(trades.flatMap(({trade,next,running,label,place,phone,maps},i)=>['telephone','ordinateur'].map(async size=>{
    const small=size==='telephone',email=size+i+'@exemple.fr',about=trade+', '+size+' : ';
    const {page,capture}=await site.visitor(email,{size,name:'accueil-'+trade.split(' ')[0].toLowerCase(),...(small&&{userAgent:phone})}),main=page.getByRole('main'),dialog=page.getByRole('dialog'),card=main.locator('.next-job');
    await startCompany(site,page,{trade});
    const first=main.locator('.dashboard > :first-child');
    check((await first.innerText()).startsWith('Ton premier client')&&!await main.locator('.revenue').count(),about+'un espace neuf commence par le premier client, sans graphique vide');
    await capture('neuf',{fullPage:true});

    const day=await page.evaluate(()=>new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris'}).format(new Date()));
    const client={id:randomUUID(),rev:0,kind:'person',name:'Camille Durand',phone:'06 00 00 00 01',email:'camille@exemple.fr',plan:'Particulier',street:'3 rue des Lilas',city:'68100 Mulhouse',notes:''};
    const visit=(date,time,more)=>({id:randomUUID(),rev:0,kind:'visit',clientId:client.id,service:'custom',date,time,minutes:60,state:'plan',place,price:9000,travel:0,parts:0,work:'',signature:'',signer:'',...more});
    const task={id:randomUUID(),rev:0,kind:'task',clientId:'',label:'Rappeler le fournisseur',notes:'',date:day,important:true,completed:''};
    // Les fiches passent par le vrai serveur, sans leur formulaire : il est essayé ailleurs.
    const saved=await page.evaluate(async rows=>{
      const {space}=await (await fetch('/api/records')).json(),out=[];
      for(const row of rows)out.push((await fetch('/api/records',{method:'POST',body:JSON.stringify({row,remove:false}),headers:{'Content-Type':'application/json','X-App-Request':'manager','X-App-Space':space}})).status);
      return out.join(' ');
    },[client,visit(day,'10:00',{label}),visit(shift(day,1),'08:30',{label:'Deuxième travail'}),task]);
    if(saved!=='200 200 200 200')throw Error('Fiches de départ refusées : '+saved);
    await page.reload();
    await card.getByText(next,{exact:true}).waitFor();
    await capture('jour');await capture('jour-entier',{fullPage:true});

    if(small){
      const box=place=>place.evaluate(e=>{const {top,bottom}=e.getBoundingClientRect();return {top,bottom}}),nav=page.locator('.mobile-nav');
      // 844 px : l'application installée. 664 px : la même page dans Safari, avec ses barres.
      for(const height of [844,664]){
        await page.setViewportSize({width:390,height});
        const [job,todo,bar]=[await box(card),await box(main.locator('.today-panel .task-line').first()),await box(nav)];
        check(job.top>=0&&job.bottom<bar.top,about+'le prochain travail est entier au-dessus du menu, écran de '+height+' px ('+Math.round(job.bottom)+' sur '+Math.round(bar.top)+')');
        check(todo.bottom<bar.top,about+'le premier rappel se voit sans faire défiler, écran de '+height+' px ('+Math.round(todo.bottom)+' sur '+Math.round(bar.top)+')');
        if(height===664)await capture('safari');
      }
      for(const width of [390,360,320]){
        await page.setViewportSize({width,height:844});
        const thin=await page.locator('.mobile-top button,.next-job .contacts > *').evaluateAll(list=>list.filter(e=>{const {width,height}=e.getBoundingClientRect();return width<44||height<44}).map(e=>e.getAttribute('aria-label')??e.textContent));
        check(!thin.length,about+'boutons d’au moins 44 px, écran de '+width+' px'+(thin.length?' : '+thin.join(', '):''));
        check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.mobile-top,.next-job,.next-job .contacts')].every(e=>e.scrollWidth<=e.clientWidth+1)),about+'rien ne dépasse, écran de '+width+' px');
        if(width===320)await capture('etroit');
      }
      await page.setViewportSize({width:390,height:844});
    }
    check(await card.getByRole('link',{name:'Appeler'}).getAttribute('href')==='tel:0600000001',about+'« Appeler » compose le numéro');
    const route=card.getByRole('link',{name:'Itinéraire'});
    if(place==='remote')check(!await route.count(),about+'pas d’itinéraire pour une mission à distance');
    else if(small)check(await route.getAttribute('href')===maps+encodeURIComponent('3 rue des Lilas, 68100 Mulhouse, France'),about+'« Itinéraire » ouvre l’application de cartes de ce téléphone');

    // Une touche pour démarrer. La suivante mène au compte rendu.
    await card.getByRole('button',{name:'Démarrer'}).click();
    await card.getByText(running,{exact:true}).waitFor();
    check(states(email)==='actif plan',about+'une touche démarre le travail');
    await capture('en-cours');
    await card.getByRole('button',{name:'Terminer'}).click();
    await dialog.locator('#modal-heading').getByText('Compte rendu',{exact:true}).waitFor();
    await dialog.getByLabel('Travail réalisé').fill('Travail d’essai.');
    await dialog.getByRole('button',{name:/^Terminer/}).click();
    await dialog.locator('#modal-heading').getByText('Compte rendu',{exact:true}).waitFor({state:'detached'});
    await dialog.getByRole('button',{name:'Fermer',exact:true}).click();
    await card.getByText('Demain',{exact:true}).waitFor();
    check(states(email)==='fini plan'&&/Deuxième travail/.test(await card.innerText())&&!await card.getByRole('button',{name:'Démarrer'}).count(),about+'le travail du lendemain prend la place, sans bouton « Démarrer »');
    await capture('apres',{fullPage:true});

    const reminder=main.locator('.task-line').filter({hasText:task.label});
    // Le téléphone sonne grâce à son agenda : un lien pour Google, un fichier pour les autres, avec ce qui est écrit à l'instant.
    await reminder.locator('.task-open').click();await dialog.getByLabel('À faire').fill('Rappeler avant midi');
    const [alert]=await Promise.all([page.waitForEvent('download'),dialog.getByRole('button',{name:'Apple ou autre'}).click()]),link=new URL(await dialog.getByRole('link',{name:'Google Agenda'}).getAttribute('href'));
    check(/SUMMARY:Rappeler avant midi\r\nBEGIN:VALARM/.test(readFileSync(await alert.path(),'utf8'))&&link.searchParams.get('text')==='Rappeler avant midi',about+'un rappel se met dans l’agenda, avec une alerte');
    await dialog.locator('[data-help="sheet.close"]').click();await dialog.getByRole('button',{name:'Abandonner'}).click();
    // Connexion lente : un rappel coché ne s'ouvre qu'une fois enregistré, sinon ce qu'on y écrirait serait refusé.
    await page.route('**/api/records',async route=>{if(route.request().method()!=='POST')return route.continue();const answer=await route.fetch();await page.waitForTimeout(800);await route.fulfill({response:answer})});
    await reminder.getByRole('button',{name:'Terminer '+task.label}).click();
    check(await reminder.locator('.task-open').isDisabled(),about+'un rappel coché ne s’ouvre pas pendant son enregistrement');
    await reminder.waitFor({state:'detached'});await page.unroute('**/api/records');
  })));
});
