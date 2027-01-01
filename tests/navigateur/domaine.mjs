// Le nom de domaine d'une entreprise : l'artisan le relie, un visiteur ouvre le site à ce nom, et l'application ne s'y ouvre jamais.
// Les noms qui finissent par « .localhost » mènent à cet ordinateur : le navigateur visite donc vraiment une autre adresse.
import {audit,journey,legal,newPlace,post,spill,startCompany,turnOn,until} from './outils.mjs';

await journey({vars:{SIMULATIONS:'domaine',DOMAINES:'{ici}'},accounts:['patron-a@exemple.fr','patron-b@exemple.fr']},async site=>{
  const {check}=site,port=new URL(site.base).port;
  for(const [size,other,letter] of [['telephone','ordinateur','a'],['ordinateur','telephone','b']]){
    const about=letter+' : ',boss=await site.visitor('patron-'+letter+'@exemple.fr',{size,name:'domaine-'+letter,reducedMotion:'reduce'}),{page}=boss,main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)'),slug='martin-plomberie-'+letter,name='www.martin-'+letter+'.localhost',there='http://'+name+':'+port;
    const fits=async(page,label)=>{const back=page.viewportSize(),wrong=await spill(page);await page.setViewportSize(back);check(!wrong.length,about+label+' tient à l’écran'+(wrong.length?' : '+wrong.join(', '):''));const faults=[];await audit(page,faults,label);check(!faults.length,about+label+' : rien à redire pour l’accessibilité'+(faults.length?' : '+faults.join(' ; '):''))};
    await startCompany(site,page,{trade:'Plombier'});await turnOn(page,'site');if((await post(page,'/api/records',{billing:{action:'seller',value:{...legal,mediator:'CM2C, 49 rue de Ponthieu, 75008 Paris'}}})).status!==200)throw Error('Identité légale refusée');
    const {company}=await page.evaluate(async()=>(await fetch('/api/records')).json());if((await post(page,'/api/company',{company:{...company,name:'Martin Plomberie',phone:'06 11 22 33 44',email:'contact@martin.fr',address:'1 rue de l’Essai\n68000 Colmar',site:{...company.site,slug,about:'Je dépanne depuis 2009.'}}})).status!==200)throw Error('Profil refusé');
    await page.reload();await main.waitFor();await boss.open('Site internet');await main.getByText('Pas en ligne').waitFor();check(await main.getByRole('button',{name:'Utiliser mon nom de domaine'}).count()===0,about+'sans site publié, aucun nom de domaine ne se propose');
    await main.getByRole('button',{name:'Publier mon site'}).click();await main.getByText('C’est en ligne.').waitFor();

    // La ligne à poser, puis un nom refusé, un nom dont la ligne manque, et le bon.
    await main.getByRole('button',{name:'Utiliser mon nom de domaine'}).click();await dialog.getByText('CNAME').waitFor();await boss.capture('ligne',{fullPage:true});await fits(page,'la ligne à poser');
    const box=dialog.getByRole('textbox',{name:'Ton nom de domaine'}),press=what=>dialog.getByRole('button',{name:what,exact:true}).click();
    await box.fill('martin-'+letter+'.localhost');await press('Vérifier');await dialog.getByRole('alert').filter({hasText:/Ajoute «\swww\.\s» devant/}).waitFor();
    await box.fill('www.absent-'+letter+'.localhost');await press('Vérifier');await dialog.getByText(/La ligne n’est pas encore visible/).waitFor();await boss.capture('absente',{fullPage:true});
    await box.fill('WWW.Martin-'+letter+'.localhost');await press('Vérifier');await dialog.getByRole('heading',{name}).waitFor();check(!await box.isVisible(),about+'une fois relié, la ligne se replie');await boss.capture('relie',{fullPage:true});await fits(page,'le nom relié');
    await page.keyboard.press('Escape');await until(()=>dialog.count().then(n=>!n),'la fenêtre fermée');await main.getByRole('button',{name:new RegExp('Mon nom de domaine\\s: '+name)}).waitFor();await fits(page,'la page Site');

    // Un visiteur tape ce nom : il voit le site, et rien de l'application.
    const outside=await site.visitor(null,{size:other,name:'passant-'+letter,expected:/status of 404/}),v=outside.page;await newPlace(v);
    const shown=await v.goto(there+'/');check(shown.status()===200&&/Martin Plomberie/.test(await v.locator('body').innerText()),about+'le site s’ouvre à ce nom');await outside.capture('site',{fullPage:true});await fits(v,'le site à ce nom');
    check(await v.evaluate(()=>document.fonts.ready.then(()=>[...document.fonts].some(f=>f.status==='loaded'))),about+'sa police vient du même nom');check(await v.locator('link[rel=canonical]').getAttribute('href')==='https://'+name+'/',about+'une seule adresse pour les moteurs de recherche');
    for(const path of ['/client','/confidentialite','/api/records'])check(new URL((await v.goto(there+path)).url()).origin===site.base,about+path+' renvoie chez nous');
    await v.goto(there+'/');await v.getByRole('link',{name:/Demander un devis/}).first().click();await v.getByRole('heading',{name:/Demander un devis à Martin Plomberie/}).waitFor();check(new URL(v.url()).origin===site.base,about+'le formulaire s’ouvre chez nous');

    // Le nom se retire : il ne mène plus à rien, et le site garde son adresse de départ.
    await main.getByRole('button',{name:new RegExp('Mon nom de domaine')}).click();await press('Retirer ce nom de domaine');await boss.capture('retirer',{fullPage:true});await press('Retirer');await dialog.getByText('Ce nom ne mène plus à ton site.').waitFor();
    check((await v.goto(there+'/')).status()===404&&/Cette page n’est pas en ligne/.test(await v.locator('body').innerText()),about+'une fois retiré, ce nom ne montre plus rien');check((await v.goto(site.base+'/s/'+slug)).status()===200,about+'le site garde son adresse de départ');
  }
});
