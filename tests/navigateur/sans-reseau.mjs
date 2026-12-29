// Travailler sans réseau : la journée se lit, un travail se termine, rien ne se perd et rien ne reste après la déconnexion.
// Léa, plombière, et Paul, coiffeur à domicile, sont au téléphone. Nora, graphiste, est sur ordinateur. Le réseau est coupé par le navigateur.
import {customer,dayOf,hide as hiding,job,journey,post,put,sign as signing,startCompany,until} from './outils.mjs';

const offline=/ERR_INTERNET_DISCONNECTED|ERR_FAILED|Failed to fetch|Failed to load|status of 503/;
const people=[
  {email:'lea@exemple.fr',size:'telephone',trade:'Plombier',contact:'Léa Martin',company:'Martin Plomberie',next:/Prochaine intervention/,finish:'Terminer l’intervention'},
  {email:'paul@exemple.fr',size:'telephone',trade:'Coiffeur à domicile',contact:'Paul Petit',company:'Salon Petit',next:/Prochain rendez-vous/,finish:'Terminer le rendez-vous'},
  {email:'nora@exemple.fr',size:'ordinateur',trade:'Graphiste',contact:'Nora Klein',company:'Studio Klein',next:/Prochaine mission/,finish:'Terminer la mission'}
];
await journey({accounts:[...people.map(p=>p.email),'suivant@exemple.fr']},async site=>{
  const {check,sqlite}=site;
  async function seat(person){
    const {page,context,capture,open}=await site.visitor(person.email,{size:person.size,name:'sans-reseau-'+person.email.split('@')[0],expected:offline});
    const main=page.getByRole('main'),dialog=page.getByRole('dialog'),gate=page.locator('dialog.privacy-gate'),card=main.locator('.next-job').first(),first=person.contact.split(' ')[0];
    const press=(name,place=page)=>place.getByRole('button',{name,exact:true}).click(),says=async(place=page.locator('body'))=>(await place.innerText()).replace(/\s+/g,' ');
    const home=()=>page.getByRole('heading',{name:'Bonjour '+first}).waitFor(),away=()=>page.getByRole('heading',{name:'Pas de connexion'}).waitFor();
    // Ce que l'appareil garde, et ce que la base a reçu.
    const kept=()=>page.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(localStorage)))),reports=()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('burodepoche.compte-rendu.')).length);
    const row=id=>JSON.parse(sqlite.prepare('SELECT payload FROM records WHERE id=?').get(id).payload);
    const hide=hidden=>hiding(page,hidden),sign=place=>signing(page,place);
    await startCompany(site,page,{trade:person.trade,name:person.company,contact:person.contact});
    const client=customer(),visit=(label,more)=>job(client,label,more);
    const jobs={one:visit('Premier travail'),two:visit('Deuxième travail',{time:'14:00'}),three:visit('Travail de demain',{date:dayOf(1)}),far:visit('Travail lointain',{date:dayOf(2)})};
    await put(page,client,...Object.values(jobs));
    await page.reload();await card.waitFor();
    // L'application se range d'elle-même quelques secondes après l'ouverture.
    await until(()=>page.evaluate(async()=>!!await caches.match('/')&&!!(await navigator.serviceWorker.getRegistration())?.active),'application rangée sur l’appareil');
    return {...person,page,context,capture,open,main,dialog,gate,card,press,says,home,away,kept,reports,row,hide,sign,jobs,first};
  }
  const seats=await Promise.all(people.map(seat)),[lea,paul,nora]=seats;

  // Fermée, puis rouverte sans réseau : la journée est là, un travail se termine et part tout seul au retour du réseau.
  await Promise.all(seats.map(async s=>{
    const {page,context,capture,main,card,press,says,away,kept,reports,row,sign,jobs,first,finish,next}=s;
    // Les identifiants et l'heure sont tirés au hasard : « 987 » peut s'y trouver sans être un prix.
    const stored=(await kept()).replace(/[0-9a-f-]{36,}/g,'').replace(/(at\W+)\d+/g,'$1'),found=['987','Digicode','camille@exemple.fr','Travail lointain'].filter(secret=>stored.includes(secret));
    check(stored.includes('Camille Durand')&&stored.includes('3 rue des Lilas')&&!found.length,first+' : l’appareil garde le nom et l’adresse, jamais un prix, une note ou un e-mail'+(found.length?' : '+found.join(', '):''));
    check(!await page.evaluate(async()=>{for(const name of await caches.keys())for(const {url} of await (await caches.open(name)).keys())if(new URL(url).pathname.startsWith('/api'))return true;return false}),first+' : aucune réponse du serveur n’est rangée avec les fichiers de l’application');
    await context.setOffline(true);await page.goto(site.base+'/');await away();
    const list=await says(main);
    check(/Aujourd’hui 10:00 1 h Premier travail Camille Durand 3 rue des Lilas, 68100 Mulhouse/.test(list)&&/Demain 10:00 1 h Travail de demain/.test(list)&&!list.includes('lointain')&&!list.includes('€'),first+' : rouverte sans réseau, l’application montre aujourd’hui et demain, sans prix');
    check(await main.getByRole('link',{name:'Appeler'}).count()===3&&await main.getByRole('button',{name:'Terminer'}).count()===2,first+' : appeler partout, terminer seulement aujourd’hui');
    await capture('journee',{fullPage:true});
    // L'aide fait partie de ce que l'appareil a rangé : elle répond aussi sans réseau, avec les mots du métier.
    const help=page.locator('.help-panel');
    await press('Aide');await help.getByRole('heading',{name:'Ta journée sans réseau'}).waitFor();
    await help.getByRole('button',{name:'Comment terminer '+finish.replace(/^Terminer (l’|le |la )/,first==='Paul'?'un ':'une ')+' sans réseau ?'}).click();
    check(/Touche « Terminer »/.test(await says(help)),first+' : l’aide répond aussi sans réseau');
    await help.getByRole('button',{name:'Fermer l’aide'}).first().click();
    await main.getByRole('button',{name:'Terminer'}).first().click();
    await main.getByLabel('Travail réalisé').fill('Travail fait sans réseau.');await sign(main);
    await capture('compte-rendu',{fullPage:true});
    await press(finish,main);
    await main.getByText('Compte rendu gardé sur cet appareil. Il partira au retour du réseau.').waitFor();
    await capture('garde',{fullPage:true});
    await page.goto(site.base+'/');await away();
    check((await says(main)).includes('Compte rendu gardé sur cet appareil')&&await reports()===1,first+' : refermée puis rouverte, le compte rendu est toujours là');
    await context.setOffline(false);await card.waitFor({timeout:20_000});
    await until(async()=>await reports()===0,'compte rendu parti',20_000);
    const {state,work,signature,signer,rev,price}=row(jobs.one.id);
    check(state==='fini'&&work==='Travail fait sans réseau.'&&signature.length>20&&signer==='Camille Durand'&&rev===2&&price===98700,first+' : au retour du réseau, il part seul, signé, sur la bonne fiche');
    await until(async()=>next.test(await says(card))&&(await says(card)).includes('Deuxième travail'),'accueil à jour');
    check(!(await says(main)).includes('Compte rendu à envoyer'),first+' : l’accueil passe au travail suivant');
  }));

  // Léa a l'application ouverte dans une cave. Le client signe, le téléphone se verrouille, le réseau revient plus tard.
  const cellar=async()=>{
    const {page,context,capture,main,dialog,gate,press,says,home,kept,reports,row,hide,sign,jobs}=lea;
    await context.setOffline(true);await hide(true);await hide(false);
    await gate.getByRole('heading',{name:'Pas de connexion'}).waitFor();
    const {width,left}=await gate.evaluate(el=>{const {width,left}=el.getBoundingClientRect();return {width,left}});
    check(width>340&&left>=0&&await gate.evaluate(el=>el.scrollWidth<=el.clientWidth),'téléphone rallumé sans réseau : l’écran tient dans la largeur');
    check((await says(gate)).includes('Deuxième travail')&&await main.isHidden(),'la journée remplace le verrou, le reste demeure caché');
    await capture('verrou');
    // Le réseau revient, et la vérification de sa session est déjà partie quand elle touche « Terminer » : la réponse ne ferme pas sa saisie.
    const slowly=route=>setTimeout(()=>route.continue().catch(()=>{}),1000);
    await page.route('**/api/**',slowly);await context.setOffline(false);
    await gate.getByRole('button',{name:'Terminer'}).first().click();
    await page.waitForTimeout(1600);
    check(await gate.getByLabel('Travail réalisé').isVisible(),'une réponse en retard ne ferme pas la saisie');
    await page.unroute('**/api/**',slowly);await context.setOffline(true);
    await gate.getByLabel('Travail réalisé').fill('Joint remplacé');await sign(gate);
    await hide(true);
    check(await gate.locator('.pocket').evaluate(el=>getComputedStyle(el).visibility)==='hidden','téléphone verrouillé : l’aperçu des applications ne montre pas les clients');
    await hide(false);
    check(await gate.getByLabel('Travail réalisé').inputValue()==='Joint remplacé'&&(await kept()).includes('Joint remplacé'),'verrouillé pendant la saisie, le texte est encore à l’écran, et gardé');
    // Le réseau revient pendant la saisie : rien ne remplace cet écran.
    await context.setOffline(false);await page.waitForTimeout(1500);
    check(await gate.getByLabel('Travail réalisé').isVisible(),'le réseau revient pendant la saisie : l’écran ne bouge pas');
    await press('Retour',gate);await gate.waitFor({state:'hidden'});await home();
    await main.getByRole('button',{name:/Compte rendu à finir/}).waitFor();
    check(row(jobs.two.id).state==='plan','un compte rendu commencé ne part jamais seul');
    await capture('a-finir',{fullPage:true});
    await main.getByRole('button',{name:/Compte rendu à finir/}).click();await press('Reprendre',dialog);
    check(await dialog.getByLabel('Travail réalisé').inputValue()==='Joint remplacé'&&(await dialog.locator('.pad-sign path').last().getAttribute('d')??'').length>20,'« Reprendre » rend le texte et la signature');
    // Terminé sans réseau depuis l'application, et le téléphone rentre aussitôt dans la poche.
    await context.setOffline(true);
    await dialog.getByLabel('Travail réalisé').fill('Joint remplacé, essai fait.');
    await press('Terminer l’intervention',dialog);await hide(true);await hide(false);
    await gate.getByText('Compte rendu gardé sur cet appareil').waitFor();
    await context.setOffline(false);await gate.waitFor({state:'hidden',timeout:20_000});
    await until(async()=>await reports()===0&&row(jobs.two.id).state==='fini','compte rendu parti',20_000);
    check(row(jobs.two.id).work==='Joint remplacé, essai fait.'&&row(jobs.two.id).signature.length>20,'terminé puis verrouillé aussitôt : il part au retour du réseau, fiche ouverte');
    check((await says(dialog)).includes('Joint remplacé, essai fait.')&&!(await says(dialog)).includes('gardé sur cet appareil'),'la fiche ouverte montre le travail terminé');
    await capture('fiche-terminee');
  };

  // Paul : la réponse du serveur se perd, puis le salon change la fiche pendant qu'un compte rendu signé attend.
  const lost=async()=>{
    const {page,context,capture,main,dialog,card,press,home,kept,reports,row,sign,jobs}=paul;
    await card.getByRole('button',{name:'Démarrer'}).waitFor();
    await card.getByRole('button').first().click();await press('Terminer et faire signer',dialog);
    // Le serveur répond non : son message s'affiche, la saisie reste, et le compte rendu redevient un brouillon qui ne repart pas tout seul.
    await page.route('**/api/records',route=>route.request().method()==='POST'?route.fulfill({status:422,json:{message:'Refus de l’essai.'}}):route.continue());
    await dialog.getByLabel('Travail réalisé').fill('Coupe et brushing');await press('Terminer le rendez-vous',dialog);
    await dialog.getByRole('alert').filter({hasText:'Refus de l’essai.'}).waitFor();
    check(await dialog.getByLabel('Travail réalisé').inputValue()==='Coupe et brushing'&&/Coupe et brushing/.test(await kept())&&!/"ready\W+true/.test(await kept()),'le serveur refuse : la saisie reste, et rien ne repart sans un nouvel appui');
    await page.unroute('**/api/records');
    // Au second appui, la fiche s'enregistre, mais la réponse se perd en route.
    await page.route('**/api/records',async route=>{if(route.request().method()!=='POST')return route.continue();await route.fetch();await route.abort()});
    await press('Terminer le rendez-vous',dialog);
    await dialog.getByText('Compte rendu gardé sur cet appareil').waitFor();
    check(row(jobs.two.id).rev===2,'la réponse s’est perdue : le serveur a pourtant la fiche');
    await page.unroute('**/api/records');
    await until(async()=>await reports()===0,'doublon reconnu',20_000);
    check(row(jobs.two.id).rev===2&&row(jobs.two.id).work==='Coupe et brushing','au retour, l’application voit qu’il est déjà arrivé et ne l’envoie pas deux fois');
    await press('Fermer',dialog.locator('.sheet-head'));

    const other={...jobs.three,date:jobs.one.date,time:'16:00',label:'Coloration'};
    await post(page,'/api/records',{row:{...other,rev:1},remove:false});
    await page.reload();await home();await card.getByText('Coloration').waitFor();
    await context.setOffline(true);await press('Démarrer',card);await main.getByRole('button',{name:'Terminer'}).waitFor();
    await capture('demarrer-sans-reseau');
    // Le nom de l'application reste lisible à côté de « Hors ligne », même sur un petit téléphone.
    const hidden=[];
    for(const width of [390,375,360,320]){
      await page.setViewportSize({width,height:844});
      if(await page.evaluate(()=>{const [name,mode]=['.brand','.mode'].map(q=>document.querySelector('.mobile-top '+q)),text=document.createRange();text.selectNodeContents(name);return text.getBoundingClientRect().right>mode.getBoundingClientRect().left-4}))hidden.push(width);
    }
    await page.setViewportSize({width:390,height:844});
    check(!hidden.length,'« Hors ligne » ne recouvre pas le nom de l’application'+(hidden.length?', sauf à '+hidden.join(', ')+' px':''));
    await main.getByRole('button',{name:'Terminer'}).click();
    await dialog.getByLabel('Travail réalisé').fill('Coloration faite');await sign(dialog);await press('Terminer le rendez-vous',dialog);
    await dialog.getByText('Il partira au retour du réseau.').waitFor();
    await capture('fiche-gardee');
    sqlite.prepare("UPDATE records SET revision=3,payload=json_set(payload,'$.rev',3,'$.price',12300) WHERE id=?").run(other.id);
    await context.setOffline(false);await dialog.getByText(/La fiche a changé depuis/).waitFor({timeout:20_000});
    check(row(other.id).state==='plan'&&await reports()===1&&/La signature ne partira pas : ton client n’a pas vu ce changement/.test((await dialog.innerText()).replace(/\s+/g,' ')),'fiche changée ailleurs depuis la signature : rien ne part sans l’accord de Paul, et l’écran dit ce qui ne partira pas');
    await capture('fiche-changee');
    await press('Envoyer maintenant',dialog);
    await until(async()=>row(other.id).state==='fini'&&await reports()===0,'envoi demandé');
    check(row(other.id).price===12300&&row(other.id).work==='Coloration faite'&&!row(other.id).signature,'« Envoyer maintenant » garde le nouveau prix et ajoute le texte, jamais la signature donnée pour l’ancien');
  };

  // Nora se déconnecte avec un compte rendu qui attend. Puis sa session se ferme d'ailleurs.
  const leaving=async()=>{
    const {page,context,capture,open,main,dialog,card,press,says,home,kept,reports,row,hide,jobs}=nora;
    const finish=async text=>{
      await context.setOffline(true);await card.getByRole('button').first().click();
      await press('Terminer et faire signer',dialog);await dialog.getByLabel('Travail réalisé').fill(text);await press('Terminer la mission',dialog);
      await dialog.getByText('Il partira au retour du réseau.').waitFor();await press('Fermer',dialog.locator('.sheet-head'));
    };
    await finish('Maquette livrée');
    // La base refuse encore : le compte rendu reste, réseau revenu ou non.
    const refuse=async()=>{
      await page.route('**/api/records',route=>route.request().method()==='POST'?route.fulfill({status:503,json:{message:'Enregistrement non confirmé.'}}):route.continue());
      await context.setOffline(false);await until(async()=>!(await says()).includes('Connexion interrompue'),'réseau revenu',20_000);
    };
    await refuse();
    await open('Réglages');await press('Se déconnecter',main);
    const warned=page.getByRole('alert').filter({hasText:'Un compte rendu attend encore sur cet appareil'});await warned.waitFor();
    check(await reports()===1,'premier appui sur « Se déconnecter » : prévenue, rien n’est perdu');
    await capture('deconnexion');
    await page.unroute('**/api/records');
    // Sa session est fermée depuis un autre appareil pendant que l'application est en arrière-plan : la journée s'efface, le compte rendu l'attend.
    await hide(true);
    sqlite.prepare('DELETE FROM sessions WHERE account=(SELECT id FROM accounts WHERE email=?)').run(nora.email);
    // La lecture des fiches traîne : la vérification de la session suffit, et la journée gardée ne s'affiche pas à sa place.
    const late=route=>setTimeout(()=>route.continue().catch(()=>{}),4000);
    await page.route('**/api/records',late);await hide(false);
    await page.getByText('Un compte rendu attend encore sur cet appareil.').waitFor({timeout:3000});
    check(!/Travail de demain/.test(await kept()+await says())&&await reports()===1,'session fermée d’ailleurs : la journée s’efface, le compte rendu l’attend');
    await page.unroute('**/api/records',late);
    await capture('reconnexion',{fullPage:true});
    await site.signIn(context,nora.email);await page.goto(site.base+'/');await home();
    await until(async()=>await reports()===0,'compte rendu parti',20_000);
    check(row(jobs.two.id).work==='Maquette livrée','reconnectée avec la même adresse, il part');

    // Une autre entreprise s'ouvre dans ce navigateur : rien de Nora ne reste, même un compte rendu qui attendait. Puis elle se déconnecte.
    await page.evaluate(()=>{localStorage.setItem('autre','à garder')});
    await finish('Logo de Nora');
    sqlite.prepare('DELETE FROM sessions WHERE account=(SELECT id FROM accounts WHERE email=?)').run(nora.email);
    await context.setOffline(false);await page.getByText('Un compte rendu attend encore sur cet appareil.').waitFor({timeout:20_000});
    await site.signIn(context,'suivant@exemple.fr');
    await startCompany(site,page,{trade:'Graphiste',name:'Studio Suivant',contact:'Sam Suivant'});
    check(!/Camille|Logo de Nora/.test(await kept())&&!await reports(),'une autre entreprise s’ouvre : rien de Nora n’est resté, même son compte rendu');
    // Un compte rendu attend encore : fermer son compte est refusé, se déconnecter demande un second appui.
    const guest=customer({name:'Alix Perrin'});
    await put(page,guest,job(guest,'Affiche'));
    await page.reload();await card.waitFor();await finish('Affiche livrée');await refuse();
    await open('Réglages');await press('Fermer mon compte',main);await dialog.getByLabel('J’ai mon dossier, ou je n’en ai pas besoin').check();await press('Fermer mon compte',dialog);
    await dialog.getByRole('alert').filter({hasText:'Un compte rendu attend encore sur cet appareil'}).waitFor();
    check(!sqlite.prepare('SELECT count(*) AS n FROM companies WHERE closed IS NOT NULL').get().n&&await reports()===1,'un compte ne se ferme pas tant qu’un compte rendu attend');
    await press('Fermer',dialog.locator('.sheet-head'));await press('Abandonner',dialog);
    await press('Se déconnecter',main);await warned.waitFor();await press('Se déconnecter',main);
    await page.getByRole('heading',{name:/Bienvenue|Connexion|Ouvre/}).first().waitFor();
    check(await kept()==='{"autre":"à garder"}','second appui sur « Se déconnecter » : l’appareil ne garde plus rien de Burodepoche');
    await context.setOffline(true);await page.goto(site.base+'/');
    await page.getByRole('heading',{name:'Connexion indisponible'}).waitFor();
    check(!(await says()).includes('Suivant'),'rouverte sans réseau après la déconnexion : aucune fiche');
  };
  const trials=[['cave',cellar],['réponse perdue',lost],['départ',leaving]];
  for(const {status,reason} of await Promise.allSettled(trials.map(([,run])=>run())))if(status==='rejected')site.problems.push(String(reason.message).split('\n').slice(0,6).join(' '));

  // L'appareil refuse de garder : l'application ne dit jamais « gardé », la saisie reste à l'écran.
  const {page,context,dialog,press}=await (async()=>{
    const s=await site.visitor(lea.email,{size:'telephone',name:'sans-reseau-refus',expected:offline}),press=(name,place)=>place.getByRole('button',{name,exact:true}).click();
    await s.page.addInitScript(()=>{Storage.prototype.setItem=()=>{throw new DOMException('plein','QuotaExceededError')}});
    return {...s,dialog:s.page.getByRole('dialog'),press};
  })();
  await page.goto(site.base+'/');await page.locator('.next-job').getByRole('button').first().click();
  await context.setOffline(true);await press('Terminer et faire signer',dialog);
  await dialog.getByLabel('Travail réalisé').fill('Texte à ne pas perdre');await press('Terminer l’intervention',dialog);
  await dialog.getByText(/Enregistrement non confirmé/).waitFor();
  check(await dialog.getByLabel('Travail réalisé').inputValue()==='Texte à ne pas perdre'&&!(await dialog.innerText()).includes('gardé'),'appareil qui refuse de garder : la saisie reste à l’écran, sans fausse promesse');
});
