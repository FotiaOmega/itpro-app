// Toutes ses fiches sans réseau : lire, écrire, tout retrouver une seule fois au retour, choisir quand une fiche a changé des deux côtés, et ne rien laisser après la déconnexion.
// Chaque situation a sa propre entreprise, dans son propre navigateur. Le réseau est coupé par le navigateur, l'heure est simulée.
import {customer,dayOf,hide,job,journey,legal,post,put,startCompany,until} from './outils.mjs';

const expected=/ERR_INTERNET_DISCONNECTED|ERR_FAILED|Failed to fetch|Failed to load|status of (401|403|409|412|422|503)/;
const names=['cave','conflit','perdue','onglets','sortie','fermee','refus','vieille','lent'],mail=name=>name+'@exemple.fr';
const press=(name,place)=>place.getByRole('button',{name,exact:true}).first().click(),says=async place=>(await place.innerText()).replace(/\s+/g,' ');
const later=(page,n)=>page.addInitScript(n=>{const Real=Date,ahead=n*864e5;window.Date=class extends Real{constructor(...a){if(a.length)super(...a);else super(Real.now()+ahead)}static now(){return Real.now()+ahead}}},n);
// Tout ce que le coffre contient, tel qu'un curieux le lirait sur le disque.
const vaulted=page=>page.evaluate(async()=>{
  if(!(await indexedDB.databases()).some(d=>d.name==='arwetowa'))return {names:[],text:'',locked:true};
  const db=await new Promise((done,fail)=>{const ask=indexedDB.open('arwetowa');ask.onsuccess=()=>done(ask.result);ask.onerror=()=>fail(ask.error)});
  if(!db.objectStoreNames.length)return {names:[],text:'',locked:true};
  const store=db.transaction('coffre').objectStore('coffre'),all=ask=>new Promise(done=>{ask.onsuccess=()=>done(ask.result)}),[names,values]=await Promise.all([all(store.getAllKeys()),all(store.getAll())]);
  let text='',locked=true;
  for(const value of values){
    if(value instanceof CryptoKey){locked=!value.extractable;continue}
    for(const part of [value,...Object.values(value)])if(part instanceof ArrayBuffer||ArrayBuffer.isView(part))text+=new TextDecoder('latin1').decode(part);else if(typeof part==='string')text+=part;
  }
  db.close();return {names,text,locked};
});

