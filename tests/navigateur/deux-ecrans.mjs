// Deux onglets, deux appareils, un seul artisan : ce qui est signé ne se perd pas, ce qui est effacé ne revient pas, ce qui est écrit ailleurs n'est pas remplacé en silence.
// Chaque situation a sa propre entreprise, dans son propre navigateur. Le réseau, l'heure et le verrouillage sont simulés.
import {customer,dayOf,hide,job,journey,put,sign,startCompany,until} from './outils.mjs';

const expected=/ERR_INTERNET_DISCONNECTED|ERR_FAILED|Failed to fetch|Failed to load|status of (401|403|409|412|422|503)/;
const names=['depart','rouvre','brouillon','semaine','termine','cave','prepare','bureau','croise','adresse','saisie','abandon','double'],mail=name=>name+'@exemple.fr';
const press=(name,place)=>place.getByRole('button',{name,exact:true}).first().click(),says=async place=>(await place.innerText()).replace(/\s+/g,' ');
// La page croit que n jours ont passé.
const later=(page,n)=>page.evaluate(n=>{const Real=window.realDate??=Date,ahead=n*864e5;window.Date=class extends Real{constructor(...a){if(a.length)super(...a);else super(Real.now()+ahead)}static now(){return Real.now()+ahead}}},n);

