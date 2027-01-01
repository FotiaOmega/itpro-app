// L'aide, dans les moments où l'on hésite : une fiche à moitié remplie, une coupure pendant un règlement, un module masqué, un téléphone sans voix…
// Chaque personne a son navigateur et avance en même temps que les autres. Toutes les fiches sont inventées.
// Un Chromium aux dimensions d'un téléphone n'est pas un vrai téléphone : le clavier qui s'ouvre et la voix y sont imités.
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {arrived,followGuide,inSight,journey,legal,nextGesture,observe,post,startCompany,until} from './outils.mjs';

const person=(name='Mme Test',more={})=>({id:randomUUID(),rev:0,kind:'person',name,phone:'06 00 00 00 01',email:'test@exemple.fr',plan:'Particulier',street:'2 rue du Test',city:'68000 Colmar',notes:'',...more});
const visit=(clientId,date,more={})=>({id:randomUUID(),rev:0,kind:'visit',clientId,service:'custom',label:'Pose d’essai',date,time:'09:00',minutes:60,state:'fini',place:'onsite',price:50000,travel:0,parts:0,work:'',signature:'',signer:'',...more});
// Un devis tel que l'écran l'envoie. Le numéro est donné par le serveur.
const quote=(clientId,day,more={})=>({id:randomUUID(),rev:0,kind:'quote',clientId,seq:0,label:'Pose d’essai',date:day,until:day,place:'onsite',address:'',lines:[{label:'Pose d’essai',qty:1,unit:10000,rate:0}],timing:'',waste:'',note:'',fee:0,housing:false,deposit:0,withdrawal:'services',refused:'',accepted:'',signer:'',signature:'',early:false,issuer:null,buyer:'',buyerAddress:'',buyerContact:'',...more});
const today=()=>new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris'}).format(new Date());
// Les voix de l'appareil, imitées : l'essai choisit lesquelles existent, et garde ce qui a été dit.
const voices=list=>`window.dites=[];window.coupures=0;
  Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>${JSON.stringify(list)},addEventListener(){},removeEventListener(){},cancel(){window.coupures++;clearTimeout(this.fin)},speak(phrase){window.dites.push(phrase.text);this.fin=setTimeout(()=>phrase.onend?.(),1500)}}});
  window.SpeechSynthesisUtterance=function(text){this.text=text};`;
// Le clavier d'un téléphone réduit seulement la zone visible : la page garde sa taille.
const keyboard=`(()=>{const v=window.visualViewport;let covered=0;Object.defineProperty(v,'height',{get:()=>innerHeight-covered});window.clavier=px=>{covered=px;v.dispatchEvent(new Event('resize'))}})()`;