await journey({accounts:names.map(mail)},async site=>{
  const {check,sqlite}=site;
  const row=id=>{const found=sqlite.prepare('SELECT payload FROM records WHERE id=?').get(id);return found&&JSON.parse(found.payload)};
  const rows=(name,kind)=>sqlite.prepare("SELECT payload FROM records WHERE kind=? AND owner=(SELECT m.company FROM members m WHERE m.account=(SELECT id FROM accounts WHERE email=?))").all(kind,mail(name)).map(r=>JSON.parse(r.payload));
  // Le bureau change la fiche depuis un autre appareil.
  const office=(id,more)=>{const old=row(id),next={...old,...more,rev:old.rev+1};sqlite.prepare('UPDATE records SET revision=?,payload=? WHERE id=?').run(next.rev,JSON.stringify(next),id)};
  async function seat(name,{size='telephone',keep=true}={}){
    const {page,context,capture:shoot,open}=await site.visitor(mail(name),{size,name:'hors-ligne-'+name,expected});
    // La fenêtre finit de s'ouvrir avant la photo.
    const capture=async label=>{await page.waitForTimeout(400);await shoot(label)};
    await startCompany(site,page);
    const client=customer(),far=job(client,'Travail lointain',{date:dayOf(9)}),soon=job(client,'Fuite',{time:'23:00'});
    await put(page,client,far,soon);await page.reload();
    const main=page.getByRole('main'),dialog=page.locator('dialog:not(.privacy-gate)'),gate=page.locator('dialog.privacy-gate'),offer=main.locator('.offline-offer');
    await offer.waitFor();if(name==='cave')await capture('proposition');
    await until(()=>page.evaluate(async()=>!!await caches.match('/')&&!!(await navigator.serviceWorker.getRegistration())?.active),'application rangée sur l’appareil');
    const s={page,context,capture,open,main,dialog,gate,offer,client,far,soon,
      home:()=>page.getByRole('heading',{name:'Bonjour Léa'}).waitFor(),
      sheet:title=>dialog.getByRole('heading',{name:title,exact:true}).first().waitFor(),
      waits:text=>main.getByText(text).first().waitFor(),
      // Fermée puis rouverte sans réseau, comme au fond d'une cave.
      async away(){await context.setOffline(true);await page.goto(site.base+'/');await s.home()},
      async edit(fields){await open('Clients');await main.getByRole('button',{name:/Camille Durand/}).first().click();await press('Modifier le client',dialog);for(const [label,value] of Object.entries(fields))await dialog.getByLabel(label,{exact:true}).fill(value);await press('Enregistrer',dialog);await dialog.getByText(Object.values(fields)[0]).first().waitFor()},
      close:async()=>{if(await dialog.count())await dialog.getByRole('button',{name:'Fermer'}).first().click()}};
    if(keep){await press('Garder sur cet appareil',offer);await offer.waitFor({state:'detached'});await until(async()=>(await vaulted(page)).names.includes('fiches'),'fiches rangées')}
    return s;
  }
  const trials={
    // Une journée sans réseau, puis tout arrive, une seule fois et dans l'ordre.
    async cave(){
      const s=await seat('cave'),{page,context,capture,open,main,dialog,client,far}=s;
      check((await post(page,'/api/records',{billing:{action:'seller',value:legal}})).status===200,'informations légales enregistrées');await page.reload();await s.home();await page.waitForTimeout(1000);
      const box=await vaulted(page);
      check(box.locked&&box.text.length>200&&!/Camille|Lilas|lointain/.test(box.text),'les fiches gardées sont chiffrées, et la page ne peut pas sortir la clé');
      check(!(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage)))).includes('Travail lointain'),'rien d’autre ne se garde en clair');
      await s.away();
      check(/Sans réseau\. Tes fiches datent d’aujourd’hui à \d\d:\d\d\./.test(await says(main)),'rouverte sans réseau, l’application dit de quand datent les fiches');
      await capture('accueil');
      await s.edit({'Adresse':'14 rue du Moulin'});
      check((await says(dialog)).includes('14 rue du Moulin'),'la fiche corrigée se lit aussitôt');await s.close();
      await open('Planning');check(await main.getByText('Fuite').count()>0,'le planning se lit');
      await page.getByRole('button',{name:'Ajouter',exact:true}).first().click();await press('Devis',dialog);await s.sheet('Nouveau devis').catch(async()=>{throw Error('pas de devis : '+(await says(dialog)).slice(0,300))});
      await dialog.getByLabel('Objet du devis').fill('Devis écrit dans la cave');
      const fill=(label,value)=>dialog.getByLabel(label,{exact:true}).fill(value);
      await fill('Client','Neuf Sans Réseau');await fill('Adresse','9 rue Neuve');
      await fill('Désignation 1','Pose');const line=dialog.getByRole('group',{name:'Ligne 1',exact:true});
      await line.getByLabel('Quantité').fill('1');await line.getByLabel('Prix (€)').fill('100');
      await capture('devis');await press('Enregistrer le devis',dialog);
      await s.sheet('Devis sans numéro');
      check(!await dialog.getByRole('button',{name:/Accord du client|Envoyer/}).count()&&/attend le réseau/.test(await says(dialog)),'un devis sans numéro ne se signe pas et ne s’envoie pas');
      await capture('devis-attente');await s.close();
      await page.goto(site.base+'/');await s.home();await s.waits('3 changements attendent le réseau');
      check(true,'refermée puis rouverte, les trois changements attendent toujours');
      await press('3 changements attendent le réseau',main);await s.sheet('En attente du réseau');await capture('attente');await s.close();
      await context.setOffline(false);
      await until(()=>rows('cave','quote').length===1&&row(client.id).street==='14 rue du Moulin','tout est parti',25_000);
      await until(async()=>!/attendent? le réseau/.test(await says(main)),'plus rien n’attend');
      const [quote]=rows('cave','quote'),people=rows('cave','person');
      check(quote.seq===1&&people.length===2&&people.some(p=>p.id===quote.clientId&&p.name==='Neuf Sans Réseau'),'le nouveau client part avant son devis, qui reçoit le numéro 1 ('+[quote.seq,people.length,people.some(p=>p.id===quote.clientId)]+')');
      check(row(client.id).rev===2&&row(far.id).rev===1,'chaque fiche n’est écrite qu’une fois');
      check((await vaulted(page)).names.every(n=>!String(n).startsWith('op:')),'rien ne reste en attente sur l’appareil');
      await page.waitForTimeout(1500);
      await context.setOffline(true);await page.goto(site.base+'/');await s.home();await open('Devis');await main.getByText('Devis écrit dans la cave').first().click();await press('Accord du client',dialog);
      await dialog.getByLabel(/accepté par écrit/).check();
      await dialog.locator('form button[type=submit]').click();await dialog.getByRole('alert').first().waitFor();
      check(/réseau/.test(await says(dialog.getByRole('alert').first()))&&!row(quote.id).accepted,'un accord ne se note pas sans réseau, et c’est dit');
    },
    // Le bureau a corrigé la même fiche pendant ce temps.
    async conflit(){
      const s=await seat('conflit'),{context,capture,main,dialog,client}=s;
      await s.away();await s.edit({'Adresse':'1 rue de la Cave'});await s.close();
      office(client.id,{street:'2 rue du Bureau'});await context.setOffline(false);
      await s.waits('1 changement a besoin de ta décision');await s.open('Accueil');
      check(row(client.id).street==='2 rue du Bureau','rien n’est remplacé sans accord');
      check(/Une fiche changée des deux côtés/.test(await says(main)),'l’accueil le met dans « À traiter »');
      await press('1 changement a besoin de ta décision',main);await s.sheet('En attente du réseau');
      check(/Adresse.*1 rue de la Cave.*2 rue du Bureau/.test(await says(dialog)),'les deux versions se lisent côte à côte');await capture('versions');
      await press('Garder ma version',dialog);await until(()=>row(client.id).street==='1 rue de la Cave','ma version arrive');
      check(row(client.id).rev===3,'sa version part, une fois');
      await until(async()=>/Tout est envoyé/.test(await says(dialog)),'plus rien n’attend');await s.close();
      await s.away();await s.edit({'Adresse':'3 rue Oubliée'});await s.close();office(client.id,{street:'4 rue du Bureau'});await context.setOffline(false);
      await s.waits('1 changement a besoin de ta décision');await press('1 changement a besoin de ta décision',main);await press('Garder l’autre',dialog);
      await until(async()=>/Tout est envoyé/.test(await says(dialog)),'plus rien n’attend');await s.close();await s.open('Clients');await main.getByRole('button',{name:/Camille Durand/}).first().click();
      check(row(client.id).street==='4 rue du Bureau'&&(await says(dialog)).includes('4 rue du Bureau'),'ou il garde celle du bureau');
    },
    // Le serveur enregistre, mais la réponse se perd : rien en double.
    async perdue(){
      const s=await seat('perdue'),{page,main,dialog}=s;let lost=0;
      await page.route('**/api/records',async route=>{if(route.request().method()!=='POST'||lost)return route.continue();++lost;await route.fetch();await route.abort('failed')});
      await s.open('Clients');await press('Client',main).catch(()=>press('Nouveau client',main));
      await dialog.getByLabel('Nom ou raison sociale').fill('Réponse Perdue');await press('Enregistrer',dialog);
      await until(()=>rows('perdue','person').some(p=>p.name==='Réponse Perdue'),'fiche écrite');
      await until(async()=>(await vaulted(page)).names.every(n=>!String(n).startsWith('op:')),'doute levé',25_000);
      const twice=rows('perdue','person').filter(p=>p.name==='Réponse Perdue');
      check(lost===1&&twice.length===1&&twice[0].rev===1,'réponse perdue : la fiche existe une seule fois, à sa première version');
      // L'inverse : la demande n'atteint jamais le serveur, alors que l'application se croyait en ligne.
      await s.close();let never=0;await page.unroute('**/api/records');
      await page.route('**/api/records',route=>route.request().method()!=='POST'||never?route.continue():(++never,route.abort('failed')));
      await press('Client',main).catch(()=>press('Nouveau client',main));await dialog.getByLabel('Nom ou raison sociale').fill('Demande Perdue');await press('Enregistrer',dialog);
      await until(()=>rows('perdue','person').some(p=>p.name==='Demande Perdue'),'fiche renvoyée',25_000);
      check(never===1&&rows('perdue','person').filter(p=>p.name==='Demande Perdue').length===1,'demande perdue : la fiche repart toute seule, une seule fois');
    },
    // Deux onglets sur le même appareil.
    async onglets(){
      const s=await seat('onglets',{size:'ordinateur'}),{page,context,client}=s,two=await context.newPage();
      two.setDefaultTimeout(15_000);await two.goto(site.base+'/');await two.getByRole('heading',{name:'Bonjour Léa'}).waitFor();
      await s.away();await s.edit({'Adresse':'5 rue des Onglets'});await s.close();
      await hide(two,true);await hide(two,false);await two.getByRole('main').getByText('1 changement attend le réseau').first().waitFor();
      check(true,'l’autre onglet sait ce qui attend');
      await context.setOffline(false);await until(()=>row(client.id).street==='5 rue des Onglets','envoi',25_000);await page.waitForTimeout(1500);
      check(row(client.id).rev===2,'deux onglets, un seul envoi');
      await until(async()=>!/attend le réseau|décision/.test(await says(two.getByRole('main'))+await says(page.getByRole('main'))),'les deux onglets sont à jour',25_000);
    },
    // Se déconnecter prévient, puis efface tout.
    async sortie(){
      const s=await seat('sortie',{size:'ordinateur'}),{page,context,main,client}=s;
      await s.away();await s.edit({'Adresse':'6 rue Jamais Partie'});await s.close();
      await page.route('**/api/records',route=>route.request().method()==='POST'?route.abort('failed'):route.continue());await context.setOffline(false);
      await s.open('Réglages');await press('Se déconnecter',main);await page.getByText(/Des changements attendent encore sur cet appareil/).first().waitFor();
      check((await vaulted(page)).names.length>0,'se déconnecter prévient quand un changement attend');
      await press('Se déconnecter',main);await page.getByRole('heading',{name:'Connexion',exact:true}).waitFor();
      check(!(await vaulted(page)).names.length&&await page.evaluate(()=>localStorage.length)===0,'puis tout s’efface : ni fiche, ni clé, ni choix');
      await context.setOffline(true);await page.goto(site.base+'/');await page.waitForTimeout(1500);
      check(!/Camille|Bonjour Léa/.test(await says(page.locator('body')))&&row(client.id).rev===1,'sans réseau, l’appareil ne montre plus rien');
    },
    // Appareil perdu : la session est fermée ailleurs.
    async fermee(){
      const s=await seat('fermee',{size:'ordinateur'}),{page,context}=s;
      await s.away();await s.edit({'Adresse':'7 rue Gardée'});await s.close();
      sqlite.prepare('DELETE FROM sessions WHERE account=(SELECT id FROM accounts WHERE email=?)').run(mail('fermee'));
      await context.setOffline(false);await page.getByRole('heading',{name:'Connexion',exact:true}).waitFor({timeout:25_000});
      const {names}=await vaulted(page);
      check(!names.includes('fiches')&&names.some(n=>String(n).startsWith('op:')),'session fermée ailleurs : les fiches s’effacent, le changement pas encore parti reste chiffré');
      await context.setOffline(true);await page.goto(site.base+'/');await page.waitForTimeout(1500);
      check(!/Camille|Bonjour Léa/.test(await says(page.locator('body'))),'sans réseau, plus aucune fiche');
      await context.setOffline(false);await site.signIn(context,mail('fermee'));await page.goto(site.base+'/');await s.home();
      await until(()=>row(s.client.id).street==='7 rue Gardée','changement parti',25_000);check(true,'reconnecté, son changement part');
    },
    // Un navigateur qui refuse de garder : c'est dit, et rien ne fait croire le contraire.
    async refus(){
      const s=await seat('refus',{keep:false}),{page,context,main,offer}=s;
      const strict=await context.newPage();await strict.addInitScript(()=>{IDBFactory.prototype.open=()=>{throw new DOMException('refus','SecurityError')}});
      await strict.goto(site.base+'/');const there=strict.locator('.offline-offer');await there.waitFor();
      await press('Garder sur cet appareil',there);await there.getByRole('alert').waitFor();
      check(/refuse de garder tes fiches/.test(await says(there)),'un appareil qui refuse le dit');await strict.close();
      await page.reload();await offer.waitFor();await press('Pas sur cet appareil',offer);await offer.waitFor({state:'detached'});await page.reload();await s.home();
      check(!await offer.count()&&!(await vaulted(page)).names.includes('fiches'),'« Pas sur cet appareil » : la question ne revient pas, rien n’est gardé');
      await s.open('Réglages');await press('Garder mes fiches sur cet appareil',main);await press('Ne plus garder mes fiches ici',main);await main.getByRole('button',{name:'Garder mes fiches sur cet appareil'}).waitFor();
      check(!(await vaulted(page)).names.length,'le choix se change dans les réglages, et la copie s’efface');
    },
    // Huit jours sans réseau : la copie ne s'ouvre plus.
    async vieille(){
      const s=await seat('vieille'),{page,context,main}=s;
      await later(page,8);await context.setOffline(true);await page.goto(site.base+'/');await page.waitForTimeout(2000);
      check(!/Bonjour Léa|Travail lointain/.test(await says(page.locator('body')))&&!await main.locator('.next-job').count(),'huit jours sans réseau : les fiches ne s’ouvrent plus');
    },
    // Un réseau qui traîne : les fiches s'affichent après quatre secondes, puis se mettent à jour. Et le téléphone rallumé retrouve l'application, pas la journée.
    async lent(){
      const s=await seat('lent'),{page,context,main,gate}=s;
      await page.route('**/api/**',route=>setTimeout(()=>route.continue().catch(()=>{}),7000));
      await page.goto(site.base+'/');const started=Date.now();await s.home();
      check(Date.now()-started<6500&&/Sans réseau/.test(await says(main)),'réseau trop lent : les fiches gardées s’ouvrent sans attendre');
      await until(async()=>!/Sans réseau\./.test(await says(main)),'fiches à jour',20_000);check(true,'puis la réponse arrive, et le message part');
      await page.unroute('**/api/**');await context.setOffline(true);await hide(page,true);await hide(page,false);
      await gate.waitFor({state:'hidden'});await s.waits(/Sans réseau\. Tes fiches datent/);
      check(await main.isVisible(),'téléphone rallumé sans réseau : l’application se rouvre sur toutes les fiches');
    }
  };
  const chosen=process.argv.slice(2),list=chosen.length?chosen:names;
  // Trois navigateurs à la fois : une machine chargée fait mentir les délais.
  const queue=[...list];
  await Promise.all([1,2,3].map(async()=>{for(let name;name=queue.shift();)try{await trials[name]()}catch(error){check(false,name+' : '+String(error.message).split('\n').slice(0,4).join(' '))}}));
});
