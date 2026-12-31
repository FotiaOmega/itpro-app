// Le site, la carte et ce qui en vient : préparer, publier, visiter sans compte, demander, réserver, passer un chantier, donner son avis, s'absenter.
import {leadRequest} from '../../lib/lead-service.ts';
import {asD1} from '../support/base.mjs';
import {jpeg} from '../support/image.mjs';
import {audit,customer,dayOf,job,journey,legal,newPlace,post,put,snap,spill,startCompany,turnOn,until} from './outils.mjs';

await journey({photos:true,accounts:['patron-a@exemple.fr','patron-b@exemple.fr'],vars:{BREVO_API_KEY:'essai',EMAIL_EXPEDITEUR:'essai@exemple.fr'}},async site=>{
  const {check,sqlite}=site;
  // Le contrôle anti-robot a besoin de Cloudflare et de vraies clés : ici, le même service du projet répond sur la même base, et dit « ce n'est pas un robot ».
  // Tout le reste (les pages, les photos, les autres demandes) passe par le vrai serveur.
  const human=page=>page.route('**/api/public*',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.searchParams.has('t')||url.searchParams.has('photo'))return route.fallback();
    const body=request.postData(),answer=await leadRequest(new Request(url,{method:request.method(),headers:{'Sec-Fetch-Site':'same-origin','Content-Type':'application/json',Origin:url.origin,'X-App-Request':'manager'},...(body&&{body})}),asD1(sqlite),{guard:{site:'',human:async()=>true},post:null,store:{},background:()=>{}});
    return route.fulfill({status:answer.status,contentType:'application/json',body:await answer.text()});
  });
  // L'artisan est sur l'ordinateur et ses visiteurs au téléphone, puis l'inverse.
  await Promise.all([['ordinateur','telephone','a'],['telephone','ordinateur','b']].map(async([size,other,letter])=>{
    const about=letter+' : ',email='patron-'+letter+'@exemple.fr',boss=await site.visitor(email,{size,name:'site-'+letter}),{page}=boss,main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)');
    const says=async place=>(await place.innerText()).replace(/\s+/g,' '),press=name=>dialog.getByRole('button',{name,exact:true}).click(),shut=async()=>{while(await dialog.count()){await page.keyboard.press('Escape');await page.waitForTimeout(250)}};
    const fits=async(page,label)=>{const back=page.viewportSize(),wrong=await spill(page);await page.setViewportSize(back);check(!wrong.length,about+label+' tient à l’écran'+(wrong.length?' : '+wrong.join(', '):''));const faults=[];await audit(page,faults,label);check(!faults.length,about+label+' : rien à redire pour l’accessibilité'+(faults.length?' : '+faults.join(' | '):''))};
    const kept=kind=>sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind=? AND a.email=? ORDER BY r.rowid").all(kind,email).map(row=>JSON.parse(row.payload));
    const again=async()=>{await page.reload();await main.waitFor()},slug='martin-plomberie-'+letter;
    await startCompany(site,page,{trade:'Plombier'});await turnOn(page,'site','card','network');if((await post(page,'/api/records',{billing:{action:'seller',value:{...legal,mediator:'CM2C, 49 rue de Ponthieu, 75008 Paris'}}})).status!==200)throw Error('Identité légale refusée');
    const who=customer({phone:'06 00 00 00 01',notes:'NOTE SECRÈTE'}),work=job(who,'Refaire la salle de bain',{state:'fini',work:'Douche posée.',date:dayOf(-2)});await put(page,who,work);await snap(page,work.id,'before');await snap(page,work.id,'after');await again();

    // Ce qui manque se voit, puis se remplit.
    await boss.open('Site internet');await main.getByText('Pas en ligne').waitFor();check(await main.getByRole('button',{name:'Publier mon site'}).isDisabled(),about+'sans adresse ni téléphone, rien ne se publie');await boss.capture('page-vide',{fullPage:true});await fits(page,'la page du site');
    const {company}=await page.evaluate(async()=>(await fetch('/api/records')).json());
    if((await post(page,'/api/company',{company:{...company,phone:'06 11 22 33 44',email:'contact@martin.fr',address:'1 rue de l’Essai\n68000 Colmar',services:company.services.map((s,i)=>({...s,price:i?s.price:9000}))}})).status!==200)throw Error('Profil refusé');await again();await boss.open('Site internet');
    await main.getByRole('button',{name:'Adresse et présentation'}).click();await dialog.getByLabel('Adresse du site').fill('Martin Plomberie '+letter.toUpperCase());check(await dialog.getByLabel('Adresse du site').inputValue()===slug,about+'l’adresse s’écrit toute seule sans accents ni espaces');
    await dialog.getByLabel('Présentation').fill('Je dépanne et j’installe depuis 2009. Je préviens avant d’arriver, et je laisse la pièce propre.');await boss.capture('presentation');await fits(page,'la présentation');await press('Enregistrer');await dialog.waitFor({state:'detached'});
    await main.getByRole('button',{name:'Modèle et contenu'}).click();await boss.capture('modele');await fits(page,'le modèle');await dialog.getByRole('radio',{name:/Devanture/}).check();await dialog.getByLabel('Mon adresse').check();await press('Enregistrer');await dialog.waitFor({state:'detached'});
    await main.getByRole('button',{name:'Horaires et réservation'}).click();await dialog.getByLabel('Laisser les clients choisir un créneau sur le site').check();await dialog.getByLabel('samedi, ouverture').fill('09:00');await press('Enregistrer');await dialog.getByRole('alert').filter({hasText:'samedi'}).waitFor();
    await dialog.getByLabel('samedi, fermeture').first().fill('12:00');await boss.capture('horaires',{fullPage:true});await fits(page,'les horaires');await press('Enregistrer');await dialog.waitFor({state:'detached'});
    await main.getByRole('button',{name:'Communes'}).click();await dialog.getByRole('textbox').fill('Colmar\nWintzenheim\nTurckheim');await press('Enregistrer');await dialog.waitFor({state:'detached'});
    await main.getByRole('button',{name:'Tarifs'}).click();await dialog.getByLabel('Une heure de main-d’œuvre, TTC (€)').fill('55');await dialog.getByLabel('Déplacement').fill('35 € à moins de 20 km');await dialog.getByLabel('Ton devis').selectOption('free');await boss.capture('tarifs');await fits(page,'les tarifs');await press('Enregistrer');await dialog.waitFor({state:'detached'});

    // Le montage avant et après, fait sur l'appareil, puis montré sur le site.
    await boss.open('Planning');const openJob=async()=>{await boss.open('Clients');await main.getByRole('button',{name:/Camille Durand/}).first().click();await dialog.getByRole('button',{name:/Refaire la salle de bain/}).first().click();await dialog.getByRole('button',{name:'Montage avant et après'}).waitFor()};
    await openJob();await press('Montage avant et après');const pick=async side=>dialog.locator('.promo-pair>div').nth(side).locator('.photo-grid button').first().click();await pick(0);await pick(1);await dialog.locator('canvas').waitFor();
    await dialog.locator('.promo-shot').first().click({position:{x:40,y:40}});check(await dialog.locator('.promo-shot').first().locator('i').count()===1,about+'un toucher pose une zone cachée');await boss.capture('montage',{fullPage:true});await fits(page,'le montage');
    check(await dialog.getByRole('button',{name:'Enregistrer l’image'}).isDisabled(),about+'rien ne sort sans l’accord du client');await dialog.getByLabel(/Mon client est d’accord/).check();const [picture]=await Promise.all([page.waitForEvent('download'),press('Enregistrer l’image')]);check(/^avant-apres-.*\.jpg$/.test(picture.suggestedFilename()),about+'l’image s’enregistre');
    const photos=()=>kept('photo').length,before=photos();await press('Ranger sur la fiche, pour mon site');await until(()=>photos()>before,'photo rangée');await shut();await again();
    await boss.open('Site internet');await main.getByRole('button',{name:'Photos avant et après'}).click();await dialog.locator('.photo-grid button').first().click();await dialog.getByText('Montrée').waitFor();await boss.capture('galerie');await fits(page,'la galerie');await press('Enregistrer');await dialog.waitFor({state:'detached'});
    await main.getByRole('button',{name:'Voir l’aperçu'}).click();await dialog.locator('.site').first().waitFor();check(!/NOTE SECRÈTE|Camille/.test(await says(dialog)),about+'l’aperçu ne montre rien d’un client');await boss.capture('apercu');await shut();
    // Publier.
    const outside=await site.visitor(null,{size:other,name:'visiteur-'+letter,expected:/status of (404|503)/}),v=outside.page;await newPlace(v);await human(v);
    check((await v.goto(site.base+'/s/'+slug)).status()===404,about+'avant « Publier », l’adresse ne montre rien');await main.getByRole('button',{name:'Publier mon site'}).click();await main.getByText('C’est en ligne.').waitFor();await boss.capture('en-ligne',{fullPage:true});

    // La page, vue par quelqu'un qui n'a pas de compte.
    const shown=await v.goto(site.base+'/s/'+slug);check(shown.status()===200,about+'le site s’ouvre');const text=await says(v.locator('body'));
    for(const part of ['Plombier à Colmar','06 11 22 33 44','Wintzenheim','55 € TTC','Gratuit','SIREN','CM2C'])check(text.includes(part),about+'le site montre « '+part+' »');
    check(await v.locator('script:not([type="application/ld+json"])').count()===0,about+'la page n’a aucun script');check((await v.context().cookies()).length===0,about+'aucun cookie');
    check(await v.evaluate(()=>document.fonts.ready.then(()=>[...document.fonts].some(f=>f.status==='loaded'))),about+'sa police se charge');const wide=await v.evaluate(()=>document.documentElement.scrollWidth-innerWidth);check(wide<=1,about+'rien ne dépasse sur le côté');
    await v.locator('img').last().evaluate(async img=>{img.scrollIntoView();await img.decode()});check(true,about+'la photo choisie s’affiche');await v.evaluate(()=>scrollTo(0,0));await outside.capture('site',{fullPage:true});{const faults=[];await audit(v,faults,'le site');check(!faults.length,about+'le site : rien à redire pour l’accessibilité'+(faults.length?' : '+faults.join(' | '):''))}
    const {headers}={headers:shown.headers()};check(/noindex/.test(headers['x-robots-tag']??''),about+'cette adresse d’essai reste hors des moteurs de recherche');check(/default-src 'none'/.test(headers['content-security-policy']),about+'la page n’a droit qu’au nécessaire');

    // Une demande avec une photo, puis un créneau.
    await v.getByRole('link',{name:/Demander un devis/}).first().click();const door=v.getByRole('main');await v.getByRole('heading',{name:/Demander un devis à Martin Plomberie/}).waitFor();await door.getByLabel('Votre nom').fill('Zoé Klein');await door.getByLabel('Ce qu’il vous faut').fill('Une fuite sous l’évier\nElle coule depuis hier');
    await door.getByRole('button',{name:'Envoyer ma demande'}).click();await door.getByRole('alert').filter({hasText:'téléphone ou un e-mail'}).waitFor();await door.getByLabel('Téléphone').fill('06 22 33 44 55');await door.getByText('Ajouter un jour ou une photo').click();
    await door.locator('input[type=file]').setInputFiles({name:'fuite.jpg',mimeType:'image/jpeg',buffer:jpeg});await door.locator('.photo-grid img').waitFor();await outside.capture('demande',{fullPage:true});await fits(v,'la demande');
    await door.getByRole('button',{name:'Envoyer ma demande'}).click();await v.getByRole('heading',{name:'Votre demande est partie'}).waitFor();check(!/photo n’a pas pu/.test(await says(door)),about+'la photo est partie avec la demande');await outside.capture('partie');
    await v.goto(site.base+'/s/'+slug);await v.getByRole('link',{name:/Réserver|créneau/}).first().click();await door.locator('.guest-hours button').first().click();await door.getByLabel('Votre nom').fill('Yves Roth');await door.getByLabel('E-mail').fill('yves@exemple.fr');await outside.capture('creneau',{fullPage:true});await fits(v,'le créneau');
    await door.getByRole('button',{name:'Réserver ce créneau'}).click();await door.getByText(/vous est réservé/).waitFor();check(kept('ask')[1].hour!==''&&!kept('visit').some(x=>x.label.includes('Yves')),about+'le créneau est retenu, et l’artisan confirme');

    // L'artisan trouve les deux sur son accueil, avec la photo, et prépare un devis déjà nommé.
    await again();await boss.open('Accueil');await main.getByText(/Zoé Klein/).first().waitFor();await boss.capture('accueil');await main.getByRole('button',{name:/Zoé Klein/}).first().click();await dialog.locator('.photo-grid img').first().evaluate(img=>img.decode());await boss.capture('fil');await fits(page,'la demande reçue');
    await press('Préparer un devis');await dialog.getByLabel(/Objet/).first().waitFor();check(await dialog.getByLabel(/Objet/).first().inputValue()==='Une fuite sous l’évier',about+'le devis reprend la première ligne de la demande');await shut();
    // Trop de travail : le chantier passe à un confrère, avec sa photo, une fois le client d'accord.
    await boss.open('Entraide');await boss.capture('entraide');await fits(page,'l’entraide');await main.getByRole('button',{name:'Confrère',exact:true}).click();await dialog.getByLabel(/Nom/).first().fill('Élec Horizon');await dialog.getByLabel('Métier').fill('Électricien');await press('Enregistrer');await shut();
    await boss.open('Accueil');await main.getByRole('button',{name:/Zoé Klein/}).first().click();await press('Passer à un confrère');await dialog.getByLabel('À quel confrère').selectOption({label:'Élec Horizon, Électricien'});check(await dialog.getByRole('button',{name:'Préparer le lien'}).isDisabled(),about+'sans l’accord du client, aucun lien');
    await dialog.getByLabel(/Mon client est d’accord/).check();await boss.capture('passer');await fits(page,'passer un chantier');await press('Préparer le lien');const message=await dialog.getByLabel('Message').inputValue(),link=message.match(/http\S+\/entraide#[\w-]{32}/)?.[0];check(!!link&&!/Zoé|Klein|06 22/.test(message),about+'le message ne dit ni le nom ni le téléphone');await shut();
    const mate=await site.visitor(null,{size:other,name:'confrere-'+letter,expected:/status of (401|404)/}),m=mate.page;await newPlace(m);await m.goto(link);await m.getByRole('heading',{name:/vous propose un chantier/}).waitFor();await m.locator('.photo-grid img').first().evaluate(img=>img.decode());check(!/Zoé|06 22/.test(await says(m.locator('body'))),about+'le confrère voit la photo et le besoin, pas le client');await mate.capture('chantier');await fits(m,'le chantier proposé');
    await m.getByRole('button',{name:'Je prends ce chantier'}).click();await m.getByText('Zoé Klein').waitFor();check(/06 ?22 ?33 ?44 ?55/.test(await says(m.locator('body'))),about+'il prend le chantier : le téléphone s’affiche');await mate.capture('pris');await fits(m,'le chantier pris');

    // L'avis : par lien, publié tel quel, avec la réponse.
    await openJob();await press('Demander un avis');await dialog.getByRole('button',{name:'Préparer le lien'}).waitFor();await boss.capture('avis');await fits(page,'demander un avis');await press('Préparer le lien');const invite=(await dialog.getByLabel('Message').inputValue()).match(/http\S+\/avis#[\w-]{32}/)?.[0];check(!!invite,about+'le lien pour l’avis est prêt');await shut();
    await v.goto(invite);await v.getByRole('heading',{name:/Votre avis sur Martin Plomberie/}).waitFor();await v.getByRole('radio',{name:'4 sur 5'}).check({force:true});await v.getByLabel('Votre avis (facultatif)').fill('Propre et à l’heure. Un peu cher.');await v.getByLabel('Le nom affiché avec votre avis').fill('Camille D.');await outside.capture('avis');await fits(v,'le formulaire d’avis');
    await v.getByRole('button',{name:'Publier mon avis'}).click();await v.getByText('Merci, votre avis est publié.').waitFor();await again();await boss.open('Site internet');await main.getByRole('button',{name:/Camille D\./}).first().click();await dialog.getByLabel('Ta réponse, visible sur ton site').fill('Merci Camille.');await press('Enregistrer ma réponse');await boss.capture('reponse');await fits(page,'l’avis reçu');await shut();
    await v.goto(site.base+'/s/'+slug);check(/Un peu cher\./.test(await says(v.locator('body')))&&/Merci Camille\./.test(await says(v.locator('body'))),about+'l’avis et la réponse sont sur le site, sans republier');

    // La carte : un code à scanner, une page, un contact à enregistrer.
    await boss.open('Carte de visite');await main.getByRole('button',{name:'Mettre ma carte en ligne'}).click();await main.getByRole('img',{name:/QR code/}).waitFor();await until(()=>main.getByRole('img',{name:/QR code/}).evaluate(img=>img.naturalWidth>1),'QR code');await boss.capture('carte',{fullPage:true});await fits(page,'la carte');
    await main.getByRole('button',{name:'Imprimer des cartes'}).click();await dialog.locator('.card-paper').first().waitFor();await boss.capture('planche');await fits(page,'la planche');await shut();
    const card=await v.goto(site.base+'/c/'+slug);check(card.status()===200,about+'la carte s’ouvre');await outside.capture('carte',{fullPage:true});{const faults=[];await audit(v,faults,'la carte');check(!faults.length,about+'la carte : rien à redire pour l’accessibilité'+(faults.length?' : '+faults.join(' | '):''))}
    const answer=await fetch(site.base+'/c/'+slug+'.vcf'),vcf={type:answer.headers.get('Content-Type'),text:await answer.text()};check(/vcard/.test(vcf.type)&&/0611223344/.test(vcf.text),about+'le contact s’enregistre dans le téléphone');

    // Une absence : elle se voit partout sans republier, et les demandes attendent.
    await main.getByRole('button',{name:'Je m’absente, ou mon carnet est plein'}).click();await dialog.getByRole('button',{name:'Une semaine'}).click();await dialog.getByLabel('Un mot (facultatif)').fill('Congés.');await boss.capture('absence');await fits(page,'l’absence');await press('Annoncer mon absence');await dialog.waitFor({state:'detached'});
    await v.goto(site.base+'/s/'+slug);check(/De retour le/.test(await says(v.locator('body'))),about+'le site dit la date du retour');await outside.capture('absent');await v.goto(site.base+'/demande?a='+slug+'&de=carte');await door.getByLabel('Votre nom').fill('Paul Weber');await door.getByLabel('Téléphone').fill('06 77 88 99 00');await door.getByLabel('Ce qu’il vous faut').fill('Changer un robinet');await door.getByRole('button',{name:'Envoyer ma demande'}).click();await door.getByText(/liste d’attente/).waitFor();check(kept('ask').at(-1).wait===true&&kept('ask').at(-1).via==='carte',about+'la demande attend, et dit qu’elle vient de la carte');
    await again();await boss.open('Accueil');await main.getByRole('button',{name:/Liste d’attente/}).waitFor();check(!/Paul Weber/.test(await says(main.locator('.today-panel'))),about+'pendant l’absence, l’accueil ne montre qu’une ligne');await boss.capture('liste-attente');await fits(page,'l’accueil pendant l’absence');

    // Fermer le site : l'adresse ne répond plus, la carte reste.
    await boss.open('Site internet');await main.getByRole('button',{name:'Fermer mon site'}).click();await main.getByRole('button',{name:'Fermer',exact:true}).click();await main.getByText('Ton site n’est plus en ligne.').waitFor();check((await v.goto(site.base+'/s/'+slug)).status()===404,about+'l’adresse est fermée');check((await v.goto(site.base+'/c/'+slug)).status()===200,about+'la carte reste ouverte');
  }));
});
