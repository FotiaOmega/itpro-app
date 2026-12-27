// Build de production et D1 local. Seul le widget externe est remplacé pour l'essai hors ligne.
import assert from 'node:assert/strict';
import {journey,until} from './outils.mjs';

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
});
