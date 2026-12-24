// Connexion par e-mail, écran par écran. Il faut paul@exemple.fr dans COMPTES_AUTORISES (.dev.vars) et une base locale.
import {journey,until} from './outils.mjs';

const email='paul@exemple.fr';
await journey({dev:true},async site=>{
  const {check,codes,sqlite}=site;
  // Compte d'essai seulement : les autres comptes de la base locale restent en place.
  sqlite.prepare('DELETE FROM sessions WHERE account IN (SELECT id FROM accounts WHERE email=?)').run(email);
  sqlite.exec('DELETE FROM limits');
  const {page,context,capture}=await site.visitor();
  const address=page.getByLabel('Adresse e-mail'),code=page.getByLabel('Code à 8 chiffres'),ask=page.getByRole('button',{name:'Recevoir mon code'});
  await page.goto(site.base+'/');
  await address.waitFor({timeout:60_000});
  await capture('adresse');

  await address.fill('inconnu@exemple.fr');
  await ask.click();
  await code.waitFor();
  check(!codes('inconnu@exemple.fr').length,'sans invitation : même écran, aucun code envoyé');
  check(await code.evaluate(field=>field===document.activeElement),'le champ du code a le focus');
  await capture('code');
  await page.reload();
  await code.waitFor();
  check(true,'page rechargée : la saisie du code revient');

  await page.getByRole('button',{name:'Demander un nouveau code'}).click();
  await address.fill('Paul@Exemple.fr');
  await ask.click();
  const received=await until(()=>codes(email)[0],'code de Paul');
  await code.fill(received==='00000000'?'11111111':'00000000');
  await page.getByRole('button',{name:'Se connecter'}).click();
  await page.getByRole('alert').filter({hasText:'Code incorrect'}).waitFor();
  check(true,'mauvais code refusé avec un message');
  await code.fill(received.slice(0,4)+' '+received.slice(4));
  await code.press('Enter');
  await address.waitFor({state:'detached'});
  await until(async()=>(await context.cookies()).some(c=>c.name==='__Host-itpro-session'),'ouverture de la session');
  const cookies=await context.cookies();
  check(cookies.length===1&&cookies[0].httpOnly&&cookies[0].secure&&cookies[0].sameSite==='Strict','un seul cookie, protégé');
});
