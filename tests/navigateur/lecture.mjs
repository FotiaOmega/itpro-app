// Un ticket photographié, lu par un assistant simulé, puis rangé sur le véhicule ou dans les dépenses. Rien ne s'enregistre sans que l'artisan relise.
import {newRow} from '../../app/kinds.ts';
import {audit,dayOf,journey,put,spill,startCompany,turnOn} from './outils.mjs';

await journey({vars:{SIMULATIONS:'lecture',QUOTAS:'ai=3'},accounts:['telephone@exemple.fr','ordinateur@exemple.fr']},async site=>{
  const {check,sqlite}=site;
  await Promise.all(['telephone','ordinateur'].map(async size=>{
    const email=size+'@exemple.fr',about=size+' : ',boss=await site.visitor(email,{size,name:'lecture',reducedMotion:'reduce',expected:/status of 402/}),{page}=boss,main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)');
    const says=async(place=dialog)=>(await place.innerText()).replace(/\s+/g,' '),press=name=>dialog.getByRole('button',{name,exact:true}).click(),box=name=>dialog.getByLabel(name,{exact:true}),where=dialog.locator('[data-help="scan.where"] select'),shut=async()=>{while(await dialog.count()){await page.keyboard.press('Escape');await page.waitForTimeout(250)}};
    const fits=async label=>{const back=page.viewportSize(),wrong=await spill(page);await page.setViewportSize(back);check(!wrong.length,about+label+' tient sur un petit téléphone'+(wrong.length?' : '+wrong.join(' ; '):''));const faults=[];await audit(page,faults,label);check(!faults.length,about+label+' se lit à voix haute'+(faults.length?' : '+faults.join(', '):''))};
    const kept=kind=>sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind=? AND a.email=?").all(kind,email).map(row=>JSON.parse(row.payload));
    // Un ticket dessiné, puis enregistré en JPEG comme le fait un téléphone.
    const paper=async()=>Buffer.from(await page.evaluate(()=>{const board=document.createElement('canvas');board.width=900;board.height=1600;const pen=board.getContext('2d');pen.fillStyle='#8a8378';pen.fillRect(0,0,900,1600);pen.fillStyle='#fbfbf8';pen.fillRect(120,90,660,1420);pen.fillStyle='#222';pen.font='40px monospace';['STATION D’ESSAI','','SP95-E10','38,21 L','1,680 €/L','','TOTAL  64,20 €','TVA 20 %  10,70 €'].forEach((line,i)=>pen.fillText(line,170,220+i*90));return board.toDataURL('image/jpeg',.9).split(',')[1]}),'base64');
    const give=async(file={name:'ticket.jpg',mimeType:'image/jpeg'},buffer)=>dialog.locator('input[type=file]').setInputFiles({...file,buffer:buffer??await paper()});
    await startCompany(site,page,{trade:'Plombier'});await turnOn(page,'vehicles');
    const van=newRow('vehicle',{label:'Camion blanc',plate:'AB-123-CD',checked:dayOf(-100)});await put(page,van,newRow('drive',{vehicleId:van.id,type:'carburant',date:dayOf(-20),amount:8000,liters:50,km:10000}));await page.reload();await main.waitFor();

    // Depuis le carnet de bord : la photo, ce que l'assistant a lu, puis le formulaire habituel, déjà rempli.
    await boss.open('Carnet de bord');await main.getByRole('button',{name:'Lire un ticket en photo'}).click();await dialog.getByRole('heading',{name:'Lire un ticket'}).waitFor();await fits('la fenêtre vide');
    await give();await dialog.getByRole('heading',{name:'Station d’essai'}).waitFor();const read=await says();
    check(/Montant 64,20 €/.test(read)&&/Dont TVA 10,70 €/.test(read)&&/Quantité 38,21 litres/.test(read)&&/intelligence artificielle : compare avec le ticket/.test(read)&&/Il t’en reste 2 ce mois-ci/.test(read),about+'le ticket est lu, et l’écran dit de comparer');
    check(await where.inputValue()===van.id,about+'un plein va d’abord au véhicule');check(kept('drive').length===1,about+'rien n’est encore enregistré');await fits('le ticket lu');await boss.capture('lu',{fullPage:true});
    await press('Préparer le ticket');await box('Montant (€)').waitFor();check(/^64,20?$/.test(await box('Montant (€)').inputValue())&&/^38,21$/.test(await box('Quantité (litres)').inputValue()),about+'le montant et les litres sont déjà remplis');
    await box('Compteur (km)').fill('10500');await boss.capture('formulaire',{fullPage:true});await press('Enregistrer');await dialog.getByRole('heading',{name:'Carburant'}).waitFor();await shut();const [one]=kept('drive').filter(d=>d.km===10500);check(one?.amount===6420&&one.vehicleId===van.id&&one.notes==='Station d’essai',about+'le ticket s’enregistre sur le véhicule');
    await main.getByRole('button',{name:/^Camion blanc/}).first().click();check(/Au kilomètre 0,29 €/.test(await says()),about+'le coût au kilomètre en tient compte');check(await dialog.getByRole('button',{name:'Lire un ticket en photo'}).count()===1,about+'la fiche du véhicule propose aussi de lire un ticket');await shut();

    // Depuis les finances, rangé en dépense simple : il compte une fois, à côté du plein.
    await boss.open('Finances');await main.getByRole('button',{name:'Lire un ticket en photo'}).click();await give();await dialog.getByRole('heading',{name:'Station d’essai'}).waitFor();await where.selectOption({label:'Mes dépenses, sans véhicule'});await press('Préparer la dépense');await box('Montant (€)').waitFor();
    check(/^64,20?$/.test(await box('Montant (€)').inputValue())&&(await dialog.locator('input').evaluateAll(list=>list.map(i=>i.value))).includes('Station d’essai'),about+'la dépense est déjà remplie');await press('Enregistrer');await dialog.waitFor({state:'detached'});check(kept('expense').length===1&&kept('expense')[0].amount===6420&&kept('drive').length===2,about+'la dépense ne crée pas de second plein');

    // Un fichier illisible ne compte pas. Puis le quota du mois s'arrête, avec sa phrase.
    await main.getByRole('button',{name:'Lire un ticket en photo'}).click();await give({name:'photo.jpg',mimeType:'image/jpeg'},Buffer.from('ceci n’est pas une image'));await dialog.getByText('Cette image ne peut pas être lue').waitFor();check(true,about+'un fichier illisible le dit');
    await give();await dialog.getByText(/Il t’en reste 0 ce mois-ci/).waitFor();check(true,about+'le fichier illisible n’a rien compté');await give();await dialog.getByText(/Tu as utilisé tes 3 textes de ce mois/).waitFor();check(await dialog.getByRole('button',{name:/^Préparer/}).count()===0,about+'le quota épuisé se dit, et l’ancien ticket ne reste pas à l’écran');await fits('le quota épuisé');await boss.capture('quota',{fullPage:true});
    check(kept('photo').length===0&&kept('doc').length===0,about+'la photo du ticket n’est gardée nulle part');
  }));
});
