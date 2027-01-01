// La double vérification, de son activation à la connexion suivante, puis l'activité du compte.
import {createHash,randomBytes} from 'node:crypto';
import {earlierCode,journey,observe,phoneCode,startCompany} from './outils.mjs';

const digest=text=>createHash('sha256').update(text).digest('hex'),email='lea@exemple.fr';
await journey({},async site=>{
  const {check,sqlite,base}=site;
  for(const size of ['ordinateur','telephone']){
    sqlite.exec('DELETE FROM factors;DELETE FROM limits');
    const {page,context,capture,open}=await site.visitor(email,{size}),dialog=page.getByRole('dialog');
    if(!sqlite.prepare('SELECT 1 FROM companies').get())await startCompany(site,page);else await page.goto(base+'/');
    await open('Réglages');
    await page.getByRole('button',{name:'Sécurité de mon compte'}).click();
    await dialog.getByRole('button',{name:'Activer la double vérification'}).click();
    const secret=(await dialog.locator('.secret').textContent()).replaceAll(' ','');
    check(/^[A-Z2-7]{32}$/.test(secret),'la clé s’affiche, avec son dessin');
    await capture('cle');
    const field=dialog.getByLabel('Code à 6 chiffres affiché par l’application');
    await field.fill('000000');await dialog.getByRole('button',{name:'Activer',exact:true}).click();
    await dialog.getByRole('alert').filter({hasText:'Code refusé'}).waitFor();
    check(true,'un mauvais code n’active rien');
    // Le code juste, puis le suivant pour la connexion : le même ne sert jamais deux fois.
    const code=shift=>phoneCode(secret,shift);
    await field.fill(await earlierCode(secret));await field.press('Enter');
    await dialog.locator('.spare-codes li').first().waitFor();
    const spares=await dialog.locator('.spare-codes li').allTextContents();
    check(spares.length===8,'huit codes de secours, une seule fois');
    await capture('secours');
    await dialog.getByRole('button',{name:'Mes codes sont rangés'}).click();
    await dialog.getByText('Double vérification activée').first().waitFor();
    check(await dialog.getByText('Il te reste 8 codes de secours.').count()===1,'l’activité et le nombre de codes s’affichent');
    await capture('active');
    await dialog.getByRole('button',{name:'Fermer',exact:true}).first().click();
    await page.getByRole('button',{name:'Se déconnecter',exact:true}).click();
    await page.getByLabel('Adresse e-mail').waitFor();
    // Le code envoyé par e-mail, posé directement : cette version ne sait pas envoyer de message.
    const enter=async()=>{
      const token=randomBytes(32).toString('hex');
      sqlite.prepare('INSERT INTO login_codes (id,email,proof,tries,expires) VALUES (?,?,?,5,?)').run(digest(token),email,digest(token+':12345678'),Date.now()+600_000);
      await context.addCookies([{name:'__Host-code',value:token,url:base.replace('http:','https:'),httpOnly:true,secure:true,sameSite:'Strict'}]);
      await page.goto(base+'/');
      await page.getByLabel('Code à 8 chiffres').fill('12345678');await page.getByRole('button',{name:'Se connecter'}).click();
      return page.getByLabel('Code de ton application, ou code de secours');
    };
    const second=await enter();
    await second.fill('000000');await second.press('Enter');
    await page.getByRole('alert').filter({hasText:'Code refusé'}).waitFor();
    check(!(await context.cookies()).some(({name})=>name==='__Host-session'),'le code de l’e-mail seul n’ouvre pas le compte');
    await capture('second');
    await second.fill(await code(1));await second.press('Enter');
    await page.getByRole('heading',{name:/^Bonjour/}).waitFor();
    check(true,'les deux codes ouvrent le compte');
    await open('Réglages');await page.getByRole('button',{name:'Se déconnecter',exact:true}).click();await page.getByLabel('Adresse e-mail').waitFor();
    const again=await enter();
    await again.fill(spares[0]);await again.press('Enter');
    await page.getByRole('heading',{name:/^Bonjour/}).waitFor();
    check(true,'un code de secours ouvre le compte');
    await open('Réglages');await page.getByRole('button',{name:'Sécurité de mon compte'}).click();
    await dialog.getByText('Second code refusé').first().waitFor();
    check(await dialog.getByText('Connexion avec un code de secours').count()>=1&&await dialog.getByText('Il te reste 7 codes de secours.').count()===1,'l’activité montre le refus et le code de secours');
    await dialog.getByRole('button',{name:'Arrêter la double vérification'}).click();
    await dialog.getByLabel('Code de ton application, ou code de secours').fill(spares[1]);
    await dialog.getByRole('button',{name:'Arrêter la double vérification'}).click();
    await dialog.getByRole('button',{name:'Activer la double vérification'}).waitFor();
    check(sqlite.prepare('SELECT COUNT(*) AS n FROM factors').get().n===0,'arrêtée avec un code de secours');
    await context.close();
  }
  // Un programme glissé dans la page, ou dans son adresse, reste du texte.
  const {page,context}=await site.visitor(null,{size:'telephone',expected:/Content Security Policy|status of 404/});
  const marks=async path=>{await page.goto(base+path);return [...(await (await context.request.get(base+path)).text()).matchAll(/<script(?![^>]*\bsrc=)[^>]*?(?:nonce="([^"]*)")?>/g)].map(m=>m[1])};
  const first=await marks('/'),second=await marks('/');
  check(first.length>1&&first.every(n=>n&&n===first[0])&&second.every(n=>n&&n!==first[0]),'chaque visite a son numéro, posé sur tous les programmes écrits dans la page');
  const ran=await page.evaluate(async()=>{
    const add=(tag,more)=>document.body.append(Object.assign(document.createElement(tag),more));
    add('script',{textContent:'window.trapped=1'});add('div',{innerHTML:'<img src="/absent.png" onerror="window.trapped=2">'});add('script',{src:'https://exemple.fr/piege.js'});
    await new Promise(done=>setTimeout(done,600));
    let sent='';try{await fetch('https://exemple.fr/?fiche=1',{mode:'no-cors'});sent='parti'}catch{sent='refusé'}
    return [window.trapped??null,sent];
  });
  check(ran[0]===null&&ran[1]==='refusé','un programme ajouté à la page ne s’exécute pas, et rien ne part vers un autre site');
  for(const path of ['/%3C/script%3E%3Cscript%3Ewindow.trapped=3%3C/script%3E','/?x=%3C/script%3E%3Cscript%3Ewindow.trapped=4%3C/script%3E','/"%3E%3Cimg src=x onerror=window.trapped=5%3E']){
    await page.goto(base+path);await page.waitForTimeout(300);
    const html=await (await context.request.get(base+path)).text();
    check(await page.evaluate(()=>window.trapped===undefined)&&!/<script[^>]*>window\.trapped|<img src=x/.test(html),'une adresse piégée ne s’écrit pas comme un programme : '+path.slice(0,14));
  }
  await context.close();
  if(!site.problems.length)observe('securite',{securite:['security','code']});
});
