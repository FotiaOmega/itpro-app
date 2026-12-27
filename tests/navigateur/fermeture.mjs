// Quitter Burodepoche : Léa ferme son compte, emporte ses fiches, change d'avis, puis le ferme pour de bon.
// La nuit de l'effacement passe sur la vraie application construite. Paul, son voisin, garde tout.
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {journey,sizes,startCompany,until} from './outils.mjs';

for(const size of process.argv[2]?[process.argv[2]]:Object.keys(sizes)){
  console.log('\nFermer son compte, '+size);
  await journey({},async site=>{
    const {check,sqlite}=site,closed=()=>sqlite.prepare("SELECT closed FROM companies WHERE payload LIKE '%Martin Plomberie%'").get()?.closed;
    const entries=()=>sqlite.prepare("SELECT COUNT(*) AS n FROM records WHERE kind='payment'").get().n;
    const lea=await site.visitor('lea@exemple.fr',{size,name:'fermeture'}),{page,capture,open}=lea,dialog=page.getByRole('dialog');
    const press=(label,place=dialog)=>place.getByRole('button',{name:label,exact:true}).click();
    const sheet=(label,where=page)=>where.locator('#modal-heading').getByText(label,{exact:true}).waitFor();
    const says=async(place=dialog)=>(await place.innerText()).replace(/\s+/g,' ');
    const wide=()=>page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog')].every(box=>box.scrollWidth<=box.clientWidth));
    const post=(who,path,body)=>who.evaluate(async([path,body])=>{
      const {space}=await (await fetch('/api/records')).json();
      const answer=await fetch(path,{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json','X-App-Request':'manager','X-App-Space':space}});
      return answer.status;
    },[path,body]);
    const person=name=>({id:randomUUID(),rev:0,kind:'person',name,phone:'',email:'',plan:'Particulier',street:'3 rue des Lilas',city:'68100 Mulhouse',notes:''});
    const gone=page.getByRole('heading',{name:'Ton compte est fermé'}),home=page.getByRole('heading',{name:'Bonjour Léa'});

    // Paul travaille à côté, dans son propre espace.
    const paul=await site.visitor('paul@exemple.fr',{size,name:'voisin'});
    await startCompany(site,paul.page,{trade:'Coiffeur à domicile',name:'Salon Paul',contact:'Paul Petit'});
    await post(paul.page,'/api/records',{row:person('Cliente de Paul'),remove:false});

    // Léa a une cliente, un travail terminé et un règlement.
    await startCompany(site,page);
    const day=await page.evaluate(()=>new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris'}).format(new Date()));
    const later=days=>new Date(Date.parse(day+'T12:00Z')+days*86_400_000).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
    const client=person('Camille Durand'),job={id:randomUUID(),rev:0,kind:'visit',clientId:client.id,service:'custom',label:'Remplacement du chauffe-eau',date:day,time:'09:00',minutes:60,state:'fini',place:'onsite',price:10000,travel:2000,parts:0,work:'',signature:'',signer:''};
    const codes=[await post(page,'/api/records',{row:client,remove:false}),await post(page,'/api/records',{row:job,remove:false}),
      await post(page,'/api/records',{payment:{action:'take',seq:1,target:job.id,rev:1,day,method:'Carte',amount:12000,rate:0}})];
    check(codes.every(code=>code===200),'une cliente, un travail terminé et son règlement');
    // Son deuxième appareil : un formulaire y est ouvert, à moitié rempli.
    const other=await site.visitor('lea@exemple.fr',{size:size==='telephone'?'ordinateur':'telephone',name:'fermeture-2'}),second=other.page;
    await second.goto(site.base+'/');
    await second.getByRole('heading',{name:'Bonjour Léa'}).waitFor();
    await second.getByRole('button',{name:'Ajouter',exact:true}).click();
    await second.getByRole('dialog').getByRole('button',{name:'Client',exact:true}).click();
    await second.getByRole('dialog').getByLabel('Nom ou raison sociale').fill('Cliente en cours de saisie');

    // Première demande : le journal n'est pas encore dans une archive complète.
    await page.reload();await home.waitFor();
    await open('Réglages');
    await press('Fermer mon compte',page.getByRole('main'));
    await sheet('Fermer mon compte');
    check(/Prépare d’abord ton dossier/.test(await says())&&!await dialog.getByRole('button',{name:'Fermer mon compte'}).count(),'avec un règlement hors de l’archive, le dossier passe d’abord');
    await capture('dossier-avant');
    check(await post(page,'/api/closing',{close:true})===422&&closed()===null,'le serveur refuse aussi de fermer sans cette archive');
    await press('Préparer mon dossier');
    await sheet('Emporter mes fiches');
    const prepare=dialog.getByRole('button',{name:'Préparer le dossier',exact:true});
    const consent=dialog.getByRole('checkbox',{name:/Je confirme que je veux ce ZIP non chiffré/});
    const alternative=dialog.getByRole('button',{name:'Créer une sauvegarde chiffrée'});
    check(await prepare.isDisabled()&&await alternative.isVisible()&&await wide(),'avertissement et alternative chiffrée avant toute préparation');
    await consent.check();
    await consent.uncheck();
    check(await prepare.isDisabled()&&entries()===1,'retirer son accord bloque le ZIP et ne crée aucune archive');
    await consent.check();
    await press('Préparer le dossier');
    const link=dialog.getByRole('link',{name:'Télécharger le dossier'});
    const [file]=await Promise.all([page.waitForEvent('download'),link.click()]);
    check(readFileSync(await file.path()).subarray(0,2).toString()==='PK'&&entries()===2,'le dossier est téléchargé, et le journal garde la trace de l’archive');
    await press('Revenir à la fermeture du compte');
    await sheet('Fermer mon compte');
    const asked=await says();
    check(asked.includes('Jusqu’au '+later(30)+' inclus')&&/factures 10 ans/.test(asked),'la fenêtre donne le dernier jour et rappelle ce qu’il faut garder');
    check(await wide(),'la fenêtre tient dans la largeur de l’écran');
    await capture('demande');
    await press('Fermer mon compte');
    check(await dialog.locator('input:invalid').count()===1&&closed()===null,'sans la case cochée, rien ne se ferme');
    await dialog.getByLabel('J’ai mon dossier, ou je n’en ai pas besoin').check();
    await press('Fermer mon compte');
    await gone.waitFor();
    check(Math.abs(Date.now()-closed())<60_000,'le compte est fermé dans la base');
    check(await page.evaluate(()=>document.activeElement?.textContent)==='Ton compte est fermé','le lecteur d’écran arrive sur le titre de la page');
    check((await says(page.getByRole('main'))).includes('Jusqu’au '+later(30)+' inclus')&&await wide(),'la page redonne le dernier jour, sans déborder');
    await capture('ferme');
    if(size==='ordinateur'){
      await page.keyboard.press('Control+k');
      await page.waitForTimeout(300);
      check(!await dialog.count(),'la recherche au clavier ne s’ouvre plus');
    }

    // Le deuxième appareil enregistre trop tard.
    await second.getByRole('dialog').getByRole('button',{name:'Enregistrer',exact:true}).click();
    await second.getByRole('heading',{name:'Ton compte est fermé'}).waitFor();
    check(!sqlite.prepare("SELECT 1 FROM records WHERE payload LIKE '%en cours de saisie%'").get(),'l’autre appareil arrive sur la même page, et n’a rien enregistré');

    // Le dossier se prépare encore, sans nouvelle ligne au journal.
    await press('Emporter mes fiches',page.getByRole('main'));
    await sheet('Emporter mes fiches');
    check(!/sauvegarde chiffrée/.test(await says()),'la sauvegarde chiffrée n’est plus proposée');
    check(await prepare.isDisabled()&&!await consent.isChecked(),'compte fermé, chaque ZIP demande encore confirmation');
    await consent.check();
    await press('Préparer le dossier');
    const [again]=await Promise.all([page.waitForEvent('download'),link.click()]);
    check(!!await again.path()&&entries()===2,'le dossier se prépare encore, et le journal ne change pas');
    await dialog.locator('.file-ready').getByRole('button',{name:'Fermer',exact:true}).click();

    // Léa change d'avis.
    await press('Rouvrir mon compte',page.getByRole('main'));
    await home.waitFor();
    check(closed()===null&&/Ton compte est rouvert/.test(await page.getByRole('status').first().innerText()),'le compte rouvert retrouve son accueil');
    check(await post(page,'/api/records',{row:person('Nouvelle cliente'),remove:false})===200,'il enregistre de nouveau');

    // Puis elle le ferme pour de bon.
    await page.reload();await home.waitFor();
    await open('Réglages');
    await press('Fermer mon compte',page.getByRole('main'));
    await dialog.getByLabel('J’ai mon dossier, ou je n’en ai pas besoin').check();
    await press('Fermer mon compte');
    await gone.waitFor();
    const night=async()=>(await (await fetch(site.base+'/cdn-cgi/local/scheduled?format=json')).json()).outcome;
    // Ses deux clientes, son travail, son règlement et la trace de l'archive.
    const mine=()=>sqlite.prepare("SELECT GROUP_CONCAT(kind,' ') AS kinds FROM (SELECT r.kind AS kind FROM records r JOIN companies c ON c.id=r.owner WHERE c.payload LIKE '%Martin Plomberie%' ORDER BY r.kind)").get().kinds;
    const all='payment payment person person visit';
    check(await night()==='ok'&&mine()===all,'la nuit suivante, rien n’est encore effacé ('+mine()+')');
    sqlite.prepare('UPDATE companies SET closed=closed-? WHERE closed IS NOT NULL').run(29*86_400_000);
    check(await night()==='ok'&&mine()===all,'29 jours plus tard non plus');
    sqlite.prepare('UPDATE companies SET closed=closed-? WHERE closed IS NOT NULL').run(3*86_400_000);
    check(await night()==='ok','la nuit de l’effacement se termine bien');
    const left=['accounts','companies','members','records','sessions'].map(table=>sqlite.prepare('SELECT COUNT(*) AS n FROM '+table).get().n);
    check(left.join(' ')==='1 1 1 1 1'&&!closed(),'il ne reste que Paul : un compte, une entreprise, une fiche ('+left.join(' ')+')');
    check(!site.journal().includes('@exemple.fr')&&site.journal().includes('closing_mail_failed'),'sans service d’envoi, le journal note l’e-mail raté, sans l’adresse');

    await page.reload();
    await page.getByRole('heading',{name:'Connexion',exact:true}).waitFor();
    check(true,'Léa retrouve l’écran de connexion');
    await paul.page.reload();
    await paul.page.getByRole('heading',{name:'Bonjour Paul'}).waitFor();
    check(await until(async()=>await post(paul.page,'/api/records',{row:person('Autre cliente'),remove:false})===200,'écriture de Paul'),'Paul travaille comme avant');
  });
}