const scenes={
  // 01, 05, 10 : le premier devis d'essai, avec les seules indications affichées, sans rien écrire ni envoyer.
  async exercice(site,{seat,check}){
    const {page,press,dialog,owned,home,seed,all,calls,capture,follow}=await seat('Plombier');
    check(await page.getByRole('button',{name:'Découvrir avec un exemple'}).isVisible()&&await page.getByRole('button',{name:'Commencer directement'}).isVisible(),'le choix entre l’exemple et « Commencer directement » est sur l’accueil');
    const before=owned();calls.length=0;
    await press('Découvrir avec un exemple');
    const number=text=>text.match(/(?:Écris|par|Remets) (\d+)/)[1],pick=async()=>{await dialog.getByPlaceholder('Nom, ou début du nom').fill('Mul');await dialog.getByRole('button',{name:/Mme Muller/}).click()};
    const run=await follow(now=>/client\./.test(now.mark)?pick:now.mark==='line.label'?'Réparer une fuite':/^(line\.(price|qty)|quote\.deposit)$/.test(now.mark)&&/Écris|Remplace|Remets/.test(now.words)?number(now.words):undefined);
    check(run.end==='Tu as préparé ton premier devis d’essai. Aucun client n’a été contacté.'&&!run.hidden.length,'l’exercice va au bout en '+run.read.length+' gestes, avec les seules consignes affichées'+(run.why?' : '+run.why:'')+run.hidden.join(', '));
    check(run.read.some(t=>/Soit 300 €.*Personne n’a encore payé/.test(t))&&run.read.some(t=>/passe à 1 250 €/.test(t)),'il montre les 300 € demandés, sans paiement, puis 1 250 € après la correction');
    const paper=(await dialog.innerText()).replace(/\s+/g,' ');
    check(/EXEMPLE/.test(paper)&&/Mme Muller/.test(paper)&&/1 000 €/.test(paper)&&/300 €/.test(paper)&&!/D-0/.test(paper),'le devis est marqué « EXEMPLE », sans numéro : 1 000 €, dont 300 € d’acompte');
    await capture('exercice-fin');
    // Le reste de l'écran est là, mais rien n'y agit, même au clavier.
    await dialog.locator('.sheet-head').getByRole('button',{name:'Fermer',exact:true}).click();
    const clients=page.getByRole('navigation',{name:'Navigation principale'}).getByRole('button',{name:'Clients',exact:true});
    await clients.focus();await page.keyboard.press('Enter');
    check(await page.getByText('Pendant l’entraînement, seul le devis fonctionne. Ce bouton n’a rien fait.').isVisible(),'un autre bouton, touché au clavier, dit qu’il n’a rien fait');
    check(await page.locator('.practice').getByText('Entraînement',{exact:true}).isVisible()&&!calls.length&&owned()===before,'« Entraînement » reste affiché, aucune demande n’est partie et la base n’a pas bougé');
    await page.locator('.practice').getByRole('button',{name:/Quitter/}).click();await home();
    check(!/Muller|EXEMPLE|Entraînement|Camille Essai/.test(await page.locator('body').innerText())&&!calls.length,'de retour dans l’espace, plus aucune trace de la cliente inventée');
    // Le premier vrai devis porte le numéro 1 : l'exercice n'en a pris aucun.
    const own=person('Mme Vraie');
    await seed([legal,own,quote(own.id,today())]);
    check(all('quote').length===1&&all('quote')[0].seq===1&&all('person').length===1,'le premier vrai devis porte le numéro 1');
  },
  // 02, 04 et la fiche à moitié remplie : l'aide s'ouvre, guide, explore, et la saisie reste là, au signe près.
  async saisie(site,{seat,check}){
    const {page,press,panel,dialog,bar,all,owned,seed,calls,help,ask,says,capture}=await seat('Plombier'),client=person();
    await seed([client,visit(client.id,today())]);
    await press('Ajouter');await press('Client',dialog);
    const fill={'Nom ou raison sociale':'Mme Moitié','Téléphone':'06 11','Notes internes':'Entrée par la cour'};
    for(const [name,text] of Object.entries(fill))await dialog.getByLabel(name,{exact:true}).fill(text);
    const kept=async()=>(await Promise.all(Object.entries(fill).map(async([name,text])=>await dialog.getByLabel(name,{exact:true}).inputValue()===text))).every(Boolean);
    await help();
    check(await panel.getByRole('button',{name:/Explique-moi ce champ/}).isVisible(),'sur une case, l’aide propose « Explique-moi ce champ »');
    await panel.getByRole('button',{name:/Explique-moi ce champ/}).click();
    check(/détail utile/.test(await says())&&!/Entrée par la cour .*Entrée par la cour/.test(await says()),'l’explication est celle de la case des notes');
    await press('Fermer l’aide',panel.locator('.sheet-head'));await panel.waitFor({state:'detached'});
    check(await kept()&&await page.evaluate(()=>document.activeElement?.textContent)==='Aide','l’aide fermée, la saisie est intacte et le clavier revient au bouton « Aide »');
    await help();await press('Fais-le avec moi',panel);await bar.getByRole('button',{name:'Arrêter le guide'}).click();
    check(await kept()&&!await bar.count(),'le guide quitté, la saisie est intacte');
    // Aller ailleurs se demande d'abord.
    await ask('demander un acompte');await panel.locator('.actionrows button').first().click();await press('Montre-moi',panel);
    check(/Ta saisie n’est pas enregistrée/.test(await says())&&/sera perdu/.test(await says()),'avant de quitter la fiche, l’aide dit que la saisie serait perdue');
    await press('Rester ici',panel);
    check(await kept(),'« Rester ici » garde tout');
    await press('Fermer',dialog.locator('.sheet-head'));await dialog.getByRole('button',{name:'Abandonner'}).click();
    // Explorer une fiche de travail : « Supprimer » et l'encaissement ne font qu'une explication.
    await page.getByRole('button',{name:'Finances',exact:true}).last().click();await page.locator('[data-help="money.due"] button, button[data-help="money.due"]').first().click();
    const before=owned();calls.length=0;
    await help();await press('Explique-moi cet écran',panel);
    check(/Tu explores l’écran\. Aucune action ne sera lancée\./.test(await says(bar)),'l’exploration annonce qu’aucune action ne sera lancée');
    for(const [mark,name] of [['entry.remove','Supprimer la fiche'],['pay.new','Enregistrer le règlement']]){
      const command=dialog.locator('[data-help="'+mark+'"]').first();await command.evaluate(el=>el.scrollIntoView({block:'center'}));await page.waitForTimeout(80);
      const box=await command.boundingBox();await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);await panel.waitFor();
      check(!!(await says()).length&&await dialog.count()===1&&!calls.length&&owned()===before,'explorer « '+name+' » n’ouvre que l’explication : rien n’est parti, la base est la même');
      await capture('explorer-'+mark.replace('.','-'));
      await press('Fermer l’aide',panel.locator('.sheet-head'));await panel.waitFor({state:'detached'});
    }
    // Au clavier : ni la fiche dessous, ni son titre ne se laissent plus atteindre, dans les deux sens.
    let reached='';for(const key of ['Tab','Shift+Tab'])for(let i=0;i<12;i++){await page.keyboard.press(key);reached||=await page.evaluate(()=>{const on=document.activeElement;return on?.closest('dialog[open]:not(.help-panel) :is(.sheet-body,.sheet-sticky)')?on.textContent||on.tagName:''})}
    await press('Voir la liste',bar);const listed=await says();
    check(!reached&&/Supprimer/.test(listed)&&/règlement/.test(listed),'au clavier, seule la liste des zones est atteignable, et elle dit la même chose'+(reached&&' : « '+reached+' » reçoit encore le clavier'));
    await page.keyboard.press('Escape');await panel.waitFor({state:'detached'});await page.keyboard.press('Escape');await bar.waitFor({state:'detached'});
    check(await dialog.count()===1&&all('visit').length===1,'Échap ferme l’aide, puis l’exploration, jamais la fiche');
  },
  // 03, 05, 06, 07 : l'argent. Les mots de l'artisan, les 30 %, une facture émise, une coupure pendant un règlement.
  async argent(site,{seat,check}){
    const {page,press,panel,dialog,bar,all,seed,help,ask,says,capture,follow}=await seat('Plombier'),client=person();
    await seed([legal,client,visit(client.id,today())]);
    await ask('on me doi de largent');
    check(/Qui me doit encore de l’argent/.test(await panel.locator('.actionrows button').first().innerText()),'« on me doi de largent » mène aux sommes à encaisser');
    await panel.locator('.actionrows button').first().click();await press('Fais-le avec moi',panel);
    await until(async()=>await page.locator('[data-pointed]').count(),'une fiche entourée');
    await page.waitForTimeout(300);const owes=await says(page.locator('[data-pointed]'));
    check(/Mme Test/.test(owes)&&/500 €/.test(owes),'le guide entoure Mme Test, qui doit 500 €'+(/Mme Test/.test(owes)?'':' : '+owes+' | '+await says(bar)));
    await bar.getByRole('button',{name:'Arrêter le guide'}).click();
    // 30 % de 1 000 €.
    await press('Ajouter');await press('Devis',dialog);await dialog.getByPlaceholder('Nom, ou début du nom').fill('Mme');await dialog.getByRole('button',{name:/Mme Test/}).click();
    await dialog.getByLabel('Désignation 1').fill('Pose');await dialog.getByLabel('Prix (€)').first().fill('1000');await dialog.locator('.fold summary').first().click();await dialog.getByLabel('Acompte demandé (%)').fill('30');
    await help();await panel.getByRole('button',{name:/Explique-moi ce champ/}).click();const told=await says();
    check(/300 €/.test(told)&&!all('payment').length,'sur l’acompte, l’aide parle des 300 €, et aucun règlement n’est enregistré');
    await press('En savoir plus',panel);check(/ne le marque pas comme ayant payé/.test(await says()),'elle dit qu’écrire 30 ne marque pas le client comme ayant payé');
    await capture('acompte');await press('Fermer l’aide',panel.locator('.sheet-head'));await press('Fermer',dialog.locator('.sheet-head'));await dialog.getByRole('button',{name:'Abandonner'}).click();
    // La connexion se coupe après l'envoi : le serveur a écrit, le téléphone n'en sait rien.
    await page.getByRole('button',{name:'Finances',exact:true}).last().click();await page.locator('[data-help="money.due"] button, button[data-help="money.due"]').first().click();
    await dialog.locator('[data-help="pay.new"]').first().click();await dialog.getByLabel('Mode de règlement').selectOption('Espèces');
    for(const rate of await dialog.getByLabel('TVA de ce travail').all())await rate.selectOption('0');
    await page.route('**/api/records',async route=>{if(route.request().method()!=='POST')return route.continue();await route.fetch();await route.abort('failed')});
    await press('Enregistrer le règlement',dialog);await dialog.getByRole('alert').first().waitFor();await help();
    check(/Je ne peux pas encore confirmer si le paiement a été enregistré\. Vérifie d’abord le journal/.test(await says()),'après la coupure, l’aide dit de vérifier le journal avant de recommencer');
    await capture('coupure');await page.unroute('**/api/records');
    await press('Vérifier le journal',panel);
    const leaving=panel.getByRole('button',{name:'Quitter sans garder'});if(await leaving.count())await leaving.click();
    await until(async()=>/500 €/.test(await says(dialog)),'le règlement dans le journal');
    check(all('payment').length===1&&/Journal/.test(await says(dialog)),'le journal montre le règlement, noté une seule fois');
    await press('Fermer',dialog.locator('.sheet-head'));
    // Une facture émise ne se corrige que par un avoir.
    await ask('faire une facture');await panel.locator('.actionrows button').first().click();await press('Fais-le avec moi',panel);
    const run=await follow({'issue.check':true});
    check(all('invoice').length===1,'une facture est émise'+(run.why?' : '+run.why:''));
    await bar.getByRole('button',{name:'Terminer'}).click();
    await help();await panel.getByRole('button',{name:/bloqué ou perdu/}).click();await panel.getByRole('button',{name:'J’ai fait une erreur'}).click();
    const fix=await says();
    check(/ne se modifie plus/.test(fix)&&/baisser une facture/i.test(fix)&&/annuler/i.test(fix),'sur une facture émise, l’aide dit qu’elle ne change plus et propose de la baisser ou de l’annuler');
    await capture('facture-emise');
  },
  // Ce que l'aide propose après coup : une facture gardée par un module masqué, une facture annulée, une coupure ailleurs que sur l'argent.
  async corrections(site,{seat,check}){
    const {page,press,panel,dialog,bar,all,seed,help,says,capture,shut,firm}=await seat('Plombier'),client=person(),day=today(),work=visit(client.id,day);
    const bill=async command=>{const {status,message}=await post(page,'/api/records',{billing:command});if(status!==200)throw Error('Facture d’essai refusée : '+status+' '+message)};
    const again=async()=>{await page.reload();await page.getByRole('heading',{name:/^Bonjour/}).waitFor()},menu=async mark=>{await shut();await press('Plus d’options');await dialog.locator('[data-help="'+mark+'"]').click()};
    await seed([legal,client,work]);
    await bill({action:'draft',value:{kind:'billDraft',rev:0,visitId:work.id,clientId:client.id,buyer:client.name,address:client.street+'\n'+client.city,business:false,buyerSiren:'',buyerVat:'',delivery:'',purchase:'',operation:'Prestations de services',due:day,note:'',lines:[{label:work.label,qty:1,unit:work.price,rate:0}]},visitRev:1,issuerRev:1});
    await bill({action:'issue',visitId:work.id,visitRev:1,draftRev:1,issuerRev:1,day,seq:1,confirmed:true});
    // Les informations légales, coupées pendant l'enregistrement : elles ne sont ni dans le journal, ni dans le registre.
    await again();await menu('page.billing');await page.locator('[data-help="issuer.open"]').click();
    await dialog.getByLabel('Adresse complète du siège').fill('3 rue Neuve\n68000 Colmar');
    await page.route('**/api/records',async route=>{if(route.request().method()!=='POST')return route.continue();await route.fetch();await route.abort('failed')});
    await dialog.locator('[data-help="issuer.save"]').click();await dialog.getByRole('alert').first().waitFor();await help();const cut=await says();
    check(/ta fiche a été enregistrée/.test(cut)&&!/registre|journal/.test(cut),'des informations légales coupées en route : l’aide parle de la fiche, pas du registre');
    await capture('coupure-legale');await page.unroute('**/api/records');await press('Fermer l’aide',panel.locator('.sheet-head'));
    // Facturation masquée : la facture déjà émise reste sur la fiche, et s'explique toujours.
    const {company}=await page.evaluate(async()=>await (await fetch('/api/records')).json());
    const hide=async modules=>{const {status,message}=await post(page,'/api/company',{company:{...firm(),modules}});if(status!==200)throw Error('Module d’essai refusé : '+message);await again()};
    const full=company.modules;await hide(full.filter(id=>id!=='billing'));
    const job=async()=>{await press('Planning');await page.locator('[data-help="job.line"]').filter({hasText:'Pose d’essai'}).first().click()};
    await job();const line=dialog.locator('[data-help="bill.line"]');await line.waitFor();
    await help();await press('Explique-moi cet écran',panel);await line.evaluate(el=>el.scrollIntoView({block:'center'}));await page.waitForTimeout(80);
    const box=await line.boundingBox();await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);await panel.waitFor();
    check(/facture/i.test(await says())&&!/désactivée/.test(await says()),'facturation masquée, facture gardée : l’aide explique ce bouton, sans le dire désactivé');
    await capture('facture-gardee');await press('Fermer l’aide',panel.locator('.sheet-head'));await panel.waitFor({state:'detached'});await page.keyboard.press('Escape');await bar.waitFor({state:'detached'});
    // Sans la page Facturation, les informations légales restent à portée : les devis s'en servent aussi.
    await menu('page.settings');const legalButton=page.locator('[data-help="issuer.open"]'),there=await legalButton.count();
    if(there){await legalButton.click();await dialog.getByLabel('Adresse complète du siège').waitFor()}
    check(there===1,'facturation masquée : les informations légales se corrigent depuis les réglages');
    await shut();await hide(full);
    // Une facture annulée ne se corrige plus : l'aide ne propose que ce qui est sous les yeux.
    await bill({action:'credit',visitId:work.id,visitRev:1,invoiceId:all('invoice')[0].id,day,seq:2,reason:'Erreur d’essai',confirmed:true});await again();
    await menu('page.billing');await page.locator('[data-help="bill.line"]').filter({hasText:'F-'}).last().click();await dialog.getByText('Facture annulée par avoir').first().waitFor();
    await help();await panel.getByRole('button',{name:/bloqué ou perdu/}).click();await press('J’ai fait une erreur',panel);
    const offered=await panel.locator('.actionrows button').evaluateAll(all=>all.map(b=>b.innerText.replace(/\s+/g,' ').trim())),told=await says();
    check(/déjà annulée/.test(told)&&!offered.some(name=>/avoir|baisser|annuler/i.test(name)),'facture annulée : l’aide le dit, et ne propose plus d’avoir'+(offered.length?' : '+offered.join(', '):''));
    await capture('facture-annulee');
  },
  // 08 et 12 : un module masqué, puis la session fermée pendant un guide.
  async masque(site,{seat,check,email}){
    const {page,press,panel,dialog,bar,all,owned,seed,help,ask,says,capture}=await seat('Plombier'),client=person('Mme Discrète');
    await seed([legal,client,quote(client.id,today())]);
    await ask('faire un devis');await panel.locator('.actionrows button').first().click();await press('Fais-le avec moi',panel);await bar.waitFor();
    // Un autre appareil masque les devis pendant ce guide.
    const other=await site.visitor(email,{size:'ordinateur',name:'aide-masque-2'});await other.page.goto(site.base+'/');await other.page.getByRole('heading',{name:/^Bonjour/}).waitFor();
    await other.open('Réglages');await other.page.getByRole('button',{name:'Métier et modules'}).click();
    await other.page.getByRole('dialog').getByRole('checkbox',{name:/^Devis/}).uncheck();await other.page.getByRole('dialog').getByRole('button',{name:'Enregistrer',exact:true}).click();await other.page.getByRole('dialog').waitFor({state:'detached'});
    const hidden=owned();
    await page.getByRole('button',{name:'Plus d’options'}).click();await dialog.getByRole('button',{name:'Actualiser'}).click();
    await bar.getByText('Les devis sont désactivés dans ton espace. Tes devis enregistrés sont conservés.').waitFor();
    check(!await page.locator('[data-pointed]').count(),'masqué pendant le guide : l’aide le dit, sans entourer un bouton absent');
    await capture('module-masque');await press('Voir mes réglages',bar);
    await until(async()=>await page.locator('[data-pointed][data-help="settings.modules"]').count(),'le bouton des modules');
    check(await page.getByRole('heading',{name:'Réglages',exact:true}).first().isVisible()&&owned()===hidden,'« Voir mes réglages » montre où l’activer, et n’active rien');
    await bar.getByRole('button',{name:'C’est bon'}).click();
    await ask('mes devis');await panel.locator('.actionrows button').first().click();
    check(/Les devis sont désactivés dans ton espace/.test(await says())&&!await panel.getByRole('button',{name:'Fais-le avec moi'}).count(),'la recherche trouve les devis, dit qu’ils sont désactivés et ne propose pas de guide');
    await press('Fermer l’aide',panel.locator('.sheet-head'));
    // Un guide en cours, une cliente à l'écran, puis la session se ferme.
    await ask('ajouter un client');await panel.locator('.actionrows button').first().click();await press('Fais-le avec moi',panel);await bar.waitFor();
    await dialog.waitFor({state:'detached',timeout:3000}).catch(()=>{});
    await page.getByRole('button',{name:'Plus d’options'}).click();await dialog.getByRole('button',{name:'Réglages',exact:true}).click();await press('Se déconnecter');
    await page.getByLabel(/adresse e-mail/i).first().waitFor();await help();const out=await says();
    check(!await bar.count()&&!/Reprendre mon guide|Discrète/.test(out),'déconnecté, le guide a disparu et l’aide de la connexion ne montre rien du dossier');
    await capture('deconnecte');
    await press('Fermer l’aide',panel.locator('.sheet-head'));
    await site.signIn(page.context(),'masque2@exemple.fr');await startCompany(site,page,{trade:'Graphiste',name:'Studio Neuf',contact:'Paul Neuf'});
    await help();
    check(!/Discrète|Reprendre mon guide|Martin/.test(await page.locator('body').innerText()),'la session suivante ne voit rien du dossier d’avant');
    check(all('quote').length===1&&all('person').length===1,'les fiches du premier compte sont toujours là');
  },
  // 09 : sans voix française sur l'appareil, le texte suffit. Avec une voix, seule l'explication est lue.
  async voix(site,{seat,check}){
    const mute=await seat('Plombier');await mute.page.addInitScript(voices([{lang:'fr-FR',localService:false,name:'à distance'},{lang:'en-US',localService:true,name:'anglais'}]));await mute.page.reload();await mute.home();
    await mute.ask('acompte');await mute.panel.locator('.actionrows button').first().click();const text=await mute.panel.locator('.help-answer').innerText();
    await mute.press('Lis-moi l’explication',mute.panel);
    check(/pas de voix française installée\. L’explication reste écrite ici/.test(await mute.says())&&await mute.panel.locator('.help-answer').innerText()===text&&!(await mute.page.evaluate(()=>window.dites)).length,'sans voix française installée, l’aide le dit, reste écrite et n’appelle pas une voix à distance');
    const {page,press,panel,dialog,seed,help}=mute;
    await page.addInitScript(voices([{lang:'fr-FR',localService:true,name:'français'}]));await seed([person('Mme Secrète')]);
    await press('Ajouter');await press('Client',dialog);await dialog.getByLabel('Nom ou raison sociale').fill('Mme Privée');await dialog.getByLabel('Notes internes').fill('Doit 4 200 €');
    check(!(await page.evaluate(()=>window.dites)).length,'rien ne se lit tout seul');
    await help();await panel.getByRole('button',{name:/Explique-moi ce champ/}).click();await press('Lis-moi l’explication',panel);
    await until(async()=>(await page.evaluate(()=>window.dites)).length,'une phrase lue');
    await press('Pause',panel);const paused=(await page.evaluate(()=>window.dites)).length;await page.waitForTimeout(400);
    check((await page.evaluate(()=>window.dites)).length===paused,'« Pause » arrête la voix');
    await press('Reprendre',panel);await until(async()=>(await page.evaluate(()=>window.dites)).length>paused,'la lecture reprend');
    const cuts=await page.evaluate(()=>window.coupures);await press('Fermer l’aide',panel.locator('.sheet-head'));await panel.waitFor({state:'detached'});
    const said=await page.evaluate(()=>window.dites);
    check(await page.evaluate(()=>window.coupures)>cuts,'l’aide fermée, la voix se tait');
    check(!/Privée|Secrète|4 200/.test(said.join(' ')),'aucun nom, aucune note et aucun montant de la fiche n’est lu');
  },
  // 11 : le clavier seul sur un ordinateur, puis l'écran grossi deux fois.
  async clavier(site,{seat,check}){
    const {page,panel,dialog,bar,all,home,capture,follow}=await seat('Plombier',{size:'ordinateur'}),key=name=>page.keyboard.press(name);
    await page.waitForTimeout(1400);
    const focus=()=>page.evaluate(()=>{const el=document.activeElement;return el?.closest('label')?.innerText.split('\n')[0]||el?.innerText||el?.getAttribute('aria-label')||''});
    // Avance avec la touche Tab jusqu'à la commande voulue, comme quelqu'un sans souris.
    const reach=async(name,most=60)=>{for(let i=0;i<most;i++){if(name.test(await focus()))return true;await key('Tab')}return false};
    check(await reach(/^Aide$/),'le bouton « Aide » s’atteint avec la touche Tab');
    await key('Enter');await panel.waitFor();
    check(await page.evaluate(()=>!!document.activeElement?.closest('.help-panel')),'le clavier entre dans l’aide ouverte');
    await key('Escape');await panel.waitFor({state:'detached'});
    check(await focus()==='Aide','Échap ferme l’aide et rend le clavier au bouton « Aide »');
    await key('Enter');await panel.waitFor();check(await reach(/Comment ajouter un client/),'la question s’atteint au clavier');await key('Enter');
    check(await reach(/Fais-le avec moi/),'le guide aussi');await key('Enter');await bar.waitFor();
    await until(async()=>/Ajouter|Client/.test(await focus()),'le clavier sur la commande montrée');
    const ringed=await page.evaluate(()=>{const s=getComputedStyle(document.activeElement);return s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>=2});
    check(ringed,'la commande montrée porte un contour visible');
    // La fiche entière, sans jamais toucher la souris.
    for(let i=0;i<4&&!await dialog.getByLabel('Nom ou raison sociale').count();i++){await key('Enter');await page.waitForTimeout(300)}
    await until(async()=>/Nom ou raison sociale/.test(await focus()),'le clavier dans la case du nom');await page.keyboard.type('Mme Clavier');
    const onward=async()=>{check(await reach(/^(Suite|Passer)$/,40),'« Suite » s’atteint au clavier');await key('Enter');await page.waitForTimeout(250)};
    // Quitter la case remplie suffit : le guide avance de lui-même. L'essai l'attend, sinon « Suite » passerait déjà l'étape suivante.
    await key('Tab');
    await until(async()=>/entreprise/.test(await bar.innerText()),'le guide, qui avance jusqu’au type de client');
    await page.waitForTimeout(450);await onward();
    await until(async()=>/téléphone/.test(await bar.innerText()),'le guide, qui avance jusqu’au téléphone');
    await dialog.getByRole('button',{name:'Enregistrer',exact:true}).focus();await key('Enter');
    await until(()=>all('person').length===1,'la fiche enregistrée');
    check(all('person')[0].name==='Mme Clavier','la fiche est enregistrée au clavier');
    await capture('clavier-fin');
    // 1 280 × 800 grossi à 200 % : il reste 640 × 400.
    await page.setViewportSize({width:640,height:400});await page.reload();await home();await page.waitForTimeout(1300);
    await page.getByRole('button',{name:'Aide',exact:true}).last().click();await panel.waitFor();
    const fits=()=>page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open],.help-bar')].every(el=>el.scrollWidth<=el.clientWidth+1));
    check(await fits(),'à 200 %, l’aide tient dans la largeur');
    await panel.getByRole('button',{name:'Chercher autre chose'}).click();await panel.getByRole('searchbox').fill('ajouter un client');await panel.locator('.actionrows button').first().click();await panel.getByRole('button',{name:'Fais-le avec moi'}).click();
    const run=await follow({'client.full':'Mme Zoom'});
    check(!!run.end&&!run.hidden.length&&await fits()&&all('person').length===2,'à 200 %, le guide va au bout et ne cache jamais la commande'+(run.why?' : '+run.why:'')+(run.hidden.length?' : '+run.hidden.join(', '):''));
    await capture('zoom');
  },
  // Un petit téléphone, avec le clavier ouvert pendant toute la saisie.
  async petit(site,{seat,check}){
    const {page,press,panel,dialog,all,seed,help,capture,follow}=await seat('Peintre',{viewport:{width:320,height:568},open:false});
    await page.addInitScript(keyboard);await startCompany(site,page,{trade:'Peintre'});await seed([legal,person()]);
    await help();check(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'l’aide tient dans 320 pixels');await capture('petit-aide');
    await panel.getByRole('button',{name:/Comment faire un devis/}).click();await press('Fais-le avec moi',panel);
    const small=[],type=text=>async target=>{
      // Le clavier s'ouvre dès que la case est touchée : la case et la première phrase doivent rester visibles.
      await page.evaluate(()=>window.clavier(253));await page.waitForTimeout(320);
      const seen=await page.evaluate(()=>{const el=document.querySelector('[data-pointed]')?.getBoundingClientRect(),bar=document.querySelector('.help-bar')?.getBoundingClientRect(),low=innerHeight-253;return !!el&&!!bar&&bar.bottom<=low+1&&el.top>=0&&el.bottom<=bar.top+1});
      if(!seen)small.push(await target.getAttribute('data-help'));
      const field=await target.evaluate(el=>el.matches('input,textarea'))?target:target.locator('input,textarea').first();await field.fill(text);
      await page.evaluate(()=>window.clavier(0));
    };
    const pick=async()=>{await dialog.getByPlaceholder('Nom, ou début du nom').fill('Mme');await dialog.getByRole('button',{name:/Mme Test/}).click()};
    const run=await follow({'client.list':pick,'client.name':pick,'line.label':type('Peinture'),'line.price':type('250'),'quote.deposit':type('30')});
    check(!!run.end&&all('quote').length===1&&all('quote')[0].deposit===30,'le devis se fait en entier avec le guide'+(run.why?' : '+run.why:''));
    check(!run.hidden.length&&!small.length,'la case et la consigne se voient ensemble, clavier ouvert compris'+[...run.hidden,...small].map(id=>' ; cachée : '+id).join(''));
  },
  // Avant d'avoir un espace : la connexion et le choix du métier.
  async entree(site,{seat,check}){
    const {page,context,panel,help,says,press,capture}=await seat('',{open:false});await context.clearCookies();await page.goto(site.base+'/');
    await page.getByLabel(/adresse e-mail/i).first().waitFor();await page.waitForTimeout(1300);await help();
    check(/code/i.test(await says()),'à la connexion, l’aide parle du code reçu par e-mail');await capture('connexion');
    const free=name=>page.getByRole('button',{name,exact:true}).evaluate(el=>{el.scrollIntoView({block:'end'});const b=el.getBoundingClientRect();return el.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))});
    await panel.getByRole('button',{name:'Chercher autre chose'}).click();
    for(const [words,answer] of [['je recois pas le code',/indésirables|spam/i],['le code marche pas',/10 minutes|dernier code/i],['jai changer de telephone',/même adresse/i]]){
      await panel.getByRole('searchbox').fill(words);await panel.locator('.actionrows button').first().click();await panel.getByRole('button',{name:'En savoir plus'}).click().catch(()=>{});
      check(answer.test(await says()),'« '+words+' » a sa réponse avant même la connexion');await press('Retour',panel);
    }
    await press('Fermer l’aide',panel.locator('.sheet-head'));
    for(const viewport of [{width:320,height:568},{width:390,height:844}]){await page.setViewportSize(viewport);check(await free('Recevoir mon code'),'à la connexion, en '+viewport.width+' pixels, « Aide » ne couvre pas « Recevoir mon code »')}
    await site.signIn(context,'entree@exemple.fr');await page.goto(site.base+'/');
    for(const viewport of [{width:390,height:844},{width:320,height:568}]){
      await page.setViewportSize(viewport);await page.getByRole('searchbox',{name:/Chercher un métier/}).fill('Plombier');await page.getByRole('radio',{name:'Plombier',exact:true}).check();
      check(await free('Continuer')&&await page.getByRole('button',{name:'Aide',exact:true}).last().isVisible(),'au choix du métier, en '+viewport.width+' pixels, « Aide » ne couvre pas « Continuer »');
    }
    await help();check(/métier/i.test(await says()),'l’aide explique le choix du métier');await capture('metier');
  },
  // Sans réseau, et quand l'aide elle-même tombe en panne.
  async panne(site,{seat,check}){
    const {page,context,press,panel,dialog,bar,all,help,ask,says,capture}=await seat('Plombier',{expected:/panne d’essai|error occurred in a React component|ERR_(FAILED|INTERNET_DISCONNECTED)/});
    await page.waitForTimeout(1500);await context.setOffline(true);
    await ask('acompte');await panel.locator('.actionrows button').first().click();
    check(/part du prix/.test(await says()),'page ouverte, connexion coupée : l’aide répond encore');
    await press('Retour',panel);await press('Retour',panel);await panel.getByRole('button',{name:/bloqué ou perdu/}).click();await panel.getByRole('button',{name:/Pourquoi c’est bloqué/}).click();
    check(/garde seulement un compte rendu, sur cet appareil/.test(await says())||/rien qui bloque/.test(await says()),'elle ne promet rien d’autre qu’un compte rendu hors connexion');
    await press('Fermer l’aide',panel.locator('.sheet-head'));await context.setOffline(false);
    // L'appareil n'a pas de copie de l'application, comme à la toute première ouverture.
    await page.evaluate(async()=>{for(const one of await navigator.serviceWorker.getRegistrations())await one.unregister();for(const name of await caches.keys())await caches.delete(name)});
    // L'aide n'est pas encore chargée et la connexion manque : elle le dit, et l'écran sert toujours.
    // Le serveur donne ensuite un morceau abîmé exprès : l'aide y plante dès qu'elle explore un écran.
    const notice='`Tu explores l’écran. Aucune action ne sera lancée.`';let blocked=true,harmed=0;
    await page.route(url=>url.pathname.startsWith('/_next/static/chunks/'),async route=>{
      const answer=await route.fetch(),text=await answer.text();
      if(!text.includes(notice))return route.fulfill({response:answer,body:text});
      if(blocked)return route.abort('failed');
      harmed++;return route.fulfill({response:answer,body:text.replace(notice,'(()=>{throw Error(`panne d’essai`)})()')});
    });
    await page.reload();await page.getByRole('heading',{name:/^Bonjour/}).waitFor();await page.getByRole('button',{name:'Aide',exact:true}).last().click();
    await page.getByText('L’aide n’a pas pu se charger. Vérifie ta connexion et réessaie.').waitFor();
    await press('Ajouter');check(await dialog.getByRole('button',{name:'Client',exact:true}).isVisible(),'l’aide absente le dit, et l’application marche sans elle');await press('Fermer',dialog.locator('.sheet-head'));
    blocked=false;await help();check(/prochain travail/.test(await says())&&harmed===1,'la connexion revenue, l’aide s’ouvre');await press('Fermer l’aide',panel.locator('.sheet-head'));
    // Elle plante au milieu d'une saisie : elle se ferme et le dit. La fiche ne bouge pas.
    await press('Ajouter');await press('Client',dialog);await dialog.getByLabel('Nom ou raison sociale').fill('Mme Panne');
    await help();await press('Explique-moi cet écran',panel);
    await dialog.getByText('L’aide a eu un problème et s’est fermée. Ton écran n’a pas changé.').waitFor();
    check(await dialog.getByLabel('Nom ou raison sociale').inputValue()==='Mme Panne'&&!await bar.count()&&!await page.locator('[inert]').count(),'l’aide plante : elle se ferme et le dit, la saisie est intacte');
    await capture('panne');await press('Enregistrer',dialog);await until(()=>all('person').length===1,'la fiche enregistrée');
    check(all('person')[0].name==='Mme Panne','et la fiche s’enregistre comme d’habitude');
  },
  // Un téléphone lent : le texte de la consigne arrive après elle. Elle grandit alors, et ne doit pas couvrir la commande qu'elle montre.
  async lent(site,{seat,check}){
    const {page,press,panel,dialog,bar,help}=await seat('Plombier');
    await page.locator('.mobile-top').getByRole('button',{name:'Plus d’options'}).click();await page.getByRole('button',{name:'Réglages',exact:true}).last().click();await page.getByRole('button',{name:'Métier et modules'}).click();await dialog.waitFor();
    await page.evaluate(()=>{const real=window.setTimeout.bind(window);window.setTimeout=(run,wait,...rest)=>real(run,wait===undefined?400:wait,...rest)});
    await help();await press('Chercher autre chose',panel);await panel.locator('input[type=search]').fill('Enregistrer mes modules');await panel.locator('.actionrows button',{hasText:'Enregistrer mes modules'}).first().click();await press('Montre-moi',panel);
    await bar.getByText(/C’est ici/).waitFor();await page.waitForTimeout(600);const now=await page.evaluate(inSight);
    check(now.mark==='modules.save'&&now.seen,'une consigne qui arrive tard ne couvre pas la commande qu’elle montre');
  },
  // « J'ai appuyé deux fois » : le second appui ne saute pas une consigne et ne touche jamais la fiche dessous.
  async double(site,{seat,check}){
    const {page,press,panel,dialog,bar,all,seed,help,ask,says}=await seat('Plombier'),client=person();
    await seed([client,visit(client.id,today(),{state:'plan'})]);
    await ask('ajouter un client');await panel.locator('.actionrows button').first().click();await press('Fais-le avec moi',panel);
    await page.locator('[data-pointed]').waitFor();await press('Ajouter');await press('Client',dialog);
    const name=dialog.getByLabel('Nom ou raison sociale');await name.waitFor();await until(async()=>/Écris le nom/.test(await says(bar)),'la consigne du nom');
    await name.fill('Mme Double');
    // La case quittée, la consigne change toute seule. L'appui sur « Suite » était déjà parti.
    await page.evaluate(()=>new Promise(done=>{
      const bar=document.querySelector('.help-bar'),before=bar.querySelector('[role=status]').textContent;
      new MutationObserver((_,watch)=>{if(bar.querySelector('[role=status]').textContent===before)return;watch.disconnect();[...bar.querySelectorAll('button')].find(b=>/^(Suite|Passer)$/.test(b.textContent)).click();done()}).observe(bar,{subtree:true,childList:true,characterData:true});
      document.activeElement.blur();
    }));
    await page.waitForTimeout(500);
    check(/entreprise/.test(await says(bar)),'un appui parti avant que la consigne change ne saute pas la suivante : '+(await says(bar)).slice(0,60));
    await bar.getByRole('button',{name:'Suite',exact:true}).dblclick();await page.waitForTimeout(500);
    check(/téléphone/.test(await says(bar)),'deux appuis sur « Suite » ne passent qu’une consigne : '+(await says(bar)).slice(0,60));
    await press('Arrêter le guide',bar);await press('Fermer',dialog.locator('.sheet-head'));await dialog.getByRole('button',{name:'Abandonner'}).click();
    // Le pire cas : « Démarrer », puis « Supprimer la fiche » juste sous le bouton qui ferme l'aide.
    await page.getByRole('button',{name:'Planning',exact:true}).last().click();await page.locator('[data-help="job.line"]').filter({hasText:'Pose d’essai'}).first().click();await dialog.waitFor();
    for(const [mark,title] of [['job.start','Démarrer'],['entry.remove','Supprimer la fiche']]){
      await help();
      const box=await panel.locator('.sheet-head').getByRole('button',{name:'Fermer l’aide'}).boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
      const under=await page.evaluate(([mark,x,y])=>{
        const el=document.querySelector('dialog[open]:not(.help-panel) [data-help="'+mark+'"]'),command=el.matches('button')?el:el.querySelector('button');
        Object.assign(command.style,{position:'fixed',left:x-60+'px',top:y-30+'px',width:'120px',height:'60px',zIndex:9});return command.innerText.trim();
      },[mark,x,y]);
      await page.mouse.dblclick(x,y,{delay:20});await page.waitForTimeout(500);
      check(!await panel.count()&&all('visit')[0].state==='plan'&&!await page.getByRole('button',{name:'Oui, supprimer'}).count()&&!!await dialog.locator('[data-help="'+mark+'"]').count(),'deux appuis pour fermer l’aide ne touchent pas « '+under+' » dessous');
      await page.evaluate(()=>{for(const el of document.querySelectorAll('[style*="fixed"]'))el.removeAttribute('style')});
      if(!await dialog.locator('[data-help="'+mark+'"]').count())throw Error('« '+title+' » a été touché');
    }
    // Un seul appui, un instant après, répond comme d'habitude.
    await help();await press('Fermer l’aide',panel.locator('.sheet-head'));await panel.waitFor({state:'detached'});await dialog.locator('[data-help="job.edit"]').first().click();
    await until(async()=>await dialog.locator('[data-help="visit.save"]').count(),'la fiche à modifier, dès le premier appui',3000);
  },
  // Les écrans du quotidien qu'aucun guide ne traverse : « Je suis perdu » donne le prochain geste, il est fait, et ce que l'aide annonce arrive.
  async quotidien(site,{seat}){
    const {page,press,dialog,all,seed,play,shut}=await seat('Plombier'),client=person(),done=visit(client.id,today());
    const more=async mark=>{await shut();await press('Plus d’options');await dialog.locator('[data-help="'+mark+'"]').click()};
    await page.addInitScript('window.print=()=>{window.imprime=(window.imprime??0)+1}');
    await seed([legal,client,done,{id:randomUUID(),rev:0,kind:'task',clientId:client.id,label:'Rappel d’essai',date:today(),completed:'',important:false,notes:''}]);
    await press('Plus d’options');
    await play('more',()=>dialog.locator('[data-help="page.tasks"]').click(),async()=>!await dialog.count()&&await page.getByRole('heading',{name:'Rappels',exact:true}).first().isVisible(),'la page choisie s’ouvre');
    await play('tasks',()=>press('Terminer Rappel d’essai'),()=>all('task')[0].completed===today(),'le rappel coché est terminé');
    await more('page.devices');
    await play('devices',()=>page.locator('[data-help="new.device"]').first().click(),()=>dialog.locator('[data-help="device.save"]').count(),'le bouton du haut ouvre une fiche');
    await play('device',async()=>{await dialog.locator('[data-help="device.client"] select').selectOption({label:'Mme Test'});await dialog.locator('[data-help="device.label"] input').fill('Chaudière d’essai');await dialog.locator('[data-help="device.save"]').last().click()},
      async()=>all('device')[0]?.label==='Chaudière d’essai'&&await dialog.locator('[data-help="contact.edit"]').count(),'la fiche est enregistrée et rangée avec son client');
    await shut();await page.locator('[data-help="nav.search"]').filter({visible:true}).first().click();
    await play('search',async()=>{await dialog.getByRole('searchbox').fill('chaudiere');await dialog.getByRole('button',{name:/Chaudière d’essai/}).click()},()=>dialog.locator('[data-help="device.save"]').count(),'quelques lettres sans accent retrouvent la fiche');
    await more('install.open');
    await play('install',()=>press('iPhone et iPad',dialog),async()=>/Sur l’écran d’accueil/.test(await dialog.innerText()),'les étapes de l’appareil choisi s’affichent');
    await shut();await press('Planning');await page.locator('[data-help="job.line"]').filter({hasText:'Pose d’essai'}).first().click();await dialog.locator('[data-help="job.print"]').click();
    await play('print',()=>dialog.locator('[data-help="pdf.print"]').first().click(),()=>page.evaluate(()=>window.imprime===1),'la fenêtre d’impression de l’appareil s’ouvre');
    // « Annuler » garde la fiche, « Supprimer » l'efface.
    const removing=async()=>{await more('page.tasks');await page.locator('[data-help="task.tabs"]').getByRole('button',{name:/^Terminés/}).click();await page.getByText('Rappel d’essai').first().click();await dialog.locator('[data-help="entry.remove"]').first().click()};
    await removing();await play('remove',()=>press('Annuler',dialog),async()=>!await dialog.count()&&all('task').length===1,'« Annuler » garde la fiche');
    await removing();await play('remove',()=>press('Supprimer',dialog),()=>!all('task').length,'« Supprimer » l’efface');
    await shut();await press('Accueil');await page.locator('[data-help="finance.year"]').first().click();
    const file=page.waitForEvent('download');
    await play('year',()=>dialog.locator('[data-help="finance.csv"]').click(),async()=>(await file).suggestedFilename()==='Arwetowa-'+today().slice(0,4)+'.csv','« Exporter » donne un fichier');
  },
  // Les réglages et les cas rares, de la même façon : prix, entreprise, modules, sauvegarde reprise, dossier, compte fermé puis rouvert, textes à accepter, réseau coupé.
  async reglages(site,{seat,check,email}){
    const {page,press,panel,dialog,all,owned,seed,play,shut,firm}=await seat('Coiffeur à domicile',{expected:/ERR_FAILED/}),client=person(),work=visit(client.id,today());
    const settings=async mark=>{await shut();await press('Plus d’options');await dialog.locator('[data-help="page.settings"]').click();await page.locator('[data-help="'+mark+'"]').first().click()},phrase='quatre mots pour ce contrôle';
    await seed([legal,client,work,{id:randomUUID(),rev:0,kind:'task',clientId:client.id,label:'Rappel d’essai',date:today(),completed:'',important:false,notes:''}]);
    const paid=await post(page,'/api/records',{payment:{action:'take',seq:1,target:work.id,rev:1,day:today(),method:'Espèces',amount:20000,rate:0}});if(paid.status!==200)throw Error('Règlement d’essai refusé : '+paid.message);
    const catalogue=async mark=>{await shut();await press('Plus d’options');await dialog.locator('[data-help="page.rates"]').click();await page.locator('[data-help="'+mark+'"]').first().click()};
    await catalogue('rate.new');
    await play('service',async()=>{await dialog.getByLabel('Nom',{exact:true}).fill('Coupe d’essai');await dialog.getByLabel('Prix TTC (€)').fill('45');await press('Enregistrer',dialog)},()=>firm().services.some(s=>s.label==='Coupe d’essai'&&s.price===4500),'la prestation est au catalogue, à 45 €');
    await catalogue('rate.travel');
    await play('travel',async()=>{await dialog.getByLabel('Prix TTC (€)').fill('15');await press('Enregistrer',dialog)},()=>firm().travel===1500,'le prix du déplacement est gardé');
    await shut();await press('Ajouter');await dialog.locator('[data-help="new.visit"]').click();
    check(await dialog.locator('[data-help="job.travel"] input').inputValue()==='15','et il s’ajoute tout seul à la fiche suivante');
    await settings('settings.company');
    await play('company',async()=>{await dialog.getByLabel('Nom de l’entreprise').fill('Coiffure Neuve');await dialog.locator('[data-help="company.save"]').click()},()=>firm().name==='Coiffure Neuve','le nouveau nom est gardé');
    await settings('settings.modules');
    const tick=async on=>{await dialog.getByRole('checkbox',{name:/^Rappels/})[on?'check':'uncheck']();await dialog.locator('[data-help="modules.save"]').click()},menu=async()=>{await shut();await press('Plus d’options');return dialog.locator('[data-help="page.tasks"]').count()};
    await play('modules',()=>tick(false),()=>!firm().modules.includes('tasks'),'la partie décochée est masquée');
    check(!await menu()&&all('task').length===1,'elle quitte le menu, et ses fiches restent');
    await settings('settings.modules');await tick(true);await until(()=>firm().modules.includes('tasks'),'le module recoché');
    check(await menu()===1,'cochée de nouveau, elle revient');
    // Une sauvegarde, un rappel supprimé, puis le fichier qui le ramène.
    await settings('backup.open');for(const field of await dialog.locator('input[type=password]').all())await field.fill(phrase);
    await dialog.locator('[data-help="backup.make"]').click();const saved=page.waitForEvent('download');await dialog.locator('[data-help="backup.download"]').click();const copy=readFileSync(await (await saved).path());
    const [lost]=all('task');await post(page,'/api/records',{row:lost,remove:true});await page.reload();await page.getByRole('heading',{name:/^Bonjour/}).waitFor();
    await settings('restore.open');const before=owned();
    await play('restore',async()=>{await dialog.locator('input[type=file]').setInputFiles({name:'essai.arwetowa',buffer:copy,mimeType:'application/octet-stream'});await dialog.locator('input[type=password]').fill(phrase);await press('Vérifier le fichier',dialog)},()=>dialog.locator('[data-help="restore.add"]').count(),'le fichier s’ouvre et montre la fiche qui manque');
    check(!all('task').length&&owned()===before,'rien n’est ajouté avant « Restaurer »');
    await dialog.locator('[data-help="restore.add"]').click();await until(()=>all('task')[0]?.label==='Rappel d’essai','la fiche revenue');
    // Le dossier à emporter, puis la fermeture : sans archive des règlements, l'écran demande d'abord le dossier.
    const kept=()=>JSON.stringify(['person','visit','task','issuer','quote'].map(all));
    await settings('closing.open');
    await play('closing',()=>press('Préparer mon dossier',dialog),()=>dialog.locator('[data-help="handover.make"]').count(),'le dossier se prépare d’abord');
    const same=kept(),folder=page.waitForEvent('download');
    await play('handover',async()=>{await dialog.locator('[data-help="handover.make"]').click();await dialog.locator('[data-help="handover.download"]').click()},async()=>/^Arwetowa-fiches-.*\.zip$/.test((await folder).suggestedFilename()),'le dossier se télécharge');
    check(kept()===same&&all('payment').at(-1).action==='archive','aucune fiche n’a changé, et le journal garde la trace de l’archive');
    await settings('closing.open');
    await play('closing',async()=>{await dialog.getByRole('checkbox').check();await dialog.locator('[data-help="closing.save"]').click()},()=>page.getByRole('heading',{name:'Ton compte est fermé'}).count(),'le compte se ferme tout de suite');
    await play('closed',()=>press('Rouvrir mon compte'),async()=>await page.getByRole('heading',{name:/^Bonjour/}).count()&&kept()===same,'le compte rouvre, avec toutes ses fiches');
    const agreed=()=>site.sqlite.prepare('SELECT version FROM agreements WHERE company=(SELECT m.company FROM members m JOIN accounts a ON a.id=m.account WHERE a.email=?)').all(email);
    site.sqlite.prepare("UPDATE agreements SET version='2020-01-01',at=1000 WHERE company=(SELECT m.company FROM members m JOIN accounts a ON a.id=m.account WHERE a.email=?)").run(email);
    await page.reload();await page.locator('[data-help="agreement.accept"]').waitFor();
    await play('asked',()=>press('J’accepte les deux textes'),async()=>agreed().length===2&&await page.getByRole('heading',{name:/^Bonjour/}).count(),'l’accord est enregistré et l’espace s’ouvre');
    // Le réseau manque : la journée gardée sur l'appareil, un compte rendu écrit là, puis envoyé au retour du réseau.
    const cut=()=>page.route('**/api/records',route=>route.abort('failed')),back=()=>page.unroute('**/api/records'),waits=()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('burodepoche.compte-rendu.')).length),far=()=>all('visit').find(v=>v.label==='Coupe sans réseau');
    await seed([{...visit(client.id,today(),{state:'plan'}),label:'Coupe sans réseau'}]);await cut();await page.reload();await page.locator('[data-help="pocket.finish"]').waitFor();
    await play('pocket',()=>press('Terminer'),()=>page.locator('[data-help="pocket.save"]').count(),'le compte rendu s’ouvre');
    await play('pocket',async()=>{await page.getByLabel('Travail réalisé').fill('Coupe faite');await press('Terminer le rendez-vous')},async()=>await waits()===1&&far().state==='plan','il est gardé sur l’appareil');
    await back();await until(async()=>far().state==='fini'&&far().work==='Coupe faite'&&!await waits(),'le compte rendu envoyé au retour du réseau',20_000);
    // Sans journée gardée, il ne reste que « Réessayer ».
    const last=kept();await cut();await page.evaluate(()=>{localStorage.clear();location.reload()});await page.getByRole('heading',{name:'Connexion indisponible'}).waitFor();
    await play('offline',async()=>{await back();await press('Réessayer')},async()=>await page.getByRole('heading',{name:/^Bonjour/}).count()&&kept()===last,'le réseau revenu, les fiches sont là');
    check(!await panel.count(),'l’aide n’est jamais restée ouverte');
  },
  // 13 : celui qui connaît déjà l'application n'a aucun geste de plus, et rien ne s'ouvre tout seul.
  async habitue(site,{seat,check}){
    const {page,press,panel,bar,dialog,all,seed,calls}=await seat('Plombier');
    await page.waitForTimeout(1500);
    check(!await panel.count()&&!await bar.count()&&!await dialog.count(),'rien ne s’ouvre tout seul à l’arrivée');
    await press('Commencer directement');check(!await page.getByRole('button',{name:'Découvrir avec un exemple'}).count(),'la proposition se masque d’une touche');
    await seed([legal,person()]);calls.length=0;let taps=0;
    await page.exposeFunction('touche',()=>{taps++});await page.evaluate(()=>document.addEventListener('click',e=>{if(e.isTrusted)window.touche()},true));
    await press('Ajouter');await press('Devis',dialog);await dialog.getByPlaceholder('Nom, ou début du nom').fill('Mme');await dialog.getByRole('button',{name:/Mme Test/}).click();
    await dialog.getByLabel('Désignation 1').fill('Pose');await dialog.getByLabel('Prix (€)').first().fill('250');await press('Enregistrer le devis',dialog);
    await until(()=>all('quote').length===1,'le devis enregistré');
    check(taps===4,'un devis simple prend 4 touches, aucune pour l’aide : '+taps);
    check(!await panel.count()&&!await bar.count(),'aucune aide ne s’est affichée en chemin');
  }
};
const chosen=process.argv.slice(2),names=Object.keys(scenes).filter(name=>!chosen.length||chosen.includes(name));
await journey({accounts:names.flatMap(name=>[name+'@exemple.fr',name+'2@exemple.fr'])},async site=>{
  const helped={};
  await Promise.all(names.map(async name=>{
    const email=name+'@exemple.fr',check=(condition,text)=>site.check(condition,name+' : '+text),tiny=new Set(),used=helped[name]=[];let last;
    // Une personne devant son écran, dans un espace neuf.
    async function seat(trade='Plombier',{size='telephone',open=true,...more}={}){
      const {page,context,capture:shoot}=await site.visitor(email,{size,name:'aide-'+name,expected:/ERR_(FAILED|INTERNET_DISCONNECTED)/,...more});last=shoot;
      // Ce qui se touche du pouce fait au moins 44 pixels, et le texte de l'aide se lit sans plisser les yeux.
      const measure=async()=>{if(size==='telephone')for(const found of await page.evaluate(()=>[...document.querySelectorAll('.help-panel,.help-bar,.help-dock,.practice,.first-try')].flatMap(zone=>{
        const seen=el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden',name=el=>(el.getAttribute('aria-label')||el.innerText).replace(/\s+/g,' ').slice(0,40),box=el=>el.getBoundingClientRect();
        return [...[...zone.querySelectorAll('button,a,input')].filter(el=>seen(el)&&(box(el).height<43.5||box(el).width<43.5)).map(el=>name(el)+' : '+Math.round(box(el).width)+' × '+Math.round(box(el).height)),
          ...[...zone.querySelectorAll('p')].filter(el=>seen(el)&&parseFloat(getComputedStyle(el).fontSize)<14).map(el=>name(el)+' : '+getComputedStyle(el).fontSize)]})))tiny.add(found)};
      const capture=async title=>{await measure();await shoot(title)};
      const bar=page.locator('.help-bar'),panel=page.locator('.help-panel'),dialog=page.locator('dialog[open]:not(.help-panel)'),calls=[];
      page.on('request',request=>{const url=new URL(request.url());if(request.method()!=='GET'||url.pathname.startsWith('/api/')||!['localhost','127.0.0.1'].includes(url.hostname))calls.push(request.method()+' '+url.pathname)});
      const owner=()=>site.sqlite.prepare('SELECT m.company FROM members m JOIN accounts a ON a.id=m.account WHERE a.email=?').get(email)?.company;
      const all=kind=>site.sqlite.prepare('SELECT payload FROM records WHERE owner=? AND kind=? ORDER BY rowid').all(owner(),kind).map(row=>JSON.parse(row.payload));
      // Tout ce que la base garde de cette entreprise, au signe près.
      const owned=()=>JSON.stringify([site.sqlite.prepare('SELECT * FROM records WHERE owner=? ORDER BY id').all(owner()),site.sqlite.prepare('SELECT * FROM companies WHERE id=?').all(owner())]);
      const press=(label,place=page)=>place.getByRole('button',{name:label,exact:true}).click();
      const home=()=>page.getByRole('heading',{name:/^Bonjour/}).waitFor();
      const seed=async rows=>{for(const row of rows){const {status,message}=await post(page,'/api/records',row.kind==='issuer'?{billing:{action:'seller',value:row}}:{row,remove:false});if(status!==200)throw Error('Fiche d’essai refusée : '+status+' '+message)}await page.reload();await home()};
      const help=async()=>{await arrived(page);await measure();await (await dialog.count()?dialog.last():page).getByRole('button',{name:'Aide',exact:true}).last().click();await panel.waitFor();const screen=await panel.getAttribute('data-screen');if(!used.includes(screen))used.push(screen);await measure()};
      const ask=async words=>{await help();await press('Chercher autre chose',panel);await panel.getByRole('searchbox').fill(words)};
      const says=async(place=panel)=>(await place.innerText()).replace(/\s+/g,' ');
      // Un guide joué par le robot, qui note aussi les écrans traversés.
      const follow=async answers=>{const run=await followGuide(page,answers);used.push(...run.screens.filter(id=>!used.includes(id)));return run};
      // L'aide dit le prochain geste, l'essai le fait, puis vérifie dans la base ou à l'écran ce qu'elle annonce.
      const play=async(id,act,proof,result)=>{
        const {screen,words,absent}=await nextGesture(page);
        if(screen!==id||absent.length)throw Error(id+' : l’aide parle de « '+screen+' »'+(absent.length?' et nomme « '+absent.join(' », « ')+' », absent de l’écran':''));
        if(!used.includes(id))used.push(id);
        await act();await until(proof,id+' : '+result);check(true,id+', « '+words+' » '+result);
      };
      // Une fenêtre qui enregistre encore se ferme toute seule, ou attend la réponse du serveur.
      const shut=()=>until(async()=>{if(await dialog.count())await dialog.last().locator('.sheet-head [data-help="sheet.close"]').click({timeout:500}).catch(()=>{});return !await dialog.count()},'les fenêtres fermées');
      const firm=()=>JSON.parse(site.sqlite.prepare('SELECT payload FROM companies WHERE id=?').get(owner()).payload);
      if(open)await startCompany(site,page,{trade});
      return {page,context,capture,bar,panel,dialog,calls,all,owned,press,home,seed,help,ask,says,follow,play,shut,firm};
    }
    // Une personne arrêtée n'arrête pas les autres.
    try{await scenes[name](site,{seat,check,email});check(!tiny.size,'chaque commande de l’aide fait au moins 44 pixels'+[...tiny].map(t=>' ; '+t).join(''))}
    catch(error){await last?.('arret').catch(()=>{});check(false,String(error.message).split('\n').slice(0,4).join(' '))}
  }));
  if(!chosen.length&&!site.problems.length)observe('situations',helped);
});
