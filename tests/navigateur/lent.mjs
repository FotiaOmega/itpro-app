// Un réseau lent, ou qui tombe : une fenêtre s'ouvre tout de suite, même si son contenu arrive plus tard, et un fichier manqué ne bloque personne, ni pendant la première ouverture, ni après.
// Sur un iPhone, un fichier qui a échoué une fois n'est plus jamais redemandé tant que la page reste ouverte : « Réessayer » ne suffit donc pas toujours.
import {audit,journey,spill,startCompany} from './outils.mjs';

await journey({accounts:['lent@exemple.fr']},async site=>{
  // Sans la copie de l'application sur l'appareil : c'est une première visite, ou le lendemain d'une nouvelle version.
  const {check}=site,{page,capture}=await site.visitor('lent@exemple.fr',{size:'telephone',name:'lent',serviceWorkers:'block',expected:/ERR_FAILED|dynamically imported module|Failed to load/});
  const dialog=page.locator('dialog[open]:not(.help-panel)'),title=dialog.locator('#modal-heading'),home=()=>page.getByRole('heading',{name:/^Bonjour/}).waitFor(),press=name=>dialog.getByRole('button',{name,exact:true}).first().click();
  await startCompany(site,page);
  // Les fichiers des écrans passent par cette porte : ouverte, tenue fermée, ou coupée.
  let door=Promise.resolve(),open=()=>{},cut=false;const hold=()=>{door=new Promise(done=>{open=done})};
  await page.route('**/_next/static/**',async route=>{if(cut)return route.abort('failed');await door;await route.continue().catch(()=>{})});
  const settings=async()=>{await page.getByRole('button',{name:'Plus d’options'}).click();await dialog.locator('[data-help="page.settings"]').click();await page.locator('[data-help="restore.open"]').waitFor()};

  await page.reload();await home();hold();await settings();
  await page.locator('[data-help="restore.open"]').click();await title.filter({hasText:'Ouverture…'}).waitFor({timeout:2000});
  check(await dialog.getByRole('status').filter({hasText:'Ouverture…'}).count()===1&&await dialog.getByRole('button',{name:'Fermer',exact:true}).first().isVisible(),'la fenêtre s’ouvre tout de suite, dit qu’elle arrive, et se ferme');
  check(!(await spill(page)).length,'elle tient sur un petit écran');await page.setViewportSize({width:390,height:844});await capture('attente');
  open();await title.filter({hasText:'Vérifier ou restaurer'}).waitFor();check(await dialog.count()===1,'puis son contenu prend la place, dans une seule fenêtre');await press('Fermer');

  // Refermée avant d'arriver : elle ne revient pas toute seule.
  await page.reload();await home();hold();await settings();await page.locator('[data-help="security.open"]').click();await title.filter({hasText:'Ouverture…'}).waitFor();await dialog.getByRole('button',{name:'Fermer',exact:true}).first().click();
  open();await page.waitForTimeout(700);check(!await dialog.count(),'refermée avant d’arriver, elle ne se rouvre pas');

  // Le réseau tombe, puis revient : « Réessayer » suffit.
  await page.reload();await home();await settings();cut=true;await page.locator('[data-help="backup.open"]').click();
  await dialog.getByRole('alert').filter({hasText:'Cet écran n’a pas pu s’ouvrir'}).waitFor();check((await title.innerText())==='Écran indisponible','sans réseau, la fenêtre le dit');await capture('echec');
  cut=false;await press('Réessayer');await title.filter({hasText:/sauvegarde/i}).waitFor();check(true,'le réseau revenu, « Réessayer » l’ouvre');await press('Fermer');

  // Le fichier ne revient pas : l'application propose de se rouvrir, et tout remarche.
  await page.reload();await home();await settings();cut=true;await page.locator('[data-help="security.open"]').click();await dialog.getByRole('alert').waitFor();await press('Réessayer');
  await dialog.getByRole('alert').filter({hasText:'Enregistre ce que tu as commencé, puis rouvre l’application'}).waitFor();check(!await dialog.getByRole('button',{name:'Réessayer'}).count(),'au second échec, l’application propose de se rouvrir');await capture('rouvrir');
  cut=false;await press('Rouvrir l’application');await home();await settings();await page.locator('[data-help="security.open"]').click();await title.filter({hasText:/sécurité/i}).waitFor();check(true,'rouverte, l’écran s’ouvre');

  // Le réseau tombe pendant l'ouverture elle-même, avant que l'application ait démarré : elle ne peut rien dire, la page le dit à sa place.
  const files=await page.evaluate(()=>[...document.querySelectorAll('script[src],link[rel=modulepreload]')].map(one=>new URL(one.src||one.href).pathname)),bar=page.locator('.rescue');
  for(const [name,lost] of [['premier fichier perdu',files[0]],['dernier fichier perdu',files.at(-1)],['tous les fichiers perdus','/_next/static/chunks/']]){
    const refuse=route=>route.request().url().includes(lost)?route.abort('failed'):route.fallback();
    await page.route('**/_next/static/**',refuse);await page.reload();await bar.waitFor({timeout:6000});
    check(/pas arrivée en entier/.test(await bar.innerText())&&!(await spill(page)).length,name+' : la page le dit');
    if(name==='tous les fichiers perdus'){await capture('ouverture');const faults=[];await audit(page,faults,'ouverture',['color-contrast','button-name','landmark-one-main','region']);check(!faults.length,'ce message est accessible'+(faults.length?' : '+faults.join(' ; '):''));await bar.getByRole('button',{name:'Réessayer'}).click();await bar.getByText('Toujours pas').waitFor();check(true,'sans réseau, « Réessayer » le redit, sans page blanche')}
    await page.unroute('**/_next/static/**',refuse);await bar.getByRole('button',{name:'Réessayer'}).click();await home();check(!await bar.count(),'puis « Réessayer » ouvre l’application');
  }
  // Sans sa feuille de style, l'application marche, mais ne ressemble plus à rien : la page la redemande toute seule.
  const dressed=()=>page.evaluate(()=>getComputedStyle(document.body).backgroundColor!=='rgba(0, 0, 0, 0)'),bare=route=>route.abort('failed');
  await page.route('**/*.css',bare);await page.reload();await home();const before=await dressed();await page.waitForTimeout(3500);await page.unroute('**/*.css',bare);
  await page.waitForFunction(()=>getComputedStyle(document.body).backgroundColor!=='rgba(0, 0, 0, 0)',undefined,{timeout:8000});check(!before,'la feuille de style perdue revient avec le réseau, sans rien toucher');
});
