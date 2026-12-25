// L'accord de l'artisan : la case à l'ouverture, puis des textes qui changent. Léa lit, répond « Plus tard », puis accepte.
// Paul, son voisin, n'est pas dérangé.
import {consent,journey,sizes,startCompany,until} from './outils.mjs';

for(const size of process.argv[2]?[process.argv[2]]:Object.keys(sizes)){
  console.log('\nAccepter les textes, '+size);
  await journey({},async site=>{
    const {check,sqlite}=site,lea=await site.visitor('lea@exemple.fr',{size,name:'accord',expected:/Failed to load resource: net::ERR_INTERNET_DISCONNECTED/}),{page,context,capture,open}=lea,dialog=page.getByRole('dialog');
    const kept=()=>sqlite.prepare("SELECT version,at FROM agreements WHERE company=(SELECT id FROM companies WHERE payload LIKE '%Martin Plomberie%') ORDER BY version").all().map(row=>({...row}));
    const count=table=>sqlite.prepare('SELECT COUNT(*) AS n FROM '+table).get().n;
    const press=(label,place=page)=>place.getByRole('button',{name:label,exact:true}).click();
    const title=name=>page.getByRole('heading',{level:1,name,exact:true}).waitFor(),says=async place=>(await place.innerText()).replace(/\s+/g,' ');
    const full={fullPage:true},box=page.getByLabel(consent),asked='Deux textes à accepter',home='Bonjour Léa';
    // Sur un téléphone, la page se dézoome au lieu de défiler : on compare chaque ligne à la largeur de l'écran.
    const wide=()=>page.evaluate(()=>[...document.querySelectorAll('main *')].filter(x=>x.getBoundingClientRect().right>document.documentElement.clientWidth+1).length);

    // La dernière étape de l'ouverture.
    await page.goto(site.base+'/');
    await page.getByRole('searchbox',{name:/Chercher un métier/}).fill('Plombier');
    await page.getByRole('radio',{name:'Plombier',exact:true}).check();
    await press('Continuer');
    await page.getByRole('heading',{name:/Quels modules/}).waitFor();
    await press('Continuer');
    await page.getByLabel('Nom de l’entreprise').fill('Martin Plomberie');
    await page.getByLabel('Ton prénom et ton nom').fill('Léa Martin');
    check(!await box.isChecked(),'la case n’est pas cochée d’avance');
    check(await wide()===0,'rien ne dépasse de l’écran');
    await capture('case',full);
    await press('Ouvrir mon espace');
    check(await box.evaluate(input=>input===document.activeElement&&!input.validity.valid),'sans la case, le navigateur la montre et rien ne part');
    check(count('companies')===0&&count('agreements')===0,'aucune entreprise n’est créée sans accord');

    // Lire un texte n'efface pas la saisie.
    const read=async name=>{
      const [tab]=await Promise.all([context.waitForEvent('page'),page.getByRole('link',{name,exact:true}).click()]);
      await tab.getByRole('heading',{level:1,name,exact:true}).waitFor();
      return tab;
    };
    const terms=await read('Conditions de la bêta');
    await terms.evaluate(()=>{window.print=()=>{document.body.dataset.printed='oui'}});
    await press('Imprimer ou enregistrer',terms);
    check(await terms.evaluate(()=>document.body.dataset.printed)==='oui','le texte s’ouvre à part, et peut être gardé');
    await terms.close();
    await (await read('Contrat de sous-traitance')).close();
    check(await page.getByLabel('Ton prénom et ton nom').inputValue()==='Léa Martin','la saisie est restée en place');

    // Au clavier, comme avec un lecteur d'écran.
    await box.focus();
    await page.keyboard.press('Space');
    check(await box.isChecked(),'la case se coche au clavier');
    const before=Date.now();
    await press('Ouvrir mon espace');
    await title(home);
    const [{version,at},...others]=kept();
    check(/^\d{4}-\d\d-\d\d$/.test(version)&&at>=before&&at<=Date.now()&&!others.length,'l’accord est gardé avec sa version et son heure');
    await open('Réglages');
    check(/Tu as accepté les conditions et le contrat le .* à \d\d:\d\d \(version du /.test(await says(page.getByRole('main'))),'les réglages disent quand et pour quelle version');
    await page.getByText(/^Tu as accepté les conditions/).scrollIntoViewIfNeeded();
    await capture('reglages');

    // Paul ouvre le sien. Ensuite, seule Léa a un accord qui n'est plus le bon.
    const paul=await site.visitor('paul@exemple.fr',{size,name:'accord-voisin'});
    await startCompany(site,paul.page,{trade:'Coiffeur à domicile',name:'Salon Paul',contact:'Paul Petit'});
    sqlite.prepare("UPDATE agreements SET version='2020-01-01',at=1000 WHERE company=(SELECT id FROM companies WHERE payload LIKE '%Martin Plomberie%')").run();

    // Avant la date des nouveaux textes : Léa peut attendre. Son appareil se croit avant la toute première version.
    await page.clock.setFixedTime(new Date('2026-12-01T10:00:00Z'));
    await page.reload();
    await title(asked);
    check(await page.getByRole('heading',{level:1}).evaluate(heading=>heading===document.activeElement),'le lecteur d’écran annonce le changement');
    check(await page.getByRole('heading',{level:1}).evaluate(heading=>getComputedStyle(heading).outlineStyle)==='none','le titre n’est pas encadré comme un bouton');
    check(await wide()===0,'rien ne dépasse de l’écran');
    await capture('nouvelle-version',full);
    await page.keyboard.press('Control+k');
    check(await dialog.count()===0,'la recherche au clavier ne passe pas par-dessus');
    for(const [button,name] of [['Emporter mes fiches','Emporter mes fiches'],['Fermer mon compte','Fermer mon compte']]){
      await press(button);
      await page.locator('#modal-heading').getByText(name,{exact:true}).waitFor();
      await page.keyboard.press('Escape');
      await until(async()=>await dialog.count()===0,'fenêtre fermée');
    }
    check(await page.getByRole('heading',{name:asked}).isVisible(),'avant d’accepter, on peut emporter ses fiches ou fermer son compte');
    await press('Plus tard');
    await title(home);
    await page.keyboard.press('Control+k');
    await dialog.waitFor();
    await page.keyboard.press('Escape');
    check(kept().length===1,'« Plus tard » ouvre l’application sans rien enregistrer');
    await page.reload();
    await title(asked);
    check(true,'la question revient à la prochaine ouverture');

    // Le jour venu, il faut répondre, même si l'application est restée ouverte. Elle relit la date quand on y revient.
    await press('Plus tard');
    await title(home);
    await page.clock.setFixedTime(new Date());
    await page.evaluate(()=>window.dispatchEvent(new Event('online')));
    await title(asked);
    check(await page.getByRole('button',{name:'Plus tard'}).count()===0,'à partir de la date, « Plus tard » n’est plus proposé');
    await capture('date-passee',full);
    await context.setOffline(true);
    await press('J’accepte les deux textes');
    await page.getByRole('alert').getByText(/Accord non confirmé/).waitFor();
    check(kept().length===1,'sans réseau, l’écran le dit et ne croit pas que c’est fait');
    await context.setOffline(false);
    await press('J’accepte les deux textes');
    await title(home);
    await page.getByText('Accord enregistré').waitFor();
    const [old,fresh,...more]=kept();
    check(old.version==='2020-01-01'&&old.at===1000&&fresh.version===version&&!more.length,'le nouvel accord s’ajoute, l’ancien reste');
    await capture('accepte');
    await page.reload();
    await title(home);
    check(true,'la question ne revient plus');

    await paul.page.reload();
    await paul.page.getByRole('heading',{name:'Bonjour Paul'}).waitFor();
    check(sqlite.prepare('SELECT COUNT(*) AS n FROM agreements').get().n===3,'Paul n’a rien vu, et son accord n’a pas bougé');
  });
}
