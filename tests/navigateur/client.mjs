// L'espace client : faire signer un devis à distance, le lire et le signer au téléphone, suivre le chantier, écrire, payer, puis renoncer en ligne.
import {createHash} from 'node:crypto';
import {newCompany} from '../../app/company.ts';
import {newQuote} from '../../app/quotes.ts';
import {audit,customer,dayOf,job,journey,legal,newPlace,post,put,sign,snap,spill,startCompany,turnOn,until} from './outils.mjs';

const digest=text=>createHash('sha256').update(text).digest('hex');
await journey({photos:true,accounts:['patron-a@exemple.fr','patron-b@exemple.fr'],vars:{BREVO_API_KEY:'essai',EMAIL_EXPEDITEUR:'essai@exemple.fr'}},async site=>{
  const {check,sqlite}=site;
  // Aucun e-mail ne part d'un essai : le code est remplacé dans la base par un code connu, pour le navigateur qui l'attend.
  const code=async(context,digits='24681357')=>{
    const {value}=(await context.cookies(site.base.replace('http:','https:'))).find(c=>c.name==='__Host-client-code');
    if(!sqlite.prepare('UPDATE guests SET proof=? WHERE id=?').run(digest(value+':'+digits),digest(value)).changes)throw Error('Aucun code en attente');
    return digits;
  };
  // L'artisan est sur l'ordinateur et son client au téléphone, puis l'inverse.
  await Promise.all([['ordinateur','telephone','a'],['telephone','ordinateur','b']].map(async([size,other,letter])=>{
    const about=letter+' : ',boss=await site.visitor('patron-'+letter+'@exemple.fr',{size,name:'artisan-'+letter}),{page}=boss,main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)');
    const says=async place=>(await place.innerText()).replace(/\s+/g,' '),press=name=>dialog.getByRole('button',{name,exact:true}).click(),shut=async()=>{while(await dialog.count()){await page.keyboard.press('Escape');await page.waitForTimeout(250)}};
    const fits=async(page,label)=>{const back=page.viewportSize(),wrong=await spill(page);await page.setViewportSize(back);check(!wrong.length,about+label+' tient à l’écran'+(wrong.length?' : '+wrong.join(', '):''));const faults=[];await audit(page,faults,label);check(!faults.length,about+label+' se lit à voix haute'+(faults.length?' : '+faults.join(' ; '):''))};
    const kept=kind=>sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind=? AND a.email=?").all(kind,'patron-'+letter+'@exemple.fr').map(row=>JSON.parse(row.payload));
    await startCompany(site,page,{trade:'Plombier'});await turnOn(page,'portal');if((await post(page,'/api/records',{billing:{action:'seller',value:legal}})).status!==200)throw Error('Identité légale refusée');
    const who=customer({email:'camille@exemple.fr',notes:'NOTE SECRÈTE'}),work=job(who,'Refaire la salle de bain',{state:'actif',price:0});
    const quote={...newQuote({...newCompany(),trade:'plombier'},dayOf(0),who.id,legal),label:'Chauffe-eau de 200 litres',lines:[{label:'Chauffe-eau 200 L',qty:1,unit:120000,rate:0},{label:'Pose',qty:3,unit:6000,rate:0}],deposit:30,withdrawal:'services'};
    await put(page,who,work);const saved=await post(page,'/api/records',{row:quote,remove:false});if(saved.status!==200)throw Error('Devis refusé : '+saved.message);
    await snap(page,work.id,'during');await page.reload();await main.waitFor();
    // Sa couleur, puis une nouvelle du chantier avec une photo.
    await boss.open('Espace client');await main.getByRole('heading',{name:'Qui a un accès'}).waitFor();await boss.capture('espace-vide');await fits(page,'la page vide');
    await main.getByRole('button',{name:'Ma couleur'}).click();await dialog.getByRole('radio',{name:'Bleu océan'}).check();await boss.capture('couleur');await fits(page,'la couleur');await press('Enregistrer');await dialog.waitFor({state:'detached'});
    await boss.open('Planning');await main.getByRole('button',{name:/Refaire la salle de bain/}).first().click();await dialog.getByRole('button',{name:'Donner des nouvelles'}).click();
    await dialog.getByLabel('Où en est le chantier').fill('La dalle est coulée. Elle sèche jusqu’à jeudi.');await dialog.locator('.photo-grid button').first().click();await dialog.getByText('Montrée').waitFor();await boss.capture('nouvelle');await fits(page,'la nouvelle du chantier');
    await dialog.getByLabel('Prévenir mon client par e-mail').uncheck();await press('Publier dans son espace');await dialog.getByText('Nouvelles du chantier · 1').waitFor();check(kept('feed')[0].shots.length===1,about+'la nouvelle garde sa photo');await shut();
    // Le devis à signer : le lien se prépare, et rien ne part tout seul.
    await boss.open('Devis');await main.getByRole('button',{name:/Chauffe-eau de 200 litres/}).first().click();await press('Faire signer à distance');await dialog.getByRole('button',{name:'Préparer le lien'}).waitFor();await boss.capture('acces');await fits(page,'l’accès');
    await press('Voir ce qu’il voit');await dialog.getByText('Aperçu').first().waitFor();check(!/NOTE SECRÈTE/.test(await says(dialog)),about+'l’aperçu ne montre aucune note interne');await boss.capture('apercu');await fits(page,'l’aperçu');await dialog.getByRole('button',{name:/Retour/}).first().click();await shut();
    await main.getByRole('button',{name:/Chauffe-eau de 200 litres/}).first().click();await press('Faire signer à distance');await press('Préparer le lien');await dialog.getByLabel('Message').waitFor();
    const message=await dialog.getByLabel('Message').inputValue(),link=message.match(/http\S+\/client#[\w-]{32}/)?.[0];check(!!link,about+'le message contient le lien');await boss.capture('lien');await fits(page,'le message prêt');await shut();
    // Le client, sans compte : un lien, un code, son espace.
    const guest=await site.visitor(null,{size:other,name:'cliente-'+letter,expected:/status of (404|503)/}),g=guest.page,home=g.getByRole('main');await newPlace(g);
    await g.goto(link);await g.getByRole('heading',{name:/Votre espace chez Martin Plomberie/}).waitFor();check(!/Camille|Chauffe/.test(await says(g.locator('body'))),about+'avant le code, rien de la cliente ne s’affiche');await guest.capture('porte');await fits(g,'la porte');
    await g.getByRole('button',{name:'Recevoir mon code'}).click();await g.getByLabel('Code à 8 chiffres').fill('00000000');await g.getByRole('button',{name:'Ouvrir mon espace'}).click();await g.getByRole('alert').filter({hasText:'Code incorrect'}).waitFor();
    await g.getByLabel('Code à 8 chiffres').fill(await code(guest.context));await g.getByRole('button',{name:'Ouvrir mon espace'}).click();await g.getByRole('heading',{name:'Bonjour Camille Durand'}).waitFor();
    check(!g.url().includes('#'),about+'le secret quitte la barre d’adresse');const all=await says(home);check(!/NOTE SECRÈTE/.test(all)&&/La dalle est coulée/.test(all),about+'elle lit la nouvelle, jamais la note');
    await home.locator('.guest-feed img').first().evaluate(async img=>{img.scrollIntoView();await img.decode()});check(true,about+'la photo du chantier s’affiche');await guest.capture('accueil',{fullPage:true});await fits(g,'son espace');
    check(await home.locator('.btn.primary').first().evaluate(el=>getComputedStyle(el).backgroundColor)==='rgb(11, 90, 134)',about+'ses boutons ont la couleur choisie par l’artisan');
    // Lire, puis signer.
    await home.getByRole('button',{name:/Chauffe-eau de 200 litres/}).first().click();await g.getByRole('heading',{name:'Signer ce devis'}).waitFor();await guest.capture('devis',{fullPage:true});await fits(g,'le devis');
    const order=home.getByRole('button',{name:'Signer et commander, avec obligation de paiement'});await order.click();await home.getByRole('alert').waitFor();check(kept('quote')[0].accepted==='',about+'rien ne part sans signature');
    // Le bouton « Retour » du téléphone ferme le devis, pas la page.
    await g.goBack();await g.getByRole('heading',{name:'Bonjour Camille Durand'}).waitFor();await home.getByRole('button',{name:/Chauffe-eau de 200 litres/}).first().click();
    // Une demi-heure plus tard, il faut un nouveau code. La signature déjà tracée n'est pas perdue.
    sqlite.prepare("UPDATE guests SET checked=checked-2000000 WHERE checked IS NOT NULL AND company=(SELECT m.company FROM members m JOIN accounts a ON a.id=m.account WHERE a.email=?)").run('patron-'+letter+'@exemple.fr');sqlite.prepare("DELETE FROM limits WHERE id LIKE 'code-client%'").run();
    await sign(g,home);await order.click();await home.getByText('confirmez que c’est bien vous').waitFor().catch(async e=>{await guest.capture('bloque',{fullPage:true});throw e});await guest.capture('nouveau-code');await home.getByLabel('Code à 8 chiffres').fill(await code(guest.context,'13572468'));await home.getByRole('button',{name:'Confirmer',exact:true}).click();
    await home.getByText(/^Signé le/).waitFor();const signed=kept('quote')[0];check(signed.accepted===dayOf(0)&&signed.proof?.remote?.to==='camille@exemple.fr'&&signed.signature.length>20,about+'le devis est signé, avec la preuve du code');await guest.capture('signe',{fullPage:true});await fits(g,'le devis signé');
    await home.getByRole('button',{name:'Préparer le PDF'}).click();const [file]=await Promise.all([g.waitForEvent('download'),home.getByRole('link',{name:'Enregistrer le PDF'}).waitFor()]);check(/^Devis-D-\d+\.pdf$/.test(file.suggestedFilename()),about+'elle garde le PDF : '+file.suggestedFilename());
    // Écrire et demander un rendez-vous.
    await home.getByRole('button',{name:'Retour'}).click();await home.getByLabel('Votre message').fill('Le chantier avance bien, merci !');await home.getByRole('button',{name:'Envoyer',exact:true}).click();await home.getByText('C’est envoyé.').waitFor();
    await home.getByRole('button',{name:'Demander un rendez-vous'}).click();await home.getByLabel('Jour souhaité (facultatif)').fill(dayOf(5));await home.getByLabel('Moment').selectOption('am');await home.getByLabel('Pour quoi faire').fill('Un robinet goutte dans la cuisine');await home.getByRole('button',{name:'Envoyer la demande'}).click();await home.getByText('Un robinet goutte dans la cuisine').waitFor();await guest.capture('messages',{fullPage:true});await fits(g,'ses messages');
    // L'artisan voit tout sur son accueil, planifie et répond.
    await page.reload();await main.waitFor();await boss.open('Accueil');await main.getByText('Camille Durand demande un rendez-vous').waitFor();check(/Camille Durand a signé son devis/.test(await says(main)),about+'la signature est sur l’accueil');await boss.capture('accueil');
    await main.getByRole('button',{name:/demande un rendez-vous/}).click();await dialog.getByText('Un robinet goutte dans la cuisine').waitFor();await boss.capture('messages');await fits(page,'la conversation');
    await press('Planifier');check(await dialog.getByLabel('Date',{exact:true}).inputValue()===dayOf(5)&&await dialog.getByLabel('Heure',{exact:true}).inputValue()==='08:00',about+'la fiche s’ouvre au jour et au moment souhaités');await shut();
    await main.getByRole('button',{name:/demande un rendez-vous/}).click();await dialog.getByLabel('Ta réponse').fill('Je passe lundi à 9 h.');await press('Envoyer');await dialog.getByText('Je passe lundi à 9 h.').waitFor();
    // Répondre a déjà traité le message. Restent la signature et le rendez-vous.
    const done=dialog.getByRole('button',{name:'C’est traité'});await until(async()=>await done.count()===2,'deux demandes à traiter');for(const left of [1,0]){await done.first().click();await until(async()=>await done.count()===left,'une demande de moins')}
    await shut();check(!/demande un rendez-vous|a signé son devis/.test(await says(main)),about+'une demande traitée quitte l’accueil');
    // Renoncer en ligne : deux boutons, un accusé de réception, et rien d'annulé à la place de l'artisan.
    await g.reload();await g.getByRole('heading',{name:'Bonjour Camille Durand'}).waitFor();check(/Je passe lundi à 9 h/.test(await says(home)),about+'elle lit la réponse');
    await home.getByRole('button',{name:'Renoncer au contrat ici'}).click();await home.getByRole('button',{name:'Renoncer au contrat ici'}).click();await home.getByRole('heading',{name:'Renoncer à ce contrat'}).waitFor();await guest.capture('renoncer');await fits(g,'la rétractation');
    await home.getByRole('button',{name:'Confirmer la rétractation'}).click();await home.getByText('Votre rétractation est envoyée').waitFor();check(kept('quote')[0].refused===''&&kept('ask').some(a=>a.about==='retractation'),about+'la rétractation est notée, le devis n’est pas touché');
    await page.reload();await main.waitFor();await boss.open('Accueil');await main.getByRole('button',{name:/renonce à un contrat/}).click();await dialog.getByText('Ne commence pas ce travail').waitFor();await boss.capture('retractation');await fits(page,'la rétractation reçue');await shut();
    // Une facture à régler, vue par la cliente.
    const seen=await post(page,'/api/records',{row:{...work,rev:1,state:'fini',price:15000,work:'Salle de bain terminée.'},remove:false});if(seen.status!==200)throw Error('Travail refusé : '+seen.message);
    await g.reload();await g.getByRole('heading',{name:'Bonjour Camille Durand'}).waitFor();check(/Salle de bain terminée/.test(await says(home)),about+'le compte rendu se lit une fois le travail terminé');
    // Couper l'accès ferme son espace tout de suite.
    await boss.open('Espace client');await main.getByRole('button',{name:/Venu le/}).click();await dialog.getByRole('button',{name:'Couper son accès'}).click();await press('Couper');await dialog.getByText('Accès coupé').waitFor();await shut();
    await g.reload();await g.getByRole('heading',{name:'Ouvrez le lien reçu'}).waitFor();check(true,about+'son accès s’arrête tout de suite');await g.goto(link);await g.reload();await g.getByRole('heading',{name:'Ouvrez le lien reçu'}).waitFor();await guest.capture('coupe');
    // Un client sans adresse e-mail : l'artisan lui donne le code de vive voix, jamais dans le message.
    const old=customer({name:'Paul Ancien',email:''});await put(page,old);await page.reload();await main.waitFor();await boss.open('Clients');await main.getByRole('button',{name:/Paul Ancien/}).first().click();await dialog.locator('[data-help="door.open"]').click();await press('Préparer le lien');
    const aloud=await says(dialog.locator('[data-help="door.code"]')),told=aloud.match(/\d[\d ]{7,}\d/)?.[0].replace(/ /g,''),letterOf=await dialog.getByLabel('Message').inputValue(),path=letterOf.match(/http\S+\/client#[\w-]{32}/)?.[0];check(/^\d{8}$/.test(told??'')&&!letterOf.replace(/\D/g,'').includes(told),about+'le code se donne de vive voix, le message ne le contient pas');await boss.capture('code-de-vive-voix');await fits(page,'le code de vive voix');await shut();
    await g.goto('about:blank');await newPlace(g);await g.goto(path);await g.getByLabel('Code à 8 chiffres').fill(told);await g.getByRole('button',{name:'Ouvrir mon espace'}).click();await g.getByRole('heading',{name:'Bonjour Paul Ancien'}).waitFor();check(true,about+'il entre avec ce code, sans e-mail');
  }));
});
