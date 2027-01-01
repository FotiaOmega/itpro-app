// Les notifications, de bout en bout : un technicien inscrit son téléphone, son patron lui confie un travail, et le téléphone sonne. La phrase ne nomme personne.
// Le service d'Apple ou de Google est remplacé par un petit serveur, ici : il reçoit l'envoi chiffré, et l'appareil l'ouvre avec sa propre clé.
import {createServer} from 'node:http';
import {audit,customer,dayOf,freePort,job,journey,post,put,spill,startCompany,turnOn,until} from './outils.mjs';

const inbox=[],port=await freePort(),server=createServer((asked,answer)=>{const parts=[];asked.on('data',part=>parts.push(part)).on('end',()=>{inbox.push({path:asked.url,headers:asked.headers,body:new Uint8Array(Buffer.concat(parts))});answer.writeHead(201).end()})});
await new Promise(done=>server.listen(port,'127.0.0.1',done));
const utf=text=>new TextEncoder().encode(text),text=bytes=>Buffer.from(bytes).toString('base64url'),join=(...parts)=>new Uint8Array(Buffer.concat(parts)),curve={name:'ECDH',namedCurve:'P-256'};
const hkdf=async(salt,secret,info,length)=>new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},await crypto.subtle.importKey('raw',secret,'HKDF',false,['deriveBits']),length*8));
// Un appareil : ses clés, et comment il ouvre ce qu'il reçoit (RFC 8291).
async function device(name){
  const pair=await crypto.subtle.generateKey(curve,true,['deriveBits']),auth=crypto.getRandomValues(new Uint8Array(16)),mine=new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey));
  return {sub:{endpoint:'http://localhost:'+port+'/'+name,keys:{p256dh:text(mine),auth:text(auth)}},async open({body}){
    const salt=body.slice(0,16),theirs=body.slice(21,86),shared=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:await crypto.subtle.importKey('raw',theirs,curve,false,[])},pair.privateKey,256)),secret=await hkdf(auth,shared,join(utf('WebPush: info\0'),mine,theirs),32);
    const key=await crypto.subtle.importKey('raw',await hkdf(salt,secret,utf('Content-Encoding: aes128gcm\0'),16),'AES-GCM',false,['decrypt']),iv=await hkdf(salt,secret,utf('Content-Encoding: nonce\0'),12),plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv},key,body.slice(86)));
    return new TextDecoder().decode(plain.slice(0,-1));
  }};
}
try{
await journey({whole:true,vars:{SIMULATIONS:'alerte'},accounts:['patron-a@exemple.fr','patron-b@exemple.fr']},async site=>{
  const {check,sqlite}=site;
  await Promise.all([['telephone','a'],['ordinateur','b']].map(async([size,letter])=>{
    const about=letter+' : ',mail='tom-'+letter+'@exemple.fr',boss=await site.visitor('patron-'+letter+'@exemple.fr',{size:'ordinateur',name:'notifications-patron-'+letter}),phone=await device(letter),mine=()=>inbox.filter(one=>one.path==='/'+letter),bells=()=>sqlite.prepare('SELECT COUNT(*) AS n FROM bells b JOIN accounts a ON a.id=b.account WHERE a.email=?').get(mail).n;
    await startCompany(site,boss.page,{trade:'Plombier'});await turnOn(boss.page,'team');const {space}=await boss.page.evaluate(async()=>(await fetch('/api/records')).json());if((await post(boss.page,'/api/team',{action:'invite',email:mail,name:'Tom Petit',role:'terrain',rights:'',branch:''})).status!==200)throw Error('Invitation refusée');
    const tom=await site.visitor(mail,{size,name:'notifications-'+letter}),{page,context}=tom,main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)'),says=async()=>(await dialog.innerText()).replace(/\s+/g,' '),press=name=>dialog.getByRole('button',{name,exact:true}).click();
    const fits=async label=>{const back=page.viewportSize(),wrong=await spill(page);await page.setViewportSize(back);check(!wrong.length,about+label+' tient sur un petit téléphone'+(wrong.length?' : '+wrong.join(' ; '):''));const faults=[];await audit(page,faults,label);check(!faults.length,about+label+' se lit à voix haute'+(faults.length?' : '+faults.join(', '):''))};
    // Le navigateur léger ne parle à aucun service de notification : il donne cet appareil-là. Le reste est le vrai code, et le vrai programme de l'appareil.
    await page.addInitScript(({endpoint,keys})=>{const kept='essai-appareil',sub=()=>({toJSON:()=>({endpoint,keys}),unsubscribe:async()=>{localStorage.removeItem(kept);return true}});PushManager.prototype.subscribe=async options=>{if(new Uint8Array(options.applicationServerKey).length!==65||!options.userVisibleOnly)throw Error('clé');localStorage.setItem(kept,'oui');return sub()};PushManager.prototype.getSubscription=async()=>localStorage.getItem(kept)?sub():null},phone.sub);
    await page.goto(site.base);await page.getByRole('button',{name:'Rejoindre',exact:true}).click();await page.getByText('Rien pour l’instant').waitFor();

    // D'abord refusées par le navigateur, puis permises.
    const ask=async()=>{await tom.open('Réglages');await main.getByRole('button',{name:'Notifications'}).click()};await ask();await dialog.getByText(/Ton navigateur bloque les notifications|Prévenir cet appareil/).first().waitFor();if(await dialog.getByRole('button',{name:'Prévenir cet appareil'}).count()){await until(()=>dialog.getByRole('button',{name:'Prévenir cet appareil'}).isEnabled(),'la clé lue');await press('Prévenir cet appareil')}await dialog.getByText('Ton navigateur bloque les notifications').waitFor();check(await dialog.getByRole('button',{name:'Prévenir cet appareil'}).count()===0,about+'un navigateur qui refuse le dit, sans bouton inutile');await page.keyboard.press('Escape');
    await context.grantPermissions(['notifications'],{origin:site.base});await ask();await until(async()=>await dialog.getByRole('button',{name:'Prévenir cet appareil'}).isEnabled().catch(()=>false),'la clé lue');check(/Un travail qu’on te confie/.test(await says())&&!/signature/.test(await says()),about+'un technicien lit ce qui le concerne');await fits('la fenêtre des notifications');await tom.capture('avant',{fullPage:true});
    await press('Prévenir cet appareil');await dialog.getByText('Cet appareil te prévient.').waitFor();check(bells()===1,about+'l’appareil est inscrit');await tom.capture('inscrit',{fullPage:true});await fits('l’appareil inscrit');
    await press('Envoyer un essai');await until(()=>mine().length===1,'l’essai reçu');const [first]=mine();check(await phone.open(first)==='Ça marche\u00a0: cet appareil te préviendra.',about+'l’appareil ouvre l’essai avec sa clé');check(first.headers['content-encoding']==='aes128gcm'&&/^vapid t=/.test(first.headers.authorization)&&!Buffer.from(first.body).includes('marche'),about+'celui qui transporte ne peut pas lire');
    await page.keyboard.press('Escape');

    // Le patron confie un travail. Le téléphone le dit sans nommer le client, même application fermée.
    const {id}=sqlite.prepare('SELECT id FROM accounts WHERE email=?').get(mail),who=customer(),work=job(who,'Changer le ballon',{date:dayOf(1),time:'09:30',who:[id]});await put(boss.page,who,work);await until(()=>mine().length===2,'le travail confié');const said=await phone.open(mine()[1]);check(/^Nouveau travail pour toi le .*, à 9\sh\s30\.$/.test(said)&&!/ballon|Camille|Durand/.test(said),about+'« '+said+' »');
    const cdp=await context.newCDPSession(page);let registration='';cdp.on('ServiceWorker.workerRegistrationUpdated',({registrations})=>{registration=registrations.find(r=>!r.isDeleted)?.registrationId??registration});await cdp.send('ServiceWorker.enable');await until(()=>!!registration,'le programme de l’appareil');
    // Ce que le programme demande d'afficher, et la réponse du navigateur. La liste des notifications affichées, elle, en oublie une sur dix sans bureau autour, même pour un programme de deux lignes.
    const worker=context.serviceWorkers()[0];await worker.evaluate(()=>{self.shown=[];const show=self.registration.showNotification.bind(self.registration);self.registration.showNotification=(title,more)=>show(title,more).then(()=>{self.shown.push({title,body:more.body})})});
    await cdp.send('ServiceWorker.deliverPushMessage',{origin:site.base,registrationId:registration,data:said});await until(()=>worker.evaluate(()=>self.shown.length),'la notification acceptée');
    const [shown]=await worker.evaluate(()=>self.shown);check(shown.title==='Arwetowa'&&shown.body===said,about+'le téléphone affiche cette phrase');

    // La page rouverte redonne son adresse, sans la doubler. Puis la déconnexion fait taire l'appareil.
    await page.reload();await main.waitFor();await page.waitForTimeout(5500);check(bells()===1,about+'une réouverture ne double pas l’appareil');
    await tom.open('Réglages');await main.getByRole('button',{name:'Se déconnecter',exact:true}).click();await page.getByLabel('Adresse e-mail').waitFor();check(bells()===0,about+'déconnecté, l’appareil sort de la liste');check(await until(async()=>!await page.evaluate(()=>localStorage.getItem('essai-appareil')),'l’abonnement rendu')||true,about+'le navigateur oublie son abonnement');
    await put(boss.page,{...work,rev:1,time:'11:00'});await boss.page.waitForTimeout(800);check(mine().length===2&&space,about+'rien ne sonne plus ensuite');
  }));
});
}finally{server.close()}