await journey({accounts:[...names.map(mail),'neuf@exemple.fr']},async site=>{
  const {check,sqlite}=site;
  const row=id=>JSON.parse(sqlite.prepare('SELECT payload FROM records WHERE id=?').get(id).payload);
  const revoke=name=>sqlite.prepare('DELETE FROM sessions WHERE account=(SELECT id FROM accounts WHERE email=?)').run(mail(name));
  // Le bureau change la fiche depuis un autre appareil.
  const office=(id,more)=>{const old=row(id),next={...old,...more,rev:old.rev+1};sqlite.prepare('UPDATE records SET revision=?,payload=? WHERE id=?').run(next.rev,JSON.stringify(next),id)};
  async function seat(name,{size='telephone',more={}}={}){
    const {page,context,capture}=await site.visitor(mail(name),{size,name:'deux-ecrans-'+name,expected});
    await startCompany(site,page);
    const client=customer(),one=job(client,'Fuite',{time:'23:00',...more}),soon=[1,2,3].map(n=>job(client,'Travail du jour +'+n,{date:dayOf(n)}));
    await put(page,client,one,...soon);await page.reload();
    const parts=page=>({main:page.getByRole('main'),dialog:page.locator('dialog:not(.privacy-gate)'),gate:page.locator('dialog.privacy-gate'),card:page.locator('.next-job').first()});
    const here=parts(page);await here.card.waitFor();
    // L'application se range d'elle-même quelques secondes après l'ouverture.
    await until(()=>page.evaluate(async()=>!!await caches.match('/')&&!!(await navigator.serviceWorker.getRegistration())?.active),'application rangée sur l’appareil');
    // Tout ce que l'appareil garde de Burodepoche, et le compte rendu de ce travail.
    const kept=async()=>JSON.stringify(await page.evaluate(()=>Object.entries(localStorage))),report=async()=>JSON.parse(await page.evaluate(id=>localStorage.getItem('burodepoche.compte-rendu.'+id),one.id));
    return {page,context,capture,id:one.id,...here,kept,report,
      async tab(){const page=await context.newPage();page.setDefaultTimeout(15_000);page.on('pageerror',error=>site.problems.push(name+' : second onglet, '+error.message));await page.goto(site.base+'/');const there=parts(page);await there.card.waitFor();return {page,...there}},
      form:async({card,dialog})=>{await card.getByRole('button').first().click();await press('Terminer et faire signer',dialog)},
      signOut:async(there,times=1)=>{
        await there.page.locator('.side').getByRole('button',{name:'Réglages',exact:true}).click();
        for(let n=times;n--;){await press('Se déconnecter',there.main);if(n)await there.page.getByText(/Un compte rendu attend encore sur cet appareil/).waitFor()}
        await there.page.getByRole('heading',{name:'Connexion',exact:true}).waitFor();
      },
      // Rouverte sans réseau : la journée gardée remplace l'application.
      async away(){await context.setOffline(true);await page.goto(site.base+'/');await here.main.getByRole('heading',{name:'Pas de connexion'}).waitFor()}};
  }
  const trials={
    // Une réponse du serveur arrive après la déconnexion faite dans l'autre onglet. Le lendemain, sans réseau, il revient sur le premier.
    async depart(){
      const s=await seat('depart',{size:'ordinateur'}),{page,context,kept}=s,two=await s.tab();
      let release;const gone=new Promise(done=>{release=done});let answered=false;
      await page.route('**/api/records',async route=>{const answer=await route.fetch();answered=true;await gone;await route.fulfill({response:answer}).catch(()=>{})});
      await page.evaluate(()=>window.dispatchEvent(new Event('online')));await until(()=>answered,'réponse en route');
      await s.signOut(two);check(await kept()==='[]','il se déconnecte dans un onglet : l’appareil est vide');
      await hide(page,true);release();await page.waitForTimeout(600);
      check(await kept()==='[]','une réponse arrivée en retard dans l’autre onglet ne remet aucun client sur l’appareil');
      await page.unroute('**/api/records');await context.setOffline(true);await later(page,1);await hide(page,false);await page.waitForTimeout(900);
      check(await kept()==='[]'&&!(await says(page.locator('body'))).includes('Camille'),'le lendemain, sans réseau, l’onglet resté ouvert ne montre et ne garde aucun client');
    },
    // Un onglet se rouvre : sa première réponse est encore en route quand l'autre se déconnecte.
    async rouvre(){
      const s=await seat('rouvre',{size:'ordinateur'}),{page,kept}=s,two=await s.tab();
      let release;const gone=new Promise(done=>{release=done});let answered=false;
      await page.route('**/api/records',async route=>{const answer=await route.fetch();answered=true;await gone;await route.fulfill({response:answer}).catch(()=>{})},{times:1});
      await page.reload();await until(()=>answered,'première réponse en route');
      await s.signOut(two);release();await page.getByRole('heading',{name:'Connexion',exact:true}).waitFor();
      check(await kept()==='[]','un onglet qui s’ouvrait pendant la déconnexion revient à la connexion, sans rien garder');
    },
    // Un compte rendu commencé dans un onglet, la déconnexion dans l'autre, puis un simple passage par le premier.
    async brouillon(){
      const s=await seat('brouillon',{size:'ordinateur'}),{page,context,dialog,kept}=s,two=await s.tab();
      await s.form(s);await dialog.getByLabel('Travail réalisé').fill('Texte signé');await sign(page,dialog);await hide(page,true);
      check((await kept()).includes('Texte signé'),'un compte rendu commencé se garde quand il change d’onglet');
      await s.signOut(two,2);check(await kept()==='[]','prévenu, puis déconnecté : l’appareil est vide');
      await context.setOffline(true);await hide(page,false);await page.waitForTimeout(700);await hide(page,true);await page.waitForTimeout(200);
      check(await kept()==='[]','un passage par l’onglet où il écrivait ne remet pas le compte rendu effacé');
    },
    // Un seul onglet, jamais fermé. Au retour dans l'application, rien ne s'affiche avant la réponse, puis la journée s'efface avec les jours.
    async semaine(){
      const s=await seat('semaine'),{page,context,gate,kept}=s;
      await context.setOffline(true);await hide(page,true);await hide(page,false);await gate.getByRole('heading',{name:'Pas de connexion'}).waitFor();
      await hide(page,true);await context.setOffline(false);
      const slowly=route=>setTimeout(()=>route.continue().catch(()=>{}),2000);await page.route('**/api/**',slowly);
      await hide(page,false);await page.waitForTimeout(500);
      const waiting=await says(gate);check(/Vérification de ta session/.test(waiting)&&!waiting.includes('Camille'),'réseau revenu mais lent : la journée d’avant ne s’affiche pas en attendant la réponse');
      await gate.waitFor({state:'hidden'});await page.unroute('**/api/**',slowly);await context.setOffline(true);
      const read=[];
      for(const n of [1,2,3]){await hide(page,true);await later(page,n);await hide(page,false);await page.waitForTimeout(700);read.push((await says(gate)).includes('Camille'))}
      check(read.join()==='true,false,false'&&!(await kept()).includes('Camille'),'sans réponse du serveur, les clients se lisent le lendemain, puis plus jamais : '+read);
    },
    // Terminé et signé dans un onglet, pendant que l'autre a le même formulaire ouvert.
    async termine(){
      const s=await seat('termine',{size:'ordinateur'}),{page,context,dialog,report,id}=s,two=await s.tab();
      // La base refuse d'écrire : le compte rendu terminé doit attendre sur l'appareil.
      const refuse=route=>route.request().method()==='POST'?route.fulfill({status:503,json:{message:'Enregistrement non confirmé.'}}):route.continue();
      await s.form(s);await dialog.getByLabel('Travail réalisé').fill('Début');await hide(page,true);
      await context.route('**/api/records',refuse);
      await two.card.getByRole('button').first().click();await press('Reprendre',two.dialog);
      await two.dialog.getByLabel('Travail réalisé').fill('Texte complet');await sign(two.page,two.dialog);await press('Terminer l’intervention',two.dialog);
      await two.dialog.getByText('Compte rendu gardé sur cet appareil').waitFor();await hide(two.page,true);
      const whole=r=>!!r?.ready&&r.work==='Texte complet'&&r.signature.length>20;
      check(whole(await report()),'terminé et signé dans le second onglet : il est gardé');
      await hide(page,false);await s.gate.waitFor({state:'hidden'});await hide(page,true);await hide(page,false);await s.gate.waitFor({state:'hidden'});
      check(whole(await report()),'le premier onglet a encore le début : y passer ne remplace pas le compte rendu signé');
      await press('Terminer l’intervention',dialog);await dialog.getByRole('alert').filter({hasText:'a déjà un compte rendu terminé'}).waitFor();
      check(whole(await report()),'y toucher « Terminer » non plus : l’écran dit qu’il y en a déjà un');
      await press('Fermer',dialog.locator('.sheet-head'));await press('Abandonner',dialog);
      check(whole(await report()),'abandonner le début laisse le compte rendu signé');
      await context.unroute('**/api/records',refuse);await hide(page,true);await hide(page,false);await until(()=>row(id).state==='fini','compte rendu parti',20_000);
      check(row(id).work==='Texte complet'&&row(id).signature.length>20,'c’est le compte rendu signé qui part');
    },
    // La même chose sans réseau : deux onglets montrent la journée gardée.
    async cave(){
      const s=await seat('cave',{size:'ordinateur'}),{context,main,report}=s;
      await s.away();await press('Terminer',main);await main.getByLabel('Travail réalisé').fill('Début');
      const two=await context.newPage(),there=two.getByRole('main');await two.goto(site.base+'/');
      await press('Terminer',there);await there.getByLabel('Travail réalisé').fill('Texte complet');await sign(two,there);await press('Terminer l’intervention',there);
      await there.getByText('Compte rendu gardé sur cet appareil').waitFor();
      await press('Terminer l’intervention',main);await main.getByRole('alert').filter({hasText:'a déjà un compte rendu terminé'}).waitFor();
      await press('Retour',main);await main.getByText('Compte rendu gardé sur cet appareil').waitFor();
      const r=await report();check(r?.ready&&r.work==='Texte complet'&&r.signature.length>20,'sans réseau non plus, le compte rendu signé dans un onglet n’est pas remplacé par l’autre');
    },
    // Le travail a été préparé au bureau. Sans réseau, l'artisan ne voit pas ce texte.
    async prepare(){
      const s=await seat('prepare',{more:{work:'Le client demande aussi le joint du lavabo.'}}),{page,context,capture,main,dialog,report,id}=s;
      await s.away();await press('Terminer',main);
      check(/Cette fiche a déjà un texte, que tu ne vois pas ici/.test(await says(main))&&!(await s.kept()).includes('lavabo'),'sans réseau, l’écran prévient que la fiche a déjà un texte, sans le garder sur l’appareil');
      await capture('texte-deja-la',{fullPage:true});
      await main.getByLabel('Travail réalisé').fill('Joint de l’évier remplacé.');await sign(page,main);await press('Terminer l’intervention',main);
      await main.getByText('Compte rendu gardé sur cet appareil').waitFor();check(/Il ne partira pas tout seul/.test(await says(main)),'il ne promet pas un envoi tout seul');
      await context.setOffline(false);await main.getByRole('button',{name:/Compte rendu à envoyer/}).click({timeout:20_000});
      const sheet=await says(dialog);await capture('deux-textes',{fullPage:true});
      check(row(id).state==='plan'&&sheet.includes('Le client demande aussi le joint du lavabo.')&&sheet.includes('Joint de l’évier remplacé.')&&/Cette fiche avait déjà un texte/.test(sheet),'au retour du réseau, il voit les deux textes et décide');
      await press('Envoyer maintenant',dialog);await until(async()=>row(id).state==='fini'&&!await report(),'envoi demandé');
      check(row(id).work==='Joint de l’évier remplacé.'&&row(id).signature.length>20,'d’accord pour le remplacer : son texte part, avec la signature de la fiche que le client a vue');
    },
    // Le client signe sans réseau, puis le bureau change le prix. L'artisan reprend son compte rendu.
    async bureau(){
      const s=await seat('bureau',{more:{price:10000}}),{page,context,capture,main,dialog,report,id}=s;
      await s.away();await press('Terminer',main);await main.getByLabel('Travail réalisé').fill('Entretien fait.');await sign(page,main);await press('Retour',main);
      office(id,{price:45000,work:'Pompe changée, prix revu.'});
      await context.setOffline(false);await main.getByRole('button',{name:/Compte rendu à finir/}).click({timeout:20_000});
      check(/La fiche a changé depuis\..*Ton compte rendu remplacera son texte\..*La signature ne partira pas/.test(await says(dialog)),'fiche changée au bureau : c’est dit avant de reprendre');
      await press('Reprendre',dialog);await capture('signature-enlevee');
      const ink=dialog.locator('.pad-sign path').last();
      check(await dialog.getByLabel('Travail réalisé').inputValue()==='Entretien fait.'&&!await ink.getAttribute('d')&&/a changé depuis que ton client a signé/.test(await says(dialog))&&(await says(dialog)).includes('450 €'),'« Reprendre » rend le texte, pas la signature donnée pour 100 €');
      await sign(page,dialog);await press('Terminer l’intervention',dialog);await until(()=>row(id).state==='fini','envoi');await dialog.getByText('Signature · Camille Durand').first().waitFor();
      check(row(id).price===45000&&row(id).work==='Entretien fait.'&&row(id).signature.length>20&&!await report(),'signé de nouveau sous le nouveau prix, il part, et rien n’attend plus sur l’appareil');
    },
    // Le bureau change la fiche pendant que le compte rendu part. Puis l'artisan l'efface pendant un second envoi, que le serveur refuse aussi.
    async croise(){
      const s=await seat('croise',{more:{price:10000}}),{page,context,dialog,report,id}=s;
      let during=()=>office(id,{price:45000});
      await context.setOffline(true);await s.form(s);await dialog.getByLabel('Travail réalisé').fill('Entretien fait.');await sign(page,dialog);await press('Terminer l’intervention',dialog);await dialog.getByText('Il partira au retour du réseau.').waitFor();
      await page.route('**/api/records',async route=>{if(route.request().method()==='POST'){const run=during;during=undefined;await run?.()}await route.continue().catch(()=>{})});
      await context.setOffline(false);await dialog.getByText(/La fiche a changé depuis/).waitFor({timeout:20_000});await page.waitForTimeout(600);
      const sheet=await says(dialog);check(sheet.includes('450 €')&&/La signature ne partira pas/.test(sheet)&&row(id).state==='plan','la fiche change pendant l’envoi : il la voit telle qu’elle est devenue, et décide');
      let release;const gone=new Promise(done=>{release=done});
      during=async()=>{await gone;office(id,{price:50000})};
      await press('Effacer ce compte rendu',dialog);await press('Envoyer maintenant',dialog);await until(()=>!during,'second envoi parti');
      await press('Effacer',dialog);release();await dialog.getByText('500 €').first().waitFor();await page.waitForTimeout(400);
      check(!await report()&&row(id).state==='plan','effacé pendant l’envoi, un compte rendu refusé ne revient pas');
    },
    // Sa session a fini. Il se trompe d'adresse à la reconnexion.
    async adresse(){
      const s=await seat('adresse'),{page,context,capture,main,dialog,report,id}=s;
      await context.setOffline(true);await s.form(s);await dialog.getByLabel('Travail réalisé').fill('Signé par le client');await sign(page,dialog);await press('Terminer l’intervention',dialog);await dialog.getByText('Il partira au retour du réseau.').waitFor();
      revoke('adresse');await context.setOffline(false);await page.goto(site.base+'/');await page.getByText('Un compte rendu attend encore sur cet appareil.').waitFor();
      check(/avec la même adresse pour l’enregistrer : une autre entreprise l’effacerait/.test(await says(main)),'à la connexion, il sait quelle adresse prendre, et ce qui l’effacerait');
      await site.signIn(context,'neuf@exemple.fr');await page.goto(site.base+'/');await page.getByRole('searchbox',{name:/Chercher un métier/}).waitFor();
      check(/Un compte rendu attend encore sur cet appareil.*l’effacera.*déconnecte-toi/.test(await says(main)),'connecté avec une autre adresse, il est prévenu avant de créer une entreprise');
      await capture('autre-adresse',{fullPage:true});
      await press('Se déconnecter',main);await page.getByRole('heading',{name:'Connexion',exact:true}).waitFor();
      check((await report())?.signature.length>20,'il se déconnecte de la mauvaise adresse : le compte rendu signé est toujours là');
      await site.signIn(context,mail('adresse'));await page.goto(site.base+'/');await until(()=>row(id).state==='fini','compte rendu parti',20_000);
      check(row(id).work==='Signé par le client'&&row(id).signature.length>20,'reconnecté avec la bonne, il part');
    },
    // Il écrit sans réseau. La session se termine ailleurs, et un autre onglet l'apprend le premier.
    async saisie(){
      const s=await seat('saisie',{size:'ordinateur'}),{page,context,main,gate,card,report,id}=s;
      await s.away();await press('Terminer',main);await main.getByLabel('Travail réalisé').fill('Long texte en cours');
      revoke('saisie');await context.setOffline(false);
      const two=await context.newPage();await two.goto(site.base+'/');await two.getByRole('heading',{name:'Connexion',exact:true}).waitFor();await page.waitForTimeout(400);
      check(await main.getByLabel('Travail réalisé').inputValue().catch(()=>'')==='Long texte en cours','un autre onglet apprend la fin de la session : la saisie reste à l’écran');
      await sign(page,main);await press('Terminer l’intervention',main);await page.getByText('Un compte rendu attend encore sur cet appareil.').waitFor();
      check((await report())?.ready,'terminée, elle attend la reconnexion');
      await two.close();await site.signIn(context,mail('saisie'));await page.goto(site.base+'/');await until(()=>row(id).state==='fini','compte rendu parti',20_000);
      // Même chose dans l'application ouverte : un envoi parti avant la coupure apprend la fin de la session pendant qu'il écrit.
      await put(page,{...row(id),id:crypto.randomUUID(),rev:0,state:'plan',label:'Second travail',work:'',signature:'',signer:''});await page.reload();await card.getByText('Second travail').waitFor();
      let refuse;const refused=new Promise(done=>{refuse=done});
      await page.route('**/api/records',async route=>{if(route.request().method()==='POST'){await refused;await route.fulfill({status:401,json:{}}).catch(()=>{})}else await route.abort()});
      await page.route('**/api/records?session=1',route=>route.abort());
      await press('Démarrer',card);await hide(page,true);await hide(page,false);await gate.getByRole('heading',{name:'Pas de connexion'}).waitFor();
      await press('Terminer',gate);await gate.getByLabel('Travail réalisé').fill('Écrit pendant l’envoi');revoke('saisie');
      const three=await context.newPage();await three.goto(site.base+'/');await three.getByRole('heading',{name:'Connexion',exact:true}).waitFor();await page.waitForTimeout(400);
      check(await gate.getByLabel('Travail réalisé').inputValue().catch(()=>'')==='Écrit pendant l’envoi','un autre onglet l’apprend avant lui : là aussi, la saisie reste à l’écran');
      await three.close();refuse();await page.getByRole('heading',{name:'Connexion',exact:true}).waitFor();
      check((await s.kept()).includes('Écrit pendant l’envoi'),'la connexion revient au premier plan : ce qu’il écrivait est gardé');
      await page.unroute('**/api/records');await page.unroute('**/api/records?session=1');await site.signIn(context,mail('saisie'));await page.evaluate(()=>window.dispatchEvent(new Event('online')));
      await main.getByRole('button',{name:/Compte rendu à finir/}).waitFor();check(true,'reconnecté sans recharger la page, il le retrouve');
    },
    // « Abandonner » ne perd que ce qui vient d'être écrit.
    async abandon(){
      const s=await seat('abandon'),{page,context,main,dialog,report}=s,close=()=>press('Fermer',dialog.locator('.sheet-head'));
      await s.away();await press('Terminer',main);await main.getByLabel('Travail réalisé').fill('Commencé');await sign(page,main);await press('Retour',main);
      const before=await report();await context.setOffline(false);await main.getByRole('button',{name:/Compte rendu à finir/}).click({timeout:20_000});
      const same=async()=>{const r=await report();return r?.work===before.work&&r.signature===before.signature&&!r.ready};
      await press('Reprendre',dialog);await close();await dialog.waitFor({state:'hidden'});
      check(await same(),'rouvert puis refermé sans rien changer : aucune question, et il est toujours là');
      await main.getByRole('button',{name:/Compte rendu à finir/}).click();await press('Reprendre',dialog);await dialog.getByLabel('Travail réalisé').fill('Autre chose');
      await hide(page,true);await hide(page,false);await s.gate.waitFor({state:'hidden'});await close();await press('Abandonner',dialog);await dialog.waitFor({state:'hidden'});
      check(await same(),'modifié puis abandonné : il redevient comme avant');
    },
    // Le même compte rendu part de deux onglets en même temps.
    async double(){
      const s=await seat('double',{size:'ordinateur'}),{page,context,dialog,report,id}=s,two=await s.tab();
      await context.setOffline(true);await s.form(s);await dialog.getByLabel('Travail réalisé').fill('Une seule fois');await press('Terminer l’intervention',dialog);await dialog.getByText('Il partira au retour du réseau.').waitFor();
      // L'envoi du second onglet arrive au serveur après celui du premier.
      let late=0;await two.page.route('**/api/records',async route=>{if(route.request().method()==='POST'){late++;await until(()=>row(id).state==='fini','premier envoi')}await route.continue().catch(()=>{})});
      await page.route('**/api/records',async route=>{if(route.request().method()==='POST')await until(()=>late,'second envoi parti');await route.continue().catch(()=>{})});
      await context.setOffline(false);await until(()=>row(id).state==='fini','compte rendu parti',20_000);await two.page.waitForTimeout(1500);
      check(late===1&&!await report()&&row(id).rev===2,'parti de deux onglets, il est enregistré une fois, et rien ne dit à tort que la fiche a changé');
    }
  };
  const only=process.argv.slice(2),chosen=Object.entries(trials).filter(([name])=>!only.length||only.includes(name));
  const ends=await Promise.allSettled(chosen.map(([,run])=>run()));
  ends.forEach(({status,reason},i)=>{if(status==='rejected')site.problems.push(chosen[i][0]+' : '+String(reason.message).split('\n').slice(0,6).join(' '))});
});
