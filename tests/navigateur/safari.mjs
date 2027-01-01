// L'application dans le moteur de Safari (WebKitGTK), sur la taille d'un téléphone : connexion, ouverture, fiches, PDF, signature au doigt, photos, et travail sans réseau.
// Ce n'est pas un iPhone : il manque l'installation, le clavier, l'appareil photo et la barre du téléphone. C'est le même moteur de page, avec ses propres règles sur les cookies, la base de l'appareil et les images.
// Sous Linux : sudo apt install webkit2gtk-driver xvfb openssl, puis « npm run build » et « npm run essai:safari ».
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {newQuote} from '../../app/quotes.ts';
import {today} from '../../app/model.ts';
import {missing,secureDoor,webkitPage} from '../support/webkit.mjs';
import {captures,customer,job,journey,legal,until} from './outils.mjs';

if(missing().length){console.log('Il manque '+missing().join(', ')+'. Sous Linux : sudo apt install webkit2gtk-driver xvfb openssl');process.exit(1)}
// Dans la page : ce que l'artisan voit, dans la fenêtre du dessus. Une commande se cherche par son nom, une case par son titre.
const button=`(name,scope)=>{
  const root=scope?document.querySelector(scope):[...document.querySelectorAll('dialog[open]')].at(-1)??document.body;
  return [...root?.querySelectorAll('button,a')??[]].find(el=>el.checkVisibility()&&!el.disabled&&(el.getAttribute('aria-label')===name||el.innerText.trim()===name));
}`,field=`label=>{
  const root=[...document.querySelectorAll('dialog[open]')].at(-1)??document.body,title=[...root.querySelectorAll('label')].find(el=>el.innerText.trim().startsWith(label));
  return root.querySelector('[aria-label="'+label+'"]')??title?.control??title?.querySelector('input,select,textarea');
}`,within=`(css,text)=>[...document.querySelectorAll(css)].find(el=>el.checkVisibility()&&el.innerText.includes(text))`;
// Une photo prise debout : l'appareil l'a rangée couchée, et l'a noté dans le fichier avec le lieu. Son haut, une fois droite, est rouge.
const upright=page=>page.later(async()=>{
  const canvas=document.createElement('canvas');canvas.width=2400;canvas.height=1600;const pen=canvas.getContext('2d');
  pen.fillStyle='#8aa';pen.fillRect(0,0,2400,1600);pen.fillStyle='#d00';pen.fillRect(0,0,400,1600);
  const plain=new Uint8Array(await (await new Promise(done=>canvas.toBlob(done,'image/jpeg',.9))).arrayBuffer()),letters=text=>[...text].map(c=>c.charCodeAt(0));
  const body=[...letters('Exif\0\0'),0x4d,0x4d,0,0x2a,0,0,0,8,0,1,1,0x12,0,3,0,0,0,1,0,6,0,0,0,0,0,0,...letters('GPS 47.7508 N')],size=body.length+2;
  let text='';for(const byte of [...plain.slice(0,2),0xff,0xe1,size>>8,size&255,...body,...plain.slice(2)])text+=String.fromCharCode(byte);
  return btoa(text);
});

