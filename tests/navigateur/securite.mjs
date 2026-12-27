// Build de production et D1 local. Seul le widget externe est remplacé pour l'essai hors ligne.
import assert from 'node:assert/strict';
import {journey,startCompany,until} from './outils.mjs';

await journey({},async site=>{
  const {page}=await site.visitor(null,{name:'securite'});
  const api=await page.request.post(site.base+'/api/login/code',{
    headers:{'X-App-Request':'manager'},data:{email:'paul@exemple.fr'}
  });
  assert.equal(api.status(),503);
  assert.equal(api.headers()['x-frame-options'],'DENY');
  assert.equal(api.headers()['set-cookie'],undefined);
  assert.deepEqual(Object.keys(await api.json()),['message']);
  assert.equal(site.sqlite.prepare('SELECT count(*) AS n FROM login_codes').get().n,0);
  assert.equal(site.codes('paul@exemple.fr').length,0);
  site.check(true,'build sans clés, même sur localhost : aucun code, aucun cookie');

  await page.route('**/api/login/code',route=>route.fulfill({json:{site:'essai'}}));
  await page.route('https://challenges.cloudflare.com/**',route=>{
    if(route.request().resourceType()==='script')return route.fulfill({contentType:'text/javascript',body:`
      window.turnstile={render(place){
        const frame=document.createElement('iframe');
        frame.src='https://challenges.cloudflare.com/essai';
        place.appendChild(frame);
        return 'widget';
      },remove(){}};
    `});
    return route.fulfill({contentType:'text/html; charset=utf-8',body:'<p>Cadre chargé</p>'});
  });
  await page.addInitScript(()=>{
    window.violations=[];
    document.addEventListener('securitypolicyviolation',e=>window.violations.push(e.effectiveDirective));
  });
  const result=await page.goto(site.base+'/');
  const headers=result.headers(),nonce=headers['content-security-policy'].match(/'nonce-([^']+)'/)?.[1];
  assert.ok(nonce);
  assert.equal(headers['x-frame-options'],'DENY');
  await page.getByLabel('Adresse e-mail').fill('paul@exemple.fr');
  await page.frameLocator('.human-check iframe').getByText('Cadre chargé').waitFor({state:'attached'});
  assert.ok(await page.evaluate(token=>[...document.scripts].some(s=>!s.src&&s.nonce===token),nonce));
  await until(()=>page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration())?.active),'service worker');
  assert.deepEqual(await page.evaluate(()=>window.violations),[]);
  site.check(true,'hydratation, script et cadre Turnstile simulés, service worker actif, aucune violation CSP');

  const member=await site.visitor('lea@exemple.fr',{name:'zip',size:'telephone'});
  const tab=member.page,dialog=tab.getByRole('dialog'),sent=[];
  tab.on('request',req=>{
    if(new URL(req.url()).pathname==='/api/export')sent.push(req.postDataJSON());
  });
  await startCompany(site,tab);
  await member.open('Réglages');
  const open=()=>tab.getByRole('main').getByRole('button',{name:'Préparer mon dossier',exact:true}).click();
  const button=name=>dialog.getByRole('button',{name,exact:true});
  const prepare=button('Préparer le dossier'),consent=dialog.getByRole('checkbox',{name:/ZIP non chiffré/});
  await open();
  await button('Créer une sauvegarde chiffrée').click();
  await dialog.locator('#modal-heading').getByText('Sauvegarde chiffrée',{exact:true}).waitFor();
  assert.deepEqual(sent,[]);
  await button('Fermer').click();
  await open();
  await consent.check();
  await prepare.click();
  await dialog.getByRole('link',{name:'Télécharger le dossier'}).waitFor();
  assert.deepEqual(sent,[{action:'prepare'},{action:'ready',operation:sent[1].operation}]);
  assert.match(sent[1].operation,/^[a-f0-9-]{36}$/);
  await until(()=>site.journal().includes('reported_ready'),'journal du serveur');
  const records=site.journal().split('\n').filter(line=>/zip_prepare|zip_result/.test(line));
  assert.equal(records.length,2);
  for(const secret of ['lea@exemple.fr','Martin Plomberie',sent[1].operation])assert.ok(!records.join('').includes(secret));
  site.check(true,'alternative chiffrée, confirmation et deux événements serveur sans envoi du contenu du ZIP');

  await dialog.locator('.file-ready').getByRole('button',{name:'Fermer'}).click();
  site.sqlite.prepare("UPDATE limits SET count=5, expires=? WHERE id LIKE 'zip_prepare:%'").run(Date.now()+60_000);
  await open();
  await consent.check();
  await prepare.click();
  await dialog.getByText(/Trop de demandes/).waitFor();
  assert.ok(await prepare.isDisabled());
  assert.equal(await dialog.getByRole('link',{name:'Télécharger le dossier'}).count(),0);
  assert.deepEqual(sent.slice(2),[{action:'prepare'}]);
  site.check(true,'quota D1 atteint, aucun lien de téléchargement et confirmation remise à zéro');

  const offline=await site.visitor(null,{name:'hors-ligne',expected:/status of 503/});
  await offline.page.goto(site.base+'/');
  await until(()=>offline.page.evaluate(async()=>(await navigator.serviceWorker.getRegistration())?.active?.scriptURL===location.origin+'/sw.js'),'service worker local');
  await offline.context.setOffline(true);
  const fallback=await offline.page.reload();
  assert.equal(fallback.status(),503);
  assert.equal(fallback.headers()['x-frame-options'],'DENY');
  assert.match(fallback.headers()['content-security-policy'],/frame-ancestors 'none'/);
  await offline.page.getByRole('heading',{name:'Pas de connexion'}).waitFor();
  await offline.context.setOffline(false);
  await offline.page.getByLabel('Adresse e-mail').waitFor();
  site.check(true,'page hors ligne protégée et retour automatique à la connexion');
});
