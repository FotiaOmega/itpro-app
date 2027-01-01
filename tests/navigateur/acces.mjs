// Les accès donnés à un autre logiciel : l'artisan en crée un, un programme sans session s'en sert, puis l'artisan le coupe.
import {newPerson,newVisit} from '../../app/model.ts';
import {audit,dayOf,journey,put,spill,startCompany,until} from './outils.mjs';

await journey({vars:{},accounts:['patron-a@exemple.fr','patron-b@exemple.fr']},async site=>{
  const {check,sqlite}=site;
  // Ce que fait un logiciel extérieur : aucune page, aucun cookie, seulement l'accès.
  const outside=async(path,key,{headers,...more}={})=>{const r=await fetch(site.base+path,{...more,headers:{...(key&&{Authorization:'Bearer '+key}),...headers}});return {status:r.status,type:r.headers.get('content-type'),cache:r.headers.get('cache-control'),etag:r.headers.get('etag'),text:await r.text()}};
  // L'un après l'autre : les deux navigateurs partagent le même presse-papiers.
  for(const [size,letter] of [['telephone','a'],['ordinateur','b']]){
    const email='patron-'+letter+'@exemple.fr',about=letter+' : ',boss=await site.visitor(email,{size,name:'acces-'+letter,reducedMotion:'reduce',permissions:['clipboard-read','clipboard-write']}),{page}=boss,main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)'),clip=()=>page.evaluate(()=>navigator.clipboard.readText());
    const fits=async label=>{const back=page.viewportSize(),wrong=await spill(page);await page.setViewportSize(back);check(!wrong.length,about+label+' tient sur un petit téléphone'+(wrong.length?' : '+wrong.join(' ; '):''));const faults=[];await audit(page,faults,label);check(!faults.length,about+label+' se lit à voix haute'+(faults.length?' : '+faults.join(', '):''))};
    await startCompany(site,page,{trade:'Plombier'});const person={...newPerson(),name:'Cliente '+letter,phone:'06 11 22 33 44',street:'3 rue des Lilas',city:'68100 Mulhouse',notes:'CODE-PORTE-4512'};await put(page,person);await put(page,{...newVisit(dayOf(1),person.id),label:'Pose d’un mitigeur',time:'10:00',price:12000});await page.reload();await main.waitFor();
    const create=async(scope,name)=>{await dialog.getByRole('button',{name:'Donner un accès'}).click();await dialog.getByRole('radio',{name:scope}).check();await dialog.getByRole('textbox',{name:'À quoi il sert'}).fill(name)},back=()=>dialog.getByRole('button',{name:'Retour'}).click();
    await boss.open('Réglages');await main.getByRole('button',{name:'Autres logiciels et agendas'}).click();await dialog.getByText('Aucun autre logiciel n’a d’accès.').waitFor();await create(/Lire mes fiches/,'Mon tableau de bord');await fits('la création d’un accès');await boss.capture('creation',{fullPage:true});
    await dialog.getByRole('button',{name:'Créer l’accès'}).click();await dialog.getByText(/il ne se montre qu’une fois/).waitFor();await fits('l’accès tout neuf');await boss.capture('neuf',{fullPage:true});
    await dialog.getByRole('button',{name:'Copier l’accès'}).click();await dialog.getByText('Accès copié.').waitFor();const key=await clip();check(/^arw_[A-Za-z0-9_-]{32}$/.test(key),about+'l’accès se copie');await dialog.getByRole('button',{name:'Copier le mode d’emploi'}).click();await dialog.getByText(/Mode d’emploi copié/).waitFor();const guide=await clip();check(guide.includes(site.base+'/api/v1/clients')&&!guide.includes(key),about+'le mode d’emploi donne la vraie adresse, sans l’accès');

    // Un programme lit les fiches, sans note interne, et revient quand rien n'a changé.
    const seen=await outside('/api/v1/clients',key),rows=JSON.parse(seen.text).rows;check(seen.status===200&&rows.length===1&&rows[0].name==='Cliente '+letter&&!seen.text.includes('CODE-PORTE'),about+'un autre logiciel lit les clients, sans les notes');check(/no-store/.test(seen.cache??''),about+'la réponse ne reste dans aucun cache');check((await outside('/api/v1/clients',key,{headers:{'If-None-Match':seen.etag}})).status===304,about+'rien n’a changé : la réponse est vide');
    const [visit]=JSON.parse((await outside('/api/v1/visits?since='+dayOf(0),key)).text).rows;check(visit.price===12000&&visit.address==='3 rue des Lilas, 68100 Mulhouse',about+'les travaux sortent avec leur prix et leur lieu');check((await outside('/api/v1/clients','arw_'+'x'.repeat(32))).status===401,about+'un accès inventé est refusé');
    await back();await dialog.getByText(/Mon tableau de bord/).waitFor();check(!(await dialog.innerText()).includes(key),about+'l’accès ne se montre plus');

    // Un formulaire dépose une demande : elle attend l'artisan sur son accueil.
    await create(/Ajouter des demandes/,'Mon ancien site');await dialog.getByRole('button',{name:'Créer l’accès'}).click();await dialog.getByRole('button',{name:'Copier l’accès'}).click();await dialog.getByText('Accès copié.').waitFor();const adding=await clip(),body=JSON.stringify({name:'Paul Neuf',phone:'06 99 88 77 66',text:'Fuite sous l’évier',ref:'formulaire-7'}),send=()=>outside('/api/v1/leads',adding,{method:'POST',body,headers:{'Content-Type':'application/json'}});
    const sent=await send(),again=await send();check(sent.status===201&&again.status===200&&JSON.parse(sent.text).id===JSON.parse(again.text).id,about+'une demande envoyée deux fois n’arrive qu’une fois : '+sent.status+' '+again.status);check((await outside('/api/v1/clients',adding)).status===403,about+'le formulaire ne peut rien lire');
    await back();

    // Le planning, suivi par l'agenda du téléphone.
    await create(/Suivre mon planning/,'Google Agenda');await fits('l’accès pour un agenda');await boss.capture('agenda',{fullPage:true});await dialog.getByRole('button',{name:'Créer l’accès'}).click();await dialog.getByRole('button',{name:'Copier le lien'}).click();await dialog.getByText('Lien copié.').waitFor();const link=await clip(),feed=await outside(new URL(link).pathname);check(feed.status===200&&/text\/calendar/.test(feed.type)&&/SUMMARY:Intervention/.test(feed.text)&&!/Cliente|Lilas/.test(feed.text),about+'l’agenda reçoit les heures prises, sans nom ni adresse');check((await dialog.getByRole('link',{name:'Ajouter à l’agenda de cet appareil'}).getAttribute('href')).startsWith('webcal://'),about+'le téléphone propose de suivre le planning');await back();

    // Couper : le programme ne lit plus rien, aussitôt.
    await boss.capture('liste',{fullPage:true});await fits('la liste des accès');const line=dialog.locator('[data-help="keys.line"]',{hasText:'Mon tableau de bord'});await line.getByRole('button',{name:'Couper cet accès'}).click();await line.getByRole('button',{name:'Couper',exact:true}).click();await dialog.getByText(/Accès coupé/).waitFor();check((await outside('/api/v1/clients',key)).status===401,about+'un accès coupé ne lit plus rien, aussitôt');
    await page.keyboard.press('Escape');await until(()=>dialog.count().then(n=>!n),'la fenêtre fermée');await boss.open('Accueil');await page.reload();await main.getByText(/Paul Neuf/).first().waitFor();check(true,about+'la demande du formulaire est sur l’accueil');
  }
  check(sqlite.prepare('SELECT * FROM keys').all().every(k=>!/arw_/.test(JSON.stringify(k))),'la base ne garde aucun accès en clair');
});
