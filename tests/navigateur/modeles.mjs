// Les modèles de l'artisan, ce qu'il vérifie avant un travail, une pièce retrouvée en mesurant une photo, et un appel raté.
import {human} from '../support/human.mjs';
import {customer,dayOf,job,journey,newPlace,post,put,spill,startCompany,turnOn} from './outils.mjs';

// Une règle de 300 points de large et deux trous écartés de 288 : si la règle fait 100 mm, l'écart est de 96 mm.
const drawing=page=>page.evaluate(()=>{
  const c=document.createElement('canvas'),pen=c.getContext('2d');c.width=500;c.height=240;pen.fillStyle='#efece7';pen.fillRect(0,0,500,240);
  pen.fillStyle='#1b3251';for(const x of [100,388]){pen.beginPath();pen.arc(x,153,13,0,Math.PI*2);pen.fill()}
  pen.fillStyle='#663717';pen.fillRect(100,50,300,4);return c.toDataURL().split(',')[1];
});

await journey({accounts:['telephone@exemple.fr','ordinateur@exemple.fr'],vars:{BREVO_API_KEY:'essai',EMAIL_EXPEDITEUR:'essai@exemple.fr'}},async site=>{
  const {check,sqlite}=site;
  await Promise.all(['telephone','ordinateur'].map(async size=>{
    const email=size+'@exemple.fr',about=size+' : ',{page,open,capture}=await site.visitor(email,{size,name:'modeles'}),main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)');
    const says=async(place=dialog)=>(await place.innerText()).replace(/\s+/g,' '),button=name=>dialog.getByRole('button',{name,exact:true}),press=name=>button(name).click(),box=name=>dialog.getByLabel(name,{exact:true}),shut=()=>dialog.locator('.sheet-head').getByRole('button',{name:'Fermer'}).click();
    const fits=async label=>{if(size!=='telephone')return;const wrong=await spill(page);check(!wrong.length,about+label+' tient sur un petit téléphone'+(wrong.length?' : '+wrong.join(', '):''));await page.setViewportSize({width:390,height:844})};
    const kept=kind=>sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind=? AND a.email=?").all(kind,email).map(row=>JSON.parse(row.payload));
    await startCompany(site,page,{trade:'Dépanneur informatique'});await turnOn(page,'templates');
    const who=customer({phone:'06 00 00 00 01'}),past=[1,2,3].map(n=>job(who,'Diagnostic PC',{date:dayOf(-n*20),state:'fini',minutes:45,work:'État : réponse privée'}));
    await put(page,who,...past);await page.reload();await open('Modèles');await main.getByText('Aucun modèle pour l’instant').waitFor();await capture('page');await fits('la page');
    const picture={name:'mesure.png',mimeType:'image/png',buffer:Buffer.from(await drawing(page),'base64')},sent=[];page.on('request',r=>{if(r.method()==='POST')sent.push(new URL(r.url()).pathname)});

    // Une phrase suffit pour faire un modèle. Ce qui y est écrit ensuite ne part pas.
    await main.getByRole('button',{name:'Modèle',exact:true}).click();await box('Nom du modèle').fill('Accueil PC');await box('Ce que tu veux noter, une ligne par case').fill('Noter le modèle, son état, les accessoires et prendre une photo');await fits('le formulaire');await press('Enregistrer');
    await box('Accessoires').waitFor();sent.length=0;await box('État').fill('Boîtier rayé');await box('Accessoires').fill('Chargeur');await dialog.locator('input[type=file]').setInputFiles(picture);await dialog.locator('.form figure img').waitFor();await capture('a-remplir');await fits('la fiche à remplir');
    await page.emulateMedia({media:'print'});const paper=await dialog.evaluate(d=>[...d.querySelectorAll('.sheet-body>*')].filter(e=>e.checkVisibility()).map(e=>e.className+' '+e.innerText+' '+e.querySelectorAll('img').length)),[sheet='']=paper;await page.emulateMedia({media:'screen'});
    check(paper.length===1&&/filled-sheet/.test(sheet)&&/Martin/.test(sheet)&&/Boîtier rayé/.test(sheet)&&/ 1$/.test(sheet)&&!/Modèle\s*:/.test(sheet),about+'seules les réponses et la photo s’impriment');
    check(!sent.length,about+'rien n’est parti pendant la saisie'+(sent.length?' : '+sent.join(', '):''));
    await press('Préparer une intervention');const report=await dialog.getByRole('textbox',{name:/^Compte rendu/}).inputValue();check(await box('Intitulé').inputValue()==='Accueil PC'&&report==='État\u00a0: Boîtier rayé\nAccessoires\u00a0: Chargeur',about+'le travail préparé reprend l’intitulé et les réponses : '+report);
    await shut();await press('Abandonner');check(kept('visit').length===3&&!JSON.stringify(kept('template')).includes('Boîtier'),about+'le modèle ne garde aucune réponse');

    // Ce qui revient souvent se propose, sans rien reprendre des réponses.
    await main.getByRole('button',{name:/Diagnostic PC/}).click();const proposed=await dialog.getByRole('textbox',{name:/^Ce que tu veux noter/}).inputValue();check(proposed==='État'&&await box('Durée prévue (minutes)').inputValue()==='45',about+'une habitude donne un modèle, sans la réponse : '+proposed);
    await press('Enregistrer');await dialog.getByRole('heading',{name:'Diagnostic PC'}).waitFor();await shut();await main.getByText('Ce que tu fais souvent').waitFor({state:'detached'});

    // Une consigne se vérifie sur les travaux passés, puis s'affiche au bon moment.
    await main.getByRole('button',{name:'Vérification',exact:true}).click();await box('Consigne').fill('Prendre le bon connecteur');await box('Mot de l’intitulé').fill('pc');await press('Enregistrer');await dialog.getByText('Elle se serait montrée pour 3 interventions terminées sur 3.').waitFor();await fits('une vérification');await shut();
    const today=job(who,'Réparation PC',{time:'23:00'}),other=job(who,'Installer un écran',{date:dayOf(1)});await put(page,today,other);await page.reload();await main.getByText('Prendre le bon connecteur').waitFor();await capture('accueil');await fits('l’accueil avec une consigne');
    await open('Planning');await main.getByRole('button',{name:/Réparation PC/}).first().click();await dialog.getByText('Prendre le bon connecteur').waitFor();await shut();

    // Une pièce se retrouve au mètre, puis sur une photo, sans qu'elle parte.
    await open('Modèles');await main.getByRole('button',{name:'Pièce repérée',exact:true}).click();await box('Nom ou référence').fill('Poignée essai');await box('Écart entre les fixations (mm)').fill('96');await press('Enregistrer');await dialog.getByRole('heading',{name:'Poignée essai'}).waitFor();await shut();
    sent.length=0;await main.getByRole('button',{name:'Retrouver une pièce'}).click();await press('Au mètre');await box('Écart mesuré (mm)').fill('96,5');await dialog.getByRole('button',{name:/Poignée essai.*à 0,5 mm/}).waitFor();await capture('au-metre');await fits('la mesure au mètre');
    await box('Différence acceptée (mm)').fill('0');await dialog.getByText('Aucune de tes pièces n’est assez proche.').waitFor();await box('Différence acceptée (mm)').fill('1');
    await press('Sur une photo');await box('Longueur connue sur la photo (mm)').fill('100');await dialog.locator('input[type=file]').setInputFiles(picture);const shot=dialog.getByRole('button',{name:/^Photo des fixations/}),image=shot.locator('img');await image.evaluate(i=>i.decode());
    const {width,height}=await image.boundingBox(),touch=(x,y)=>shot.click({position:{x:x*width/500,y:y*height/240}});
    await touch(100,52);await touch(200,52);await press('Enlever le dernier point');check(await shot.locator('circle').count()===1,about+'un point mal placé s’enlève');
    for(const [x,y] of [[400,52],[100,153],[388,153]])await touch(x,y);await dialog.getByRole('button',{name:/Poignée essai/}).waitFor();const gap=Number((await says()).match(/Écart estimé : ([\d,]+)/)[1].replace(',','.'));
    check(Math.abs(gap-96)<=1,about+'la photo donne l’écart au millimètre : '+gap);await capture('sur-photo');await fits('la mesure sur une photo');
    const [file]=await Promise.all([page.waitForEvent('download'),press('Gabarit à imprimer')]);check(/^gabarit-[\d,]+-mm\.svg$/.test(file.suggestedFilename()),about+'le gabarit se télécharge');check(!sent.length,about+'la photo ne part pas'+(sent.length?' : '+sent.join(', '):''));await shut();

    // Un appel raté : le message est prêt, et donne la page en ligne quand il y en a une.
    const missed=async number=>{await page.getByRole('button',{name:'Ajouter',exact:true}).first().click();await press('Appel raté');await caller().fill(number)},caller=()=>dialog.getByRole('textbox',{name:/^Numéro qui t’a appelé/}),words=()=>dialog.getByRole('textbox',{name:/^Message/});
    await missed('06 12');check(!await button('Copier').count(),about+'un numéro incomplet ne prépare rien');await caller().fill('06 12 34 56 78');const plain=await words().inputValue();check(/Je vous rappelle/.test(plain)&&!/http/.test(plain),about+'sans page en ligne, le message n’en invente pas');
    check(/^sms:0612345678\?&body=Bonjour/.test(await dialog.getByRole('link',{name:'Ouvrir un SMS'}).getAttribute('href')),about+'le SMS est pour le bon numéro');await fits('l’appel raté');await capture('appel');await shut();if(await button('Abandonner').count())await press('Abandonner');
    await turnOn(page,'card');const {company}=await page.evaluate(async()=>(await fetch('/api/records')).json()),slug='essai-'+size;check((await post(page,'/api/company',{company:{...company,phone:'0389000000',site:{...company.site,slug}}})).status===200&&(await post(page,'/api/site',{action:'publish',site:false,card:true})).status===200,about+'la carte est en ligne');
    await page.reload();await main.waitFor();await missed('06 00 00 00 01');await dialog.getByText('Déjà dans tes clients').waitFor();await dialog.getByText('Camille Durand').waitFor();const linked=await words().inputValue();check(linked.includes('/demande?a='+slug),about+'le message donne la page où laisser une demande');
    const guest=await site.visitor(null,{size,name:'appelant-'+size}),door=guest.page;await newPlace(door);await human(door,sqlite);await door.goto(linked.match(/https?:\S+/)[0]);await door.getByRole('button',{name:'Envoyer ma demande'}).waitFor();await guest.capture('demande',{fullPage:true});check(true,about+'ce lien ouvre le formulaire, sans compte');
  }));
});
