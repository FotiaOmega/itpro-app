// Protection contre les robots, avec les clés d'essai publiques de Cloudflare : https://developers.cloudflare.com/turnstile/troubleshooting/testing/
// Il faut une base locale (npm run db:local) et un accès à internet.
import {journey,newPlace,until} from './outils.mjs';

const vars={TURNSTILE_CLE_SITE:'1x00000000000000000000AA',TURNSTILE_CLE_SECRETE:'1x0000000000000000000000000000000AA'};
const email='paul@exemple.fr',cloudflare='https://challenges.cloudflare.com/**';

await journey({dev:true,vars},async site=>{
  const {check,codes,sqlite}=site;
  sqlite.exec('DELETE FROM limits');
  // Le premier affichage prépare la page : les suivants n'attendent plus le serveur de développement.
  await (await site.visitor()).page.goto(site.base+'/');
  // « key » : une autre clé d'essai que celle du serveur, pour voir la case à cocher ou un refus. Vide : pas de vérification.
  async function screen(name,{key,before,...options}={}){
    const visit=await site.visitor(null,{name:'robots-'+name,...options}),{page}=visit;
    await newPlace(page);
    if(key!==undefined)await page.route('**/api/login/code',route=>route.request().method()==='GET'?route.fulfill({json:{site:key}}):route.fallback());
    await before?.(page);
    await page.goto(site.base+'/');
    await page.getByLabel('Adresse e-mail').fill(email,{timeout:60_000});
    const ask=page.getByRole('button',{name:'Recevoir mon code'});
    return {...visit,ask,code:page.getByLabel('Code à 8 chiffres'),alert:page.locator('.errorblock'),
      // Espace entre le champ et le bouton.
      space:async()=>{const [field,button]=[await page.getByLabel('Adresse e-mail').boundingBox(),await ask.boundingBox()];return Math.round(button.y-field.y-field.height)},
      ready:()=>until(()=>page.locator('.human-check [name=cf-turnstile-response]').inputValue().catch(()=>''),'jeton',30_000)};
  }
  const cases={
    async direct(){
      // Un robot qui parle au serveur sans passer par l'écran.
      const {page}=await screen('direct',{key:'',expected:/403/});
      const status=await page.evaluate(async()=>(await fetch('/api/login/code',{method:'POST',body:JSON.stringify({email:'robot@exemple.fr'}),headers:{'Content-Type':'application/json','X-ITPRO-Request':'manager'}})).status);
      check(status===403,'sans jeton : le serveur refuse');
    },
    async calme(){
      const [without,calm]=[await screen('sans',{key:''}),await screen('calme')];
      await calm.ready();
      check(await calm.space()===await without.space(),'rien à cocher : l’écran ne change pas');
      await calm.ask.click();
      await calm.code.waitFor();
      check(await until(()=>codes(email)[0],'code de Paul'),'rien à cocher : le jeton est vérifié et le code part');
    },
    async refus(){
      let answers=0;
      const again=await screen('occupe',{before:page=>page.route('**/api/login/code',route=>route.request().method()==='POST'&&!answers++?route.fulfill({status:429,json:{message:'Trop de demandes.'}}):route.fallback())});
      await again.ready();
      await again.page.evaluate(()=>{const {reset}=window.turnstile;window.renewals=0;window.turnstile.reset=id=>{window.renewals++;return reset(id)}});
      await again.ask.click();
      await again.alert.waitFor();
      check(await again.page.evaluate(()=>window.renewals)===1,'demande refusée : un nouveau jeton est demandé');
      await again.ask.click();
      await again.code.waitFor();
      check(true,'demande refusée : l’essai suivant passe');
    },
    async bloque(){
      const blocked=await screen('bloque',{expected:/ERR_FAILED/,before:page=>page.route(cloudflare,route=>route.abort())});
      await blocked.ask.click();
      await blocked.alert.waitFor();
      check(/bloqueur de publicité/.test(await blocked.alert.innerText())&&await blocked.ask.isEnabled(),'script bloqué : message clair, bouton de nouveau utilisable');
      await blocked.capture('message');
      await blocked.page.unroute(cloudflare);
      await blocked.ask.click();
      await blocked.code.waitFor();
      check(true,'script débloqué : l’essai suivant passe');
    },
    async robot(){
      const robot=await screen('refuse',{key:'2x00000000000000000000AB'});
      await robot.ask.click();
      await robot.alert.waitFor({timeout:30_000});
      check(await robot.ask.isEnabled()&&!await robot.code.count(),'robot reconnu : aucun code demandé');
    }
  };
  for(const [name,options] of [['ordinateur',{}],['telephone',{size:'telephone'}],['petit',{viewport:{width:320,height:640},isMobile:true,hasTouch:true}]])cases[name]=async()=>{
    const box=await screen(name,{key:'3x00000000000000000000FF',...options}),hint=box.page.getByText('Coche la case pour recevoir ton code.');
    await hint.waitFor({timeout:30_000});
    const frame=box.page.frames().find(f=>f.url().startsWith('https://challenges.cloudflare.com/')),place=await (await frame.frameElement()).boundingBox(),button=await box.ask.boundingBox();
    check(place.x>=button.x&&place.x+place.width<=button.x+button.width+1&&place.y+place.height<button.y,name+' : la case tient dans le cadre');
    await box.ask.click();
    check(await box.ask.isDisabled(),name+' : l’envoi attend la case');
    await box.capture('case',{fullPage:true});
    // La case est dans le coin de la zone de Cloudflare, plus haut dans le petit format.
    await box.page.mouse.click(place.x+22,place.y+32);
    await box.code.waitFor();
    check(!await hint.count(),name+' : case cochée, le code part');
  };
  const results=await Promise.allSettled(Object.values(cases).map(run=>run()));
  results.forEach(({reason},i)=>check(!reason,Object.keys(cases)[i]+' : essai terminé'+(reason?' ('+String(reason.message).split('\n')[0]+')':'')));
});
