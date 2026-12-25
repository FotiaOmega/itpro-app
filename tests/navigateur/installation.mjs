// Installation sur chaque appareil, puis ouverture sans réseau. « npm run build » d'abord.
// Un vrai iPhone, un vrai Mac et un vrai PC restent à essayer à la main : ici, seul le nom du navigateur change pour lire les étapes.
import {consent,journey,until} from './outils.mjs';

const apple='AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2',mac='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ';
const phone={size:'telephone'};
const machines=[
  ['iPhone','iPhone et iPad',{...phone,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) '+apple+' Mobile/15E148 Safari/604.1'}],
  ['iPad','iPhone et iPad',{viewport:{width:820,height:1180},hasTouch:true,userAgent:mac+apple+' Safari/605.1.15'}],
  ['Android','Android',{...phone,userAgent:'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'}],
  ['Mac','Mac',{userAgent:mac+apple+' Safari/605.1.15'}],
  ['Windows','Windows',{userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0'}]
];
const fits=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
// Chrome et Edge envoient cet événement quand ils savent installer. Ici, l'essai l'envoie à leur place.
const propose=page=>page.evaluate(()=>{
  window.asked??=0;
  dispatchEvent(Object.assign(new Event('beforeinstallprompt',{cancelable:true}),{prompt:async()=>{window.asked++}}));
});

await journey({},async site=>{
  const {check,base}=site;
  // Avant la connexion, chaque appareil lit ses propres étapes.
  for(const [name,label,options] of machines){
    const {page,context,capture}=await site.visitor(null,{name:'connexion-'+name.toLowerCase(),...options});
    // Un vrai iPad annonce cinq points de contact. Chromium n'en simule qu'un.
    if(options.hasTouch)await (await context.newCDPSession(page)).send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
    await page.goto(base+'/');
    const fold=page.locator('details').filter({hasText:'Installer Burodepoche sur cet appareil'});
    await fold.locator('summary').click();
    const chosen=await fold.locator('[aria-pressed="true"]').textContent();
    check(chosen===label,name+' : ses étapes sont affichées ('+chosen+')');
    check(await fits(page),name+' : rien ne dépasse');
    await capture('etapes',{fullPage:true});
    if(name==='iPhone'){
      await page.setViewportSize({width:320,height:640});
      check(await fits(page),'petit écran de 320 px : rien ne dépasse');
    }
    if(name==='Android'){
      await page.setViewportSize({width:320,height:640});
      await propose(page);
      const button=fold.getByRole('button',{name:'Installer Burodepoche sur cet appareil'});
      check(await button.evaluate(e=>e.scrollWidth<=e.clientWidth),'petit écran de 320 px : le bouton contient toute sa phrase');
    }
    await context.close();
  }

  // Installation réelle, avec le moteur de Chrome et d'Edge.
  const full=await site.fullBrowser(),tab=full.pages()[0],cdp=await full.newCDPSession(tab),app={manifestId:base+'/'};
  await tab.goto(base+'/');
  await tab.locator('summary').click();
  await tab.getByRole('button',{name:'Installer Burodepoche sur cet appareil'}).waitFor();
  const {installabilityErrors}=await cdp.send('Page.getInstallabilityErrors');
  check(!installabilityErrors.length,'Chromium propose l’installation et Burodepoche affiche son bouton '+installabilityErrors.map(e=>e.errorId).join(', '));
  await cdp.send('PWA.install',{...app,installUrlOrBundleUrl:base+'/'});
  await cdp.send('PWA.changeAppUserSettings',{...app,displayMode:'standalone'});
  const [own]=await Promise.all([full.waitForEvent('page'),cdp.send('PWA.launch',app)]);
  await own.getByLabel('Adresse e-mail').waitFor();
  check(await own.evaluate(()=>matchMedia('(display-mode: standalone)').matches)&&!await own.locator('details').count(),'Burodepoche installé s’ouvre dans sa propre fenêtre et ne propose plus de s’installer');
  await full.setOffline(true);
  await own.reload();
  check(await own.getByRole('heading',{name:'Pas de connexion'}).isVisible(),'Burodepoche installé, sans réseau : le message clair');
  await full.close();

  // La page « Pas de connexion » porte le code 503. Ici, ce n'est pas une panne.
  const {page,context,capture,open}=await site.visitor('paul@exemple.fr',{...phone,expected:/status of 503/});
  await page.goto(base+'/');
  await page.getByRole('heading',{name:'Quel est ton métier ?'}).waitFor();
  const script=await until(()=>page.evaluate(async()=>(await navigator.serviceWorker.getRegistration())?.active?.scriptURL),'message « Pas de connexion » gardé sur l’appareil');
  check(script===base+'/sw.js','le message « Pas de connexion » est gardé sur l’appareil');

  await context.setOffline(true);
  await page.reload();
  await page.getByRole('heading',{name:'Pas de connexion'}).waitFor();
  check(await page.getByRole('link',{name:'Réessayer'}).isVisible(),'sans réseau : un message clair et de quoi réessayer');
  await capture('sans-reseau');
  await Promise.all([page.waitForEvent('domcontentloaded'),page.getByRole('link',{name:'Réessayer'}).click()]);
  check(await page.getByRole('heading',{name:'Pas de connexion'}).isVisible(),'toujours sans réseau : le message reste');
  await context.setOffline(false);
  await page.getByRole('heading',{name:'Quel est ton métier ?'}).waitFor();
  check(true,'le réseau revient : l’application se rouvre seule');
  const kept=await page.evaluate(async()=>[...await caches.keys(),...(await indexedDB.databases()).map(d=>d.name),...Object.keys(localStorage)]);
  check(!kept.length,'rien n’est gardé sur l’appareil '+kept.join(', '));

  // Paul ouvre son entreprise, puis installe Burodepoche depuis le menu du téléphone.
  const press=name=>page.getByRole('button',{name,exact:true}).click(),dialog=page.getByRole('dialog');
  await page.getByRole('searchbox',{name:/Chercher un métier/}).fill('plombier');
  await page.getByRole('radio').first().check();
  await press('Continuer');
  await page.getByRole('heading',{name:/Quels modules/}).waitFor();
  await press('Continuer');
  await page.getByLabel('Nom de l’entreprise').fill('Plomberie Martin');
  await page.getByLabel('Ton prénom et ton nom').fill('Paul Martin');
  await page.getByLabel(consent).check();
  await press('Ouvrir mon espace');
  await page.getByRole('heading',{name:'Bonjour Paul'}).waitFor();
  await press('Plus d’options');
  await press('Installer Burodepoche');
  await dialog.getByRole('heading',{name:'Installer Burodepoche'}).waitFor();
  const button=page.getByRole('button',{name:'Installer Burodepoche sur cet appareil'}),done=page.getByText('Burodepoche est installé sur cet appareil.');
  check(await dialog.getByRole('listitem').count()===3&&!await button.count(),'menu du téléphone : les étapes, sans bouton tant que le navigateur ne propose rien');
  await capture('menu');

  await propose(page);
  await button.click();
  check(await page.evaluate(()=>window.asked)===1&&!await button.count(),'le bouton ouvre la fenêtre du navigateur, une seule fois');
  await press('Fermer');
  await open('Réglages');
  await page.getByRole('heading',{name:'Burodepoche sur tes appareils'}).waitFor();
  await propose(page);
  await button.scrollIntoViewIfNeeded();
  await capture('reglages');
  check(await fits(page),'réglages : rien ne dépasse');
  const [icon,choices]=await Promise.all([page.locator('.app-identity img').boundingBox(),page.getByRole('group',{name:'Appareil à équiper'}).boundingBox()]);
  check(choices.y-icon.y-icon.height>=12,'réglages : le choix de l’appareil ne touche pas l’icône');
  await page.getByRole('button',{name:'Mac',exact:true}).click();
  check(await page.getByText('Ouvre Burodepoche dans Safari.').isVisible()&&!await button.count(),'les étapes d’un autre appareil sont à un clic, sans le bouton de celui-ci');
  await page.getByRole('button',{name:'Windows',exact:true}).click();
  check(await button.isVisible(),'retour à cet appareil : le bouton revient');
  await page.evaluate(()=>dispatchEvent(new Event('appinstalled')));
  await done.waitFor();
  check(!await button.count(),'une fois installée, l’application le dit et retire le bouton');
  await page.getByRole('button',{name:'iPhone et iPad'}).click();
  check(await page.getByText('Ouvre Burodepoche dans Safari.').isVisible()&&!await done.count(),'il reste à l’installer sur les autres appareils : leurs étapes sont là');
  await press('Plus d’options');
  check(await dialog.getByRole('button',{name:'Actualiser'}).isVisible()&&!await dialog.getByRole('button',{name:'Installer Burodepoche'}).count(),'le menu ne propose plus l’installation');
});
