// L'accessibilité, contrôlée par axe-core (Deque), un outil que nous n'avons pas écrit : noms lus par un lecteur d'écran ou dits à la commande vocale,
// rôles, contrastes, titres et repères, d'après les règles WCAG 2.2 A et AA. Il ne remplace pas une personne qui écoute l'application.
import {newExpense,newTask,shift,today} from '../../app/model.ts';
import {newQuote} from '../../app/quotes.ts';
import {audit,customer,dayOf,job,journey,legal,post,put,snap,startCompany} from './outils.mjs';
import {casting,nameOf,stage} from './scenes.mjs';

const pages=['Planning','Clients','Finances','Facturation','Rappels','Matériel','Devis','Catalogue','Réglages'];
// Avec le rangement des photos, fermé en ligne pour l'instant : leurs écrans se contrôlent aussi.
const {cast}=casting('plombier'),shares=[0,1,2];
await journey({photos:true,accounts:['lea@exemple.fr',...shares.map(i=>'scene'+i+'@exemple.fr')]},async site=>{
  const {check}=site;
  const verdict=(faults,count,where)=>check(!faults.length,where+' : '+count+' écrans sans défaut'+(faults.length?'. '+faults.slice(0,8).join(' ; '):''));

  // Avant la connexion, puis le premier accueil.
  const guest=await site.visitor(undefined,{size:'telephone',name:'accessibilite-visiteur'}),early=[];let seen=1;
  await guest.page.goto(site.base+'/');await guest.page.getByLabel(/adresse e-mail/i).waitFor();await audit(guest.page,early,'connexion');
  for(const path of ['confidentialite','conditions','mentions-legales','sous-traitance']){await guest.page.goto(site.base+'/'+path);await audit(guest.page,early,path);seen++}
  await guest.context.close();
  const first=await site.visitor('lea@exemple.fr',{size:'ordinateur',name:'accessibilite-debut'});
  await first.page.goto(site.base+'/');await first.page.getByRole('searchbox',{name:/Chercher un métier/}).waitFor();await audit(first.page,early,'choix du métier');
  await startCompany(site,first.page);await audit(first.page,early,'accueil vide');verdict(early,seen+2,'avant la première fiche');

  // Une petite entreprise au travail.
  const people=['Camille Durand','SCI du Parc','Yanis Meyer'].map((name,i)=>customer({name,plan:i===1?'Professionnel':'Particulier'}));
  await put(first.page,...people);
  if((await post(first.page,'/api/records',{billing:{action:'seller',value:legal}})).status!==200)throw Error('Identité refusée');
  const done=job(people[0],'Remplacement du chauffe-eau',{date:dayOf(-1),state:'fini',work:'Fait',price:84500});
  await put(first.page,done,job(people[0],'Recherche de fuite',{time:'09:30',price:18000}),job(people[1],'Contrôle',{time:'14:00',state:'actif'}));
  await put(first.page,{...newTask(today()),label:'Commander le mitigeur',important:true},{...newExpense(today()),label:'Tubes cuivre',amount:6420});
  const company=await first.page.evaluate(async()=>(await (await fetch('/api/records')).json()).company);
  await put(first.page,{...newQuote(company,shift(today(),-9),people[2].id,legal),label:'Salle de bain',lines:[{label:'Dépose',qty:1,unit:28000,rate:0}]});
  for(const when of ['before','after'])await snap(first.page,done.id,when);
  await first.context.close();

  await Promise.all(['telephone','ordinateur'].map(async size=>{
    const {page,open,context}=await site.visitor('lea@exemple.fr',{size,name:'accessibilite'}),dialog=page.getByRole('dialog'),faults=[];let count=0;
    const look=label=>{count++;return audit(page,faults,label)},shut=async()=>{await dialog.locator('[data-help="sheet.close"]').first().click();await dialog.first().waitFor({state:'detached'})};
    const touch=(mark,place=page)=>place.locator('[data-help="'+mark+'"]').filter({visible:true}).first().click();
    await page.goto(site.base+'/');await page.getByRole('heading',{name:/^Bonjour/}).waitFor();await look('Accueil');
    for(const label of pages){await open(label);await look(label)}
    await open('Planning');await page.getByRole('button',{name:'Mois',exact:true}).click();await look('Planning du mois');
    for(const mark of ['new.visit','new.person','new.quote','new.task','new.device','new.expense']){await touch('nav.add');if(!count||mark==='new.visit')await look('Ajouter');await touch(mark,dialog);await look(mark);await shut()}
    await touch('nav.search');await dialog.getByRole('searchbox').first().fill('ca');await look('Recherche');await shut();
    for(const [label,line] of [['Clients','client.line'],['Finances','money.due']]){await open(label);await touch(line);await look(line);await shut()}
    await open('Devis');await touch('quote.line');await look('Un devis');await dialog.getByRole('button',{name:/Accord du client/}).click();await look('Accord du client');await shut();
    await open('Planning');await touch('job.line');await look('Un travail');await touch('job.finish',dialog);await look('Compte rendu');await shut();
    await open('Clients');await touch('client.line');await dialog.locator('[data-help="job.line"]',{hasText:'chauffe-eau'}).first().click();await dialog.locator('.photo-grid img').first().waitFor();await look('Un travail avec des photos');
    await touch('photo.open',dialog);await look('Une photo');await dialog.getByRole('button',{name:'Retour'}).click();await touch('job.print',dialog);await dialog.getByLabel('Ajouter les photos au rapport').check();await dialog.locator('.photo-pages img').first().waitFor();await look('Rapport avec des photos');await shut();
    await open('Facturation');await touch('bill.prepare');await look('Brouillon de facture');await shut();
    // Chaque fenêtre des réglages. Celles qui agissent tout de suite ne se touchent pas.
    await open('Réglages');const marks=await page.locator('.wrap [data-help]').evaluateAll(all=>all.filter(el=>el.tagName==='BUTTON').map(el=>el.dataset.help));
    for(const mark of new Set(marks.filter(mark=>!/^(nav|vault|install|settings\.signout|settings\.everywhere|help)/.test(mark)))){
      await touch(mark);await page.waitForTimeout(250);if(!await dialog.count())continue;
      await look(mark);await shut();
    }
    await touch('help.open');await look('Aide');
    verdict(faults,count,size);await context.close();
  }));
  // Chaque écran de l'application, avec les données des tests. En sombre, seuls les contrastes changent.
  const faults=[];
  await Promise.all(shares.map(async i=>{
    const {page}=await site.visitor('scene'+i+'@exemple.fr',{size:i?'telephone':'ordinateur',name:'accessibilite-scene'+i,expected:/Failed to load|status of \d+/});
    await startCompany(site,page,{trade:'Plombier'});const open=await stage(page);
    for(const one of cast.filter((_,at)=>at%shares.length===i)){
      await page.emulateMedia({colorScheme:'light'});await open(one);await audit(page,faults,nameOf(one));
      await page.emulateMedia({colorScheme:'dark'});await audit(page,faults,nameOf(one)+', en sombre',['color-contrast']);
    }
  }));
  verdict([...new Set(faults)],cast.length,'chaque écran de l’application, en clair et en sombre');
});
