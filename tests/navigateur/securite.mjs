// La double vérification, de son activation à la connexion suivante, puis l'activité du compte.
import {createHash,randomBytes} from 'node:crypto';
import {journey,observe,phoneCode,startCompany} from './outils.mjs';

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
    await field.fill(await code(-1));await field.press('Enter');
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
  if(!site.problems.length)observe('securite',{securite:['security','code']});
});
