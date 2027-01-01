// Ce que l'application redemande au serveur. Après son propre enregistrement, elle est déjà à jour : rien ne se télécharge de nouveau.
// Une fiche écrite sur un autre appareil arrive toujours.
import {customer,dayOf,hide,job,journey,put,startCompany} from './outils.mjs';

await journey({},async site=>{
  const {check}=site,{page,open}=await site.visitor('lea@exemple.fr',{size:'telephone',name:'relecture'}),dialog=page.getByRole('dialog');
  await startCompany(site,page);
  const answers=[];page.on('response',async answer=>{const {pathname,search}=new URL(answer.url());if(pathname==='/api/records'&&!search&&answer.request().method()==='GET')answers.push(await answer.json().then(({same,rows})=>same?'rien de neuf':rows.length+' fiches',()=>'illisible'))});
  // L'artisan range son téléphone, puis le reprend : l'application vérifie.
  const back=async()=>{answers.length=0;await hide(page,true);await hide(page,false);for(let i=0;i<60&&!answers.length;i++)await page.waitForTimeout(100);return answers.join(', ')};
  const press=name=>dialog.getByRole('button',{name,exact:true}).click(),closed=()=>dialog.first().waitFor({state:'detached'}),shut=async()=>{await dialog.locator('[data-help="sheet.close"]').first().click();await closed()};
  await back();check(await back()==='rien de neuf','sans changement, rien ne se télécharge');

  await page.locator('.mobile-nav').getByRole('button',{name:'Ajouter'}).click();await press('Client');await dialog.getByLabel('Nom ou raison sociale').fill('Camille Durand');await press('Enregistrer');
  await dialog.getByRole('heading',{name:'Fiche client'}).waitFor();await shut();
  check(await back()==='rien de neuf','après son propre ajout, rien ne se télécharge de nouveau');
  await open('Clients');await page.getByText('Camille Durand').first().click();await dialog.getByRole('button',{name:'Modifier le client'}).click();await dialog.getByLabel('Code postal et ville').fill('68100 Mulhouse');await press('Enregistrer');
  await dialog.getByText('68100 Mulhouse').first().waitFor();await shut();
  check(await back()==='rien de neuf','après sa propre modification non plus');

  // Cette fiche ne passe pas par l'écran : c'est comme si elle venait d'un autre appareil.
  const other=customer({name:'Écrit au bureau'});await put(page,other);
  check(await back()==='2 fiches','une fiche écrite ailleurs fait tout relire');await page.getByText('Écrit au bureau').first().waitFor();
  // Les deux à la fois : le propre enregistrement ne cache pas celui de l'autre.
  await put(page,job(other,'Planifié au bureau',{date:dayOf(0),time:'15:00'}));
  await page.locator('.mobile-nav').getByRole('button',{name:'Ajouter'}).click();await press('Client');await dialog.getByLabel('Nom ou raison sociale').fill('Écrit au chantier');await press('Enregistrer');
  await dialog.getByRole('heading',{name:'Fiche client'}).waitFor();await shut();
  check(await back()==='4 fiches','un ajout ici ne cache pas ce qui a été écrit ailleurs au même moment');await open('Planning');await page.getByText('Planifié au bureau').first().waitFor();
  check(await back()==='rien de neuf','puis tout est à jour');
});
