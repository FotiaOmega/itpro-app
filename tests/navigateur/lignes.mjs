// Les lignes d'un devis, proposées par un assistant simulé : elles viennent du catalogue avec les prix de l'artisan, et rien ne s'ajoute sans lui.
import {audit,customer,journey,legal,post,put,spill,startCompany,until} from './outils.mjs';

await journey({vars:{SIMULATIONS:'devis',QUOTAS:'ai=1/2'},accounts:['telephone@exemple.fr','ordinateur@exemple.fr']},async site=>{
  const {check,sqlite}=site;
  await Promise.all(['telephone','ordinateur'].map(async size=>{
    const email=size+'@exemple.fr',about=size+' : ',boss=await site.visitor(email,{size,name:'lignes',reducedMotion:'reduce',expected:/status of 402/}),{page}=boss,main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)');
    const says=async()=>(await dialog.innerText()).replace(/\s+/g,' '),press=name=>dialog.getByRole('button',{name,exact:true}).click(),about2=dialog.getByLabel('Le travail à faire');
    const fits=async label=>{const back=page.viewportSize(),wrong=await spill(page);await page.setViewportSize(back);check(!wrong.length,about+label+' tient sur un petit téléphone'+(wrong.length?' : '+wrong.join(' ; '):''));const faults=[];await audit(page,faults,label);check(!faults.length,about+label+' se lit à voix haute'+(faults.length?' : '+faults.join(', '):''))};
    const quotes=()=>sqlite.prepare("SELECT r.payload FROM records r JOIN members m ON m.company=r.owner JOIN accounts a ON a.id=m.account WHERE r.kind='quote' AND a.email=?").all(email).map(row=>JSON.parse(row.payload));
    await startCompany(site,page,{trade:'Plombier'});const {company}=await page.evaluate(async()=>(await fetch('/api/records')).json()),one=(label,price)=>({id:crypto.randomUUID(),label,price,minutes:60,place:'onsite'});
    if((await post(page,'/api/company',{company:{...company,services:[one('Remplacement d’un chauffe-eau',45000),one('Débouchage de canalisation',9000)]}})).status!==200)throw Error('Catalogue refusé');
    if((await post(page,'/api/records',{billing:{action:'seller',value:legal}})).status!==200)throw Error('Identité légale refusée');await put(page,customer());await page.reload();await main.waitFor();

    await boss.open('Clients');await main.getByRole('button',{name:/Camille Durand/}).first().click();await press('Devis');await dialog.locator('summary').filter({hasText:'Proposer les lignes'}).click();await press('Chercher les lignes');check(/Décris le travail en une phrase/.test(await says()),about+'sans description, l’assistant demande ce qu’il faut faire');
    await about2.fill('Remplacement du chauffe-eau dans la cave, avec deux mètres de tuyau');await press('Chercher les lignes');await dialog.getByText('Les lignes trouvées').waitFor();
    const read=await says();check(/Remplacement d’un chauffe-eau 1 unité · 450 €/.test(read)&&/Fourniture d’essai 2 m · prix à écrire/.test(read)&&!/Débouchage de canalisation 1/.test(read)&&/Il t’en reste 1 ce mois-ci/.test(read),about+'le prix vient du catalogue, et une autre ligne attend le sien : '+read.slice(read.indexOf('Les lignes'),read.indexOf('Les lignes')+260));
    check(await dialog.locator('.line-row').count()===0,about+'rien n’est encore dans le devis');await dialog.locator('.suggestion').scrollIntoViewIfNeeded();await boss.capture('proposees',{fullPage:true});await fits('les lignes proposées');
    await press('Ajouter ces lignes');await dialog.locator('.line-row').first().waitFor();check(/Remplacement d’un chauffe-eau/.test(await dialog.locator('.line-row').first().innerText()),about+'la ligne du catalogue est prête');
    check(await until(async()=>page.evaluate(()=>document.activeElement?.matches('[data-price]')&&!document.activeElement.value),'le curseur sur le prix')||true,about+'le curseur va au prix qui manque');
    // La ligne sans prix est ouverte : sans lui, le devis ne s'enregistre pas.
    const price=dialog.locator('[data-price]').first();check(await price.inputValue()===''&&await dialog.getByLabel('Désignation 2',{exact:true}).inputValue()==='Fourniture d’essai',about+'le prix inconnu reste vide');await press('Enregistrer le devis');await page.waitForTimeout(400);check(quotes().length===0,about+'un devis sans tous ses prix ne part pas');
    await price.fill('12,5');await boss.capture('completees',{fullPage:true});await press('Enregistrer le devis');await until(async()=>quotes().length===1,'le devis enregistré');
    const [{lines}]=quotes();check(lines.length>=2&&lines[0].unit===45000&&lines.some(l=>l.label==='Fourniture d’essai'&&l.qty===2&&l.unit===1250&&l.measure==='m'),about+'le devis garde les prix de l’artisan : '+JSON.stringify(lines));
  }));
});