await journey({photos:true},async site=>{
  const {check,sqlite}=site,door=await secureDoor(new URL(site.base).port),page=await webkitPage(),folder=mkdtempSync(join(tmpdir(),'arwetowa-safari-'));let shots=0;
  const shot=async name=>writeFileSync(join(captures,['safari','telephone',String(++shots).padStart(2,'0'),name].join('-')+'.png'),await page.picture());
  const text=words=>page.until(words=>document.body.innerText.includes(words),words,words),count=(kind,words='')=>sqlite.prepare('SELECT COUNT(*) AS n FROM records WHERE kind=? AND payload LIKE ?').get(kind,'%'+words+'%').n;
  const press=async(name,scope)=>(await page.spot(button,'bouton « '+name+' »',name,scope)).click(),choose=async(css,words)=>(await page.spot(within,css+' « '+words+' »',css,words)).click();
  const fill=async(label,value)=>{const one=await page.spot(field,'case « '+label+' »',label);await one.click();await one.type(value)};
  const shut=async()=>{for(let i=0;i<4&&await page.run(()=>!!document.querySelector('dialog[open]'));i++)await press('Fermer');await page.until(()=>!document.querySelector('dialog[open]'),'fenêtre fermée')};
  const send=body=>page.later(async body=>{
    const {space}=await (await fetch('/api/records')).json(),answer=await fetch('/api/records',{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json','X-App-Request':'manager','X-App-Space':space}});
    return answer.status;
  },body);
  const open=async()=>{await page.go(door.base+'/');await text('Bonjour Léa')};
  try{
    console.log('\n'+page.version);
    await page.go(door.base+'/');await page.until(()=>!!document.querySelector('input[type=email]'),'connexion');check(true,'la page de connexion s’affiche');await shot('connexion');
    // La session s'ouvre comme dans les autres essais : le code reçu par e-mail n'est pas rejoué.
    await site.signIn({addCookies:([cookie])=>page.cookie(cookie)},'lea@exemple.fr');
    await page.go(door.base+'/');await (await page.spot(()=>document.querySelector('input[type=search]'),'choix du métier')).type('Plombier');
    await (await page.spot(()=>[...document.querySelectorAll('input[type=radio]')].map(el=>el.closest('label')).find(el=>el?.innerText.trim()==='Plombier'),'métier')).click();await press('Continuer');await text('Quels modules');await press('Continuer');
    await fill('Nom de l’entreprise','Martin Plomberie');await fill('Ton prénom et ton nom','Léa Martin');
    await (await page.spot(()=>[...document.querySelectorAll('label')].find(el=>/J’accepte les conditions/.test(el.innerText))?.querySelector('input'),'accord')).click();await press('Ouvrir mon espace');await text('Bonjour Léa');
    check(true,'l’espace s’ouvre, du métier à l’accueil');

    // Le réseau tombe avant que les écrans soient arrivés. Ce moteur ne redemande jamais un fichier qui a échoué, même quand le réseau revient : il faut rouvrir l'application.
    const settings=async()=>{await press('Plus d’options','.mobile-top');await press('Réglages');await page.spot(()=>document.querySelector('[data-help="backup.open"]'),'réglages')},backup=()=>press('Sauvegarde chiffrée'),title=words=>page.until(words=>document.querySelector('dialog[open] #modal-heading')?.innerText.includes(words),'fenêtre « '+words+' »',words);
    await open();door.cut();await settings();await backup();await title('Écran indisponible');door.restore();await press('Réessayer');await text('Toujours impossible');await shot('ecran-manque');
    await press('Rouvrir l’application');await text('Bonjour Léa');await settings();await backup();await title('auvegarde');check(true,'un écran qui n’est pas arrivé s’ouvre une fois l’application rouverte');await shut();await press('Accueil','.mobile-nav');

    // Le réseau tombe pendant l'ouverture elle-même : ici, une page rechargée retrouve l'échec en mémoire. Sans la copie de l'application sur l'appareil, comme à une première visite.
    await page.later(async()=>{for(const one of await navigator.serviceWorker.getRegistrations())await one.unregister();for(const one of await caches.keys())await caches.delete(one)});
    door.lose(/_next\/static\/chunks/);await page.go(door.base+'/');await text('pas arrivée en entier');door.restore();await page.go(door.base+'/');await text('pas arrivée en entier');await shot('ouverture-manquee');
    await press('Réessayer');await text('Bonjour Léa');check(true,'une ouverture manquée se rattrape avec « Réessayer »');
    // Un seul fichier perdu : l'application démarre à moitié, et c'est son écran d'erreur qui s'affiche.
    const last=await page.run(()=>new URL([...document.querySelectorAll('link[rel=modulepreload]')].at(-1).href).pathname);
    door.lose(new RegExp(last.replace(/[.]/g,'\\.')));await page.go(door.base+'/');await page.until(()=>/pas arrivée en entier|Affichage interrompu/.test(document.body.innerText),'message');door.restore();
    await press('Réessayer');await text('Bonjour Léa');check(true,'un seul fichier perdu aussi');
    door.lose(/\.css/);await page.go(door.base+'/');await text('Bonjour Léa');door.restore();await page.until(()=>getComputedStyle(document.body).backgroundColor!=='rgba(0, 0, 0, 0)','feuille de style revenue');check(true,'et la feuille de style revient toute seule');

    // Une cliente, son travail du jour et un devis.
    const client=customer(),visit=job(client,'Contrôle de la chaudière',{time:'23:00',state:'actif'});
    check(await send({row:client,remove:false})===200&&await send({row:visit,remove:false})===200&&await send({billing:{action:'seller',value:legal}})===200,'les fiches s’enregistrent');
    const company=await page.later(async()=>(await (await fetch('/api/records')).json()).company),offer=(who,label)=>send({row:{...newQuote(company,today(),who.id,legal),label,lines:[{label,qty:1,unit:28000,rate:0}]},remove:false});
    await offer(client,'Salle de bain');await open();await text(visit.label);await shot('accueil');
    const wide=[];for(const [label,seen] of [['Planning','Créneaux libres'],['Clients','Tes clients'],['Finances','À encaisser'],['Accueil','Bonjour Léa']]){
      await press(label,'.mobile-nav');await text(seen);if(await page.run(()=>document.scrollingElement.scrollWidth-innerWidth)>1)wide.push(label);
    }
    check(!wide.length,'aucune page ne dépasse'+(wide.length?' : '+wide.join(', '):''));
    await press('Ajouter','.mobile-nav');await press('Client');await fill('Nom ou raison sociale','Łukasz Wójcik');await press('Enregistrer');await until(()=>count('person','ukasz'),'client écrit au clavier');check(true,'un client écrit au clavier s’enregistre');

    // Deux PDF : le second a des lettres qui demandent l'autre police.
    await offer(JSON.parse(sqlite.prepare("SELECT payload FROM records WHERE payload LIKE '%ukasz%'").get().payload),'Tube ≤ 10 m');await open();
    await page.run(()=>{window.weights=[];const real=URL.createObjectURL;URL.createObjectURL=file=>{window.weights.push(file.size);return real.call(URL,file)}});
    await press('Plus d’options','.mobile-top');await press('Devis');
    for(const [name,least] of [['Camille',1000],['Wójcik',200_000]]){
      await choose('[data-help="quote.line"]',name);
      const weight=await page.until(()=>[...document.querySelectorAll('dialog a')].some(el=>/PDF/.test(el.innerText)&&el.href.startsWith('blob:'))&&window.weights.at(-1),'PDF de '+name);
      check(weight>least,'le PDF de '+name+' est prêt : '+Math.round(weight/1000)+' Ko');if(name==='Camille')await shot('devis');await shut();
    }

    // Une photo prise debout, choisie dans le téléphone. Safari a ses propres règles pour lire, tourner et réduire une image.
    const file=join(folder,'IMG_0001.jpg');writeFileSync(file,Buffer.from(await upright(page),'base64'));
    const take=async label=>(await page.spot('label=>document.querySelector(\'dialog[open] input[type=file][aria-label="\'+label+\'"]\')??[...document.querySelectorAll("dialog[open] label")].find(el=>el.innerText.trim()===label)?.querySelector("input[type=file]")','case « '+label+' »',label)).type(file);
    const pictures=()=>page.until(()=>{const all=[...document.querySelectorAll('dialog[open] .photo-grid img')];return all.length&&all.every(el=>el.complete&&el.naturalWidth)&&all.length},'photo affichée');
    await press('Accueil','.mobile-nav');await choose('.next-job button',visit.label);await take('Photo avant');await until(()=>count('photo')===1,'photo rangée');await pictures();await shot('photo');
    const kept=await page.later(async id=>{
      const bytes=new Uint8Array(await (await fetch('/api/photos?id='+id)).arrayBuffer()),image=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'})),canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
      const pen=canvas.getContext('2d');pen.drawImage(image,0,0);const [red,green]=pen.getImageData(image.width/2,image.height*.05,1,1).data;
      return {size:bytes.length,width:image.width,height:image.height,right:red>150&&green<90,secret:/GPS|Exif/.test(new TextDecoder('latin1').decode(bytes))};
    },JSON.parse(sqlite.prepare("SELECT payload FROM records WHERE kind='photo'").get().payload).id.slice(6));
    check(kept.right&&kept.height>kept.width&&Math.max(kept.width,kept.height)<=1600&&kept.size<=450_000,'une photo prise debout reste debout, et réduite : '+kept.width+' sur '+kept.height+', '+Math.round(kept.size/1000)+' Ko');
    check(!kept.secret,'le lieu caché dans le fichier n’est pas parti');await shut();

    // Le client signe avec son doigt.
    await press('Terminer','.next-job');const pad='[aria-label="Zone de signature"]';await page.spot(css=>document.querySelector(css),'zone de signature',pad);await new Promise(next=>setTimeout(next,400));
    const [x,y]=await page.run(css=>{const box=document.querySelector(css).getBoundingClientRect();return [Math.round(box.left)+40,Math.round(box.top)+50]},pad);
    await page.gesture([{type:'pointer',id:'doigt',parameters:{pointerType:'touch'},actions:[{type:'pointerMove',duration:0,x,y},{type:'pointerDown',button:0},...Array.from({length:12},(_,i)=>({type:'pointerMove',duration:20,x:x+i*14,y:y+Math.round(Math.sin(i)*22)})),{type:'pointerUp',button:0}]}]);
    await fill('Travail réalisé','Fait.');await shot('signature');await press('Terminer l’intervention');
    check(await until(()=>JSON.parse(sqlite.prepare('SELECT payload FROM records WHERE id=?').get(visit.id).payload).signature.length>20,'compte rendu signé').catch(()=>false),'une signature au doigt s’enregistre avec le compte rendu');

    // Toutes les fiches sur l'appareil, puis plus de réseau du tout.
    await new Promise(next=>setTimeout(next,600));await shut();await press('Garder sur cet appareil');
    const vault=()=>page.later(async()=>{
      if(!(await indexedDB.databases()).some(one=>one.name==='arwetowa'))return [];
      const base=await new Promise((done,fail)=>{const ask=indexedDB.open('arwetowa');ask.onsuccess=()=>done(ask.result);ask.onerror=()=>fail(ask.error)});
      const names=base.objectStoreNames.length?await new Promise(done=>{const ask=base.transaction('coffre').objectStore('coffre').getAllKeys();ask.onsuccess=()=>done(ask.result)}):[];
      base.close();return names;
    });
    await until(async()=>(await vault()).includes('fiches'),'fiches rangées');check(true,'les fiches se gardent sur l’appareil');
    await page.until(async()=>!!(await navigator.serviceWorker.getRegistration())?.active,'application rangée');await until(()=>page.later(async()=>!!await caches.match('/')),'page rangée');
    door.cut();await open();check(true,'sans réseau, l’application s’ouvre avec les fiches');await shot('sans-reseau');
    await press('Ajouter','.mobile-nav');await press('Client');await fill('Nom ou raison sociale','Client de la cave');await press('Enregistrer');await until(async()=>(await vault()).some(name=>name.startsWith('op:')),'changement en attente');await shut();
    await press('Planning','.mobile-nav');await choose('[data-help="job.line"]',visit.label);await take('Photo après');await until(async()=>(await vault()).filter(name=>name.startsWith('image:')).length===1,'photo gardée');await pictures();
    check(count('person','cave')===0&&count('photo')===1,'un client et une photo attendent sur l’appareil');await shot('en-attente');await shut();
    door.restore();await until(()=>count('person','cave')===1&&count('photo')===2,'envoi au retour du réseau',60_000);await new Promise(next=>setTimeout(next,1500));
    check(count('person','cave')===1&&count('photo')===2,'au retour du réseau, ils partent une seule fois');
    check(await until(async()=>!(await vault()).some(name=>name.startsWith('image:')),'appareil vidé').catch(()=>false),'la photo envoyée ne reste pas sur l’appareil');
  }catch(error){await shot('arret').catch(()=>{});throw error}
  finally{await page.close();door.close();rmSync(folder,{recursive:true,force:true})}
});
