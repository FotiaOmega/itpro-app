// Le diagnostic en vidéo, entre deux vrais navigateurs : l'artisan prépare le lien, le client ouvre sa caméra (simulée), une photo passe d'un appareil à l'autre et se range sur la fiche.
import {newPerson} from '../../app/model.ts';
import {audit,journey,newPlace,put,spill,startCompany,turnOn,until} from './outils.mjs';

await journey({vars:{SIMULATIONS:'visio'},photos:true,cameras:true,accounts:['patron-a@exemple.fr','patron-b@exemple.fr']},async site=>{
  const {check,sqlite}=site;
  for(const [size,letter,other] of [['telephone','a','ordinateur'],['ordinateur','b','telephone']]){
    const email='patron-'+letter+'@exemple.fr',about=letter+' : ',boss=await site.visitor(email,{size,name:'visio-'+letter,reducedMotion:'reduce',permissions:['microphone'],expected:/ERR_FAILED/}),{page}=boss,main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)');
    const fits=async(at,label)=>{const back=at.viewportSize(),wrong=await spill(at);await at.setViewportSize(back);check(!wrong.length,about+label+' tient sur un petit téléphone'+(wrong.length?' : '+wrong.join(' ; '):''));const faults=[];await audit(at,faults,label);check(!faults.length,about+label+' se lit à voix haute'+(faults.length?' : '+faults.join(', '):''))};
    await startCompany(site,page,{trade:'Plombier'});await turnOn(page,'papers');const person={...newPerson(),name:'Cliente '+letter,phone:'06 11 22 33 44',city:'Colmar'};await put(page,person);await page.reload();await main.waitFor();
    await boss.open('Clients');await main.getByRole('button',{name:/Cliente/}).first().click();await dialog.getByRole('button',{name:'Voir en vidéo'}).click();await dialog.getByRole('button',{name:'Préparer le lien'}).waitFor();await fits(page,'la vidéo avant le lien');await boss.capture('avant',{fullPage:true});
    await dialog.getByRole('button',{name:'Préparer le lien'}).click();await dialog.getByText(/En attente de ton client/).waitFor();const text=await dialog.locator('[data-help="message.body"] textarea').inputValue(),link=text.match(/https?:\/\/\S+\/video#[A-Za-z0-9_-]{32}/)?.[0];check(!!link,about+'le message contient le lien');await boss.capture('attente',{fullPage:true});

    // Le client, sans compte, sur l'autre appareil. Sa caméra demande son accord.
    const guest=await site.visitor(null,{size:other,name:'visio-'+letter+'-client',reducedMotion:'reduce',expected:/status of 404/}),phone=guest.page;await newPlace(phone);await phone.goto(link);await phone.getByRole('heading',{name:/vous propose une vidéo/}).waitFor();check(!(await phone.getByRole('main').innerText()).includes('Cliente'),about+'la page du client ne dit rien de sa fiche');await fits(phone,'la page du client');await guest.capture('client-avant',{fullPage:true});
    // Sans son accord, rien ne s'allume, et la page dit quoi faire.
    await phone.getByRole('button',{name:'Ouvrir ma caméra'}).click();await phone.getByText(/La caméra est bloquée/).waitFor();check(sqlite.prepare("SELECT payload FROM passes WHERE kind='visio'").get().payload.includes('"round":0'),about+'sans son accord, rien ne part');await guest.context.grantPermissions(['camera','microphone']);
    await phone.getByRole('button',{name:'Ouvrir ma caméra'}).click();await phone.getByRole('heading',{name:/voit votre caméra/}).waitFor({timeout:40_000});check(true,about+'les deux appareils se sont trouvés');
    const moving=()=>dialog.locator('.visio video').evaluate(v=>v.videoWidth>0&&v.currentTime>0);await until(moving,'l’image chez l’artisan');check(await moving(),about+'l’artisan voit la caméra de son client');await fits(page,'la vidéo en direct');await boss.capture('direct');await guest.capture('client-direct');
    // Les adresses des deux appareils ne restent pas dans la base.
    await until(()=>!/v=0/.test(JSON.stringify(sqlite.prepare("SELECT payload FROM passes WHERE kind='visio'").all())),'l’effacement des adresses');check(true,about+'les adresses des appareils sont effacées');

    await dialog.getByRole('button',{name:'Prendre une photo'}).click();await dialog.getByText('Rangée sur la fiche du client').waitFor({timeout:30_000});await phone.getByText(/1 photo prise par/).waitFor();check(true,about+'la photo est rangée, et le client la voit partir');
    const [doc]=sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind='doc' AND a.email=?").all(email).map(r=>JSON.parse(r.payload));check(doc.cat==='photo'&&doc.clientId===person.id&&doc.type==='jpg'&&doc.size>0,about+'un document « photo » est sur la fiche : '+doc.size+' octets');await boss.capture('photo',{fullPage:true});
    const shot=await page.evaluate(async id=>{const r=await fetch('/api/files?id='+id),bitmap=await createImageBitmap(await r.blob());return {width:bitmap.width,height:bitmap.height}},doc.id);check(Math.max(shot.width,shot.height)>=1280,about+'la photo a la taille de la caméra, pas celle de la vidéo : '+shot.width+' × '+shot.height);

    // Une photo que le rangement refuse n'est pas perdue : elle se télécharge.
    const refuse=route=>route.request().method()==='GET'?route.fallback():route.abort('failed');await page.route('**/api/files*',refuse);await dialog.getByRole('button',{name:'Prendre une photo'}).click();await dialog.getByText('Pas rangée').waitFor({timeout:30_000});
    const [saved]=await Promise.all([page.waitForEvent('download'),dialog.getByRole('button',{name:/^Télécharger/}).first().click()]);check(/\.jpg$/.test(saved.suggestedFilename()),about+'une photo que le rangement refuse se télécharge : '+saved.suggestedFilename());await page.unroute('**/api/files*',refuse);

    // Le client recharge sa page : la vidéo reprend, sans nouveau lien.
    await phone.reload();await phone.getByRole('button',{name:'Ouvrir ma caméra'}).click();await phone.getByRole('heading',{name:/voit votre caméra/}).waitFor({timeout:60_000});await until(moving,'l’image revenue');check(true,about+'une page rechargée retrouve l’artisan');
    await dialog.getByRole('button',{name:'Parler par la vidéo'}).click().catch(()=>{});
    await dialog.getByRole('button',{name:'Terminer'}).click();await phone.getByRole('heading',{name:'La vidéo est terminée'}).waitFor();check(await phone.evaluate(()=>document.querySelector('.visio video').srcObject===null),about+'« Terminer » éteint la caméra du client');check(sqlite.prepare("SELECT COUNT(*) AS n FROM passes WHERE kind='visio'").get().n===0,about+'le lien est coupé');await phone.goto('about:blank');await phone.goto(link);await phone.getByRole('heading',{name:'Ce lien ne sert plus'}).waitFor();check(true,about+'le lien ne mène plus à rien');await guest.capture('client-fin');
  }
});
