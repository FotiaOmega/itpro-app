// Les photos de chantier : prises, réduites, vues, imprimées, effacées. Puis sans réseau : gardées sous clé, envoyées une seule fois, et jamais perdues en silence.
// Leur rangement n'est pas encore ouvert en ligne : cet essai en a un sur l'ordinateur. Chaque situation a sa propre entreprise.
import {readFile} from 'node:fs/promises';
import {customer,job,journey,put,sizes,startCompany,until} from './outils.mjs';

const expected=/ERR_INTERNET_DISCONNECTED|ERR_FAILED|ERR_ABORTED|Failed to fetch|Failed to load|status of (401|403|404|409|412|422|503)/;
const names=['album','cave','journee','ouverte','perdue','pleine','sortie'],mail=name=>name+'@exemple.fr',says=async place=>(await place.innerText()).replace(/\s+/g,' ');
// Ce que l'appareil garde, tel qu'un curieux le lirait sur le disque.
const vaulted=page=>page.evaluate(async()=>{
  if(!(await indexedDB.databases()).some(d=>d.name==='arwetowa'))return {names:[],text:''};
  const db=await new Promise((done,fail)=>{const ask=indexedDB.open('arwetowa');ask.onsuccess=()=>done(ask.result);ask.onerror=()=>fail(ask.error)});
  if(!db.objectStoreNames.length)return {names:[],text:''};
  const store=db.transaction('coffre').objectStore('coffre'),all=ask=>new Promise(done=>{ask.onsuccess=()=>done(ask.result)}),[names,values]=await Promise.all([all(store.getAllKeys()),all(store.getAll())]);
  const text=values.filter(v=>v.data).map(v=>new TextDecoder('latin1').decode(v.data)).join('');
  db.close();return {names,text};
});
// Une photo de téléphone, fabriquée dans le navigateur : 3000 sur 2000, avec un lieu caché. « turned » : prise debout, l'appareil a rangé l'image couchée et l'a noté.
// Le haut de l'image, une fois droite, est rouge.
const shot=async(page,{turned=false,seed=1}={})=>Buffer.from(await page.evaluate(async({turned,seed})=>{
  const canvas=document.createElement('canvas');canvas.width=3000;canvas.height=2000;const pen=canvas.getContext('2d');
  pen.fillStyle='#8aa';pen.fillRect(0,0,3000,2000);for(let i=0;i<9000;i++){pen.fillStyle=`hsl(${i*seed%360} 45% ${35+i%40}%)`;pen.fillRect(i*137%3000,i*89*seed%2000,46,31)}
  pen.fillStyle='#d00';if(turned)pen.fillRect(0,0,500,2000);else pen.fillRect(0,0,3000,400);
  const plain=new Uint8Array(await (await new Promise(done=>canvas.toBlob(done,'image/jpeg',.95))).arrayBuffer());
  // Un bloc « Exif » : l'ordre des octets, une seule note (le sens, 6 : un quart de tour), puis un lieu en clair.
  const note=[0x4d,0x4d,0,0x2a,0,0,0,8,0,1,0x01,0x12,0,3,0,0,0,1,0,turned?6:1,0,0,0,0,0,0],body=[...'Exif\0\0'].map(c=>c.charCodeAt(0)).concat(note,[...'GPS 47.7508 N'].map(c=>c.charCodeAt(0))),size=body.length+2;
  return [...plain.slice(0,2),0xff,0xe1,size>>8,size&255,...body,...plain.slice(2)];
},{turned,seed}));

for(const size of process.argv[2]?[process.argv[2]]:Object.keys(sizes)){
  console.log('\nPhotos de chantier, '+size);
  await journey({photos:true,accounts:[...names.map(mail),'voisin@exemple.fr']},async site=>{
    const {check,sqlite}=site;
    const kept=(name,kind='photo')=>sqlite.prepare("SELECT payload FROM records WHERE kind=? AND owner=(SELECT m.company FROM members m WHERE m.account=(SELECT id FROM accounts WHERE email=?)) ORDER BY id").all(kind,mail(name)).map(r=>JSON.parse(r.payload));
    // Une entreprise, une cliente et un travail du jour. « keep » : toutes les fiches gardées sur l'appareil.
    async function seat(name,{keep=false}={}){
      const {page,context,capture:shoot,open}=await site.visitor(mail(name),{size,name:'photos-'+name,expected}),dialog=page.locator('dialog:not(.privacy-gate)'),main=page.getByRole('main');
      await startCompany(site,page);
      const client=customer(),row=job(client,'Pose d’un lavabo',{time:'23:00'});await put(page,client,row);await page.reload();
      const press=(label,place=dialog)=>place.getByRole('button',{name:label,exact:true}).first().click();
      const s={page,context,open,main,dialog,press,client,row,
        capture:async label=>{await page.waitForTimeout(400);await shoot(label)},
        home:()=>page.getByRole('heading',{name:'Bonjour Léa'}).waitFor(),
        job:async(label='Pose d’un lavabo')=>{await page.locator('.vline',{hasText:label}).first().click();await dialog.getByRole('heading',{name:'Photos',exact:true}).waitFor()},
        pick:(label,...files)=>dialog.getByLabel(label,{exact:true}).setInputFiles(files.map((buffer,i)=>({name:'IMG_'+i+'.jpg',mimeType:'image/jpeg',buffer}))),
        tiles:n=>until(async()=>await dialog.locator('.photo-grid li').count()===n,n+' photos à l’écran'),
        marks:text=>dialog.locator('.photo-mark',{hasText:text}),
        close:async()=>{if(await dialog.count())await dialog.locator('[data-help="sheet.close"]').first().click()},
        drawn:()=>page.waitForFunction(()=>[...document.querySelectorAll('dialog[open] img')].every(img=>img.complete&&img.naturalWidth>0),undefined,{timeout:8000}).then(()=>true,()=>false)};
      await s.home();
      if(keep){
        await until(()=>page.evaluate(async()=>!!await caches.match('/')&&!!(await navigator.serviceWorker.getRegistration())?.active),'application rangée sur l’appareil');
        await press('Garder sur cet appareil',main);await until(async()=>(await vaulted(page)).names.includes('fiches'),'fiches rangées');
      }
      return s;
    }
    // Le tour complet, avec du réseau.
    {
      const s=await seat('album'),{page,dialog,press,capture,row}=s;
      await s.job();
      await s.pick('Photo avant',await shot(page,{turned:true}));await s.tiles(1);
      await s.pick('Photo après',await shot(page,{seed:7}),await shot(page,{seed:11}));await s.tiles(3);
      await until(()=>kept('album').length===3,'trois photos rangées');await until(async()=>!await dialog.locator('.photo-mark').count(),'plus rien en attente');
      await dialog.locator('.photo-grid').last().scrollIntoViewIfNeeded();check(await s.drawn(),'les trois photos s’affichent dans la fiche');await capture('fiche');
      check(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'rien ne dépasse');
      const photos=kept('album').sort((a,b)=>a.at.localeCompare(b.at)),first=photos[0].id.slice(6);
      check(photos.map(p=>p.when).join()==='before,after,after'&&photos.every(p=>p.visit===row.id),'chaque photo garde son travail et son moment');
      const read=(id,mini='')=>page.evaluate(async path=>{
        const answer=await fetch(path),bytes=new Uint8Array(await answer.arrayBuffer());if(!answer.ok)return {status:answer.status};
        const image=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'})),canvas=new OffscreenCanvas(image.width,image.height),pen=canvas.getContext('2d');pen.drawImage(image,0,0);
        const [r,g,b]=pen.getImageData(image.width/2,image.height*.05,1,1).data;
        return {status:200,size:bytes.length,width:image.width,height:image.height,red:r>150&&g<90&&b<90,secret:/GPS|Exif/.test(new TextDecoder('latin1').decode(bytes))};
      },'/api/photos?id='+id+mini);
      const big=await read(first),small=await read(first,'&mini=1');
      check(big.size<=450_000&&Math.max(big.width,big.height)<=1600,'la photo est réduite : '+big.width+' sur '+big.height+', '+Math.round(big.size/1024)+' Ko');
      check(small.size<=40_000&&Math.max(small.width,small.height)<=320,'la fiche montre une petite image : '+Math.round(small.size/1024)+' Ko');
      check(big.height>big.width&&big.red&&small.height>small.width&&small.red,'prise debout, la photo reste debout');
      check(!big.secret&&!small.secret,'le lieu caché dans le fichier n’est pas parti');
      await s.pick('Photo avant',Buffer.from('pas une image'));
      await dialog.locator('.errorblock').waitFor();check(/ne peut pas être lue/.test(await says(dialog.locator('.errorblock').first())),'un fichier illisible est refusé avec une phrase claire');
      check(!(await vaulted(page)).names.length,'tout est parti : l’appareil ne garde rien, pas même la clé');

      await dialog.locator('.photo-grid button').first().click();await dialog.getByText(/^Avant, le/).waitFor();check(await s.drawn(),'la photo s’ouvre en grand');await capture('grande');
      await press('Retour');await dialog.locator('.photo-grid').first().waitFor();
      // Le rapport : les photos seulement si Léa le demande.
      await put(page,{...row,rev:1,state:'fini',work:'Lavabo posé'});await page.reload();await s.home();await s.open('Planning');await s.job();await press('Rapport');
      check(!await dialog.locator('.photo-pages').count(),'sans la case, le rapport n’a pas de photo');
      const link=dialog.getByRole('link',{name:'Télécharger le PDF'});await link.waitFor();const plain=await link.getAttribute('href');
      await dialog.getByLabel('Ajouter les photos au rapport').check();await dialog.getByRole('button',{name:'Imprimer',exact:true}).waitFor();
      check(await s.drawn()&&await dialog.locator('.photo-pages img').count()===3,'avec la case, elles y sont toutes, et le bouton attend qu’elles soient arrivées');
      await dialog.locator('.photo-pages').scrollIntoViewIfNeeded();await capture('rapport');await page.emulateMedia({media:'print'});
      check(!await dialog.getByLabel('Ajouter les photos au rapport').isVisible()&&await dialog.locator('.photo-pages').isVisible(),'à l’impression, la case disparaît et les photos restent');await page.emulateMedia({media:null});
      // Le PDF se refait avec les photos : son adresse change, et les trois images sont dedans.
      await until(async()=>await link.count()&&await link.getAttribute('href')!==plain,'PDF refait avec les photos');
      const [report]=await Promise.all([page.waitForEvent('download'),link.click()]);
      check(((await readFile(await report.path())).toString('latin1').match(/\/Subtype \/Image/g)??[]).length===3,'le PDF du rapport contient les trois photos');
      await press('Retour');await dialog.locator('.photo-grid button').first().click();await press('Effacer cette photo');await press('Effacer');
      await dialog.locator('.photo-grid').first().waitFor();await s.tiles(2);check(kept('album').length===2,'une photo s’efface après une confirmation');
      // Un voisin ne voit rien.
      const next=await site.visitor('voisin@exemple.fr',{size,name:'photos-voisin',expected});await startCompany(site,next.page,{name:'Paul Plomberie',contact:'Paul Petit'});
      check(await next.page.evaluate(async id=>(await fetch('/api/photos?id='+id)).status,photos[1].id.slice(6))===404,'le voisin ne peut pas ouvrir une photo de Léa');
      // Le dossier à emporter contient les images.
      await s.close();await s.open('Réglages');await press('Préparer mon dossier',s.main);check(/les photos de tes/.test(await says(dialog)),'« Emporter mes fiches » annonce les photos');
      await press('Préparer le dossier');const [file]=await Promise.all([page.waitForEvent('download'),dialog.getByRole('link',{name:'Télécharger le dossier'}).click()]);
      const zip=(await readFile(await file.path())).toString('latin1');
      check((zip.match(/photos\/\d{4}-\d\d-\d\d-(avant|apres)-[0-9a-f]{8}\.jpg/g)??[]).length>=4,'elles sont dans le dossier');
    }
    // Au fond d'une cave, avec toutes les fiches sur l'appareil : un travail écrit sur place, et ses photos.
    {
      const s=await seat('cave',{keep:true}),{page,context,dialog,press,capture,main}=s;
      await context.setOffline(true);await page.goto(site.base+'/');await s.home();await s.job();
      await s.pick('Photo avant',await shot(page));await s.tiles(1);await until(()=>s.marks('En attente').count(),'photo en attente');await capture('attente');
      check(kept('cave').length===0,'sans réseau, la photo attend sur l’appareil');await s.close();
      await page.getByRole('button',{name:'Ajouter',exact:true}).first().click();await press('Intervention');
      await dialog.getByLabel('Intitulé').fill('Fuite trouvée sur place');await dialog.getByLabel('Client',{exact:true}).fill('Camille');await dialog.locator('[data-help="client.list"]').first().click();
      await dialog.locator('[data-help="visit.save"]').first().click();await dialog.getByRole('heading',{name:'Fuite trouvée sur place'}).waitFor();
      await s.pick('Photo avant',await shot(page,{seed:3}));await s.tiles(1);await s.close();
      await main.getByText('1 changement et 2 photos attendent le réseau').waitFor();check(true,'l’accueil dit ce qui attend');
      const box=await vaulted(page);check(box.names.filter(n=>n.startsWith('image:')).length===2&&!/JFIF|lavabo/.test(box.text),'les photos sont chiffrées sur l’appareil');
      await page.goto(site.base+'/');await s.home();await press('1 changement et 2 photos attendent le réseau',main);await dialog.getByText('Photo avant').first().waitFor();check(await s.drawn(),'refermée puis rouverte, elles attendent toujours');await capture('liste');
      await s.close();await s.job();await dialog.locator('.photo-grid button').first().click();await dialog.getByText(/gardée sur cet appareil/).waitFor();check(await s.drawn(),'une photo pas encore envoyée se voit en grand');await s.close();
      await context.setOffline(false);await until(()=>kept('cave').length===2,'les deux photos sont parties',40_000);
      const visits=kept('cave','visit'),there=visits.find(v=>v.label==='Fuite trouvée sur place');
      check(visits.length===2&&kept('cave').some(p=>p.visit===there?.id),'le travail écrit sur place part avant sa photo');
      await until(async()=>!/attendent? le réseau/.test(await says(main)),'plus rien n’attend');
      // L'écran le dit dès que le serveur a répondu, et l'appareil efface sa copie juste après.
      await until(async()=>!(await vaulted(page)).names.some(n=>/^(photo|image):/.test(n)),'photos effacées de l’appareil');check(true,'aucune photo ne reste sur l’appareil');
    }
    // Rouverte sans réseau, sans la copie des fiches : il ne reste que la journée, et l'appareil photo marche quand même.
    {
      const s=await seat('journee'),{page,context,press,capture}=s,main=page.getByRole('main');await until(()=>page.evaluate(async()=>!!await caches.match('/')&&!!(await navigator.serviceWorker.getRegistration())?.active),'application rangée sur l’appareil');
      await context.setOffline(true);await page.goto(site.base+'/');await page.getByRole('heading',{name:'Pas de connexion'}).waitFor({timeout:20_000});
      await press('Photos',main);await main.getByRole('heading',{name:'Photos',exact:true}).waitFor();
      await main.getByLabel('Photo avant',{exact:true}).setInputFiles([{name:'a.jpg',mimeType:'image/jpeg',buffer:await shot(page)}]);
      await until(async()=>await main.locator('.photo-grid li').count()===1,'photo gardée');await capture('sans-reseau');
      check(await main.getByRole('img',{name:/^Photo avant.*En attente$/}).count()===1,'elle se voit aussitôt, en attente');await press('Retour',main);
      await main.getByRole('button',{name:'Photos · 1'}).waitFor();await capture('journee');await page.goto(site.base+'/');await main.getByRole('button',{name:'Photos · 1'}).waitFor({timeout:20_000});check(true,'refermée puis rouverte, la journée dit combien attendent');
      await context.setOffline(false);await until(()=>kept('journee').length===1,'partie au retour du réseau',40_000);await s.home();await until(async()=>!(await vaulted(page)).names.length,'appareil vide');check(true,'elle part quand l’application s’ouvre, et rien ne reste');
    }
    // Sans avoir demandé la copie de ses fiches : la photo survit quand même à la fermeture.
    {
      const s=await seat('ouverte'),{page,context,main}=s;await s.job();
      await context.setOffline(true);await s.pick('Photo après',await shot(page));await s.tiles(1);
      await main.getByText('1 photo attend le réseau').waitFor({state:'attached',timeout:40_000});check((await vaulted(page)).names.sort().map(n=>n.split(':')[0]).join()==='cle,image,photo','seule la photo est gardée, pas les fiches');
      await context.setOffline(false);await page.goto(site.base+'/');await s.home();await until(()=>kept('ouverte').length===1,'partie après la réouverture',30_000);
      await until(async()=>!(await vaulted(page)).names.length,'appareil vide');check(true,'elle part toute seule, et l’appareil ne garde rien ensuite');
    }
    // La réponse du serveur se perd : la photo est arrivée, elle ne doit pas arriver deux fois.
    {
      const s=await seat('perdue'),{page}=s;await s.job();let lost=0;
      await page.route('**/api/photos?*',async route=>{if(route.request().method()==='POST'&&!lost++){await route.fetch();await route.abort()}else await route.continue()});
      await s.pick('Photo avant',await shot(page));await until(()=>kept('perdue').length===1,'arrivée');await until(async()=>!(await vaulted(page)).names.length,'la photo n’attend plus',60_000);
      check(lost>=1&&kept('perdue').length===1,'une réponse perdue ne fait pas de double');await s.tiles(1);
    }
    // Une fiche déjà pleine, remplie depuis un autre appareil : l'artisan sait pourquoi sa photo ne part pas.
    {
      const s=await seat('pleine'),{page,context,dialog,main,press,capture,row}=s;await s.job();await context.setOffline(true);
      await s.pick('Photo avant',await shot(page));await s.tiles(1);
      const {owner}=sqlite.prepare('SELECT owner FROM records WHERE id=?').get(row.id);
      for(let i=0;i<12;i++){const id='photo:'+crypto.randomUUID();sqlite.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) VALUES (?,?,'photo',NULL,1,?)").run(owner,id,JSON.stringify({kind:'photo',id,visit:row.id,when:'after',at:new Date().toISOString(),size:1,hash:'0'.repeat(64)}))}
      await context.setOffline(false);await page.goto(site.base+'/');await s.home();await main.getByText('1 photo a besoin de ta décision').waitFor({timeout:30_000});
      check(/Une photo n’est pas partie/.test(await says(main)),'l’accueil le met dans « À traiter »');await press('1 photo a besoin de ta décision',main);
      check(/12 photos au plus/.test(await says(dialog)),'la raison est écrite');await capture('retenue');
      await press('Abandonner cette photo');await dialog.getByText('Tout est envoyé').waitFor();check(kept('pleine').length===12&&!(await vaulted(page)).names.length,'abandonnée, elle s’efface de l’appareil');
    }
    // La déconnexion prévient avant de perdre une photo.
    {
      const s=await seat('sortie'),{page,main,press}=s;await s.job();
      await page.route('**/api/photos?*',route=>route.abort());await s.pick('Photo avant',await shot(page));await until(()=>s.marks('En attente').count(),'photo en attente');await s.close();
      await s.open('Réglages');await press('Se déconnecter',main);await page.getByText(/Des photos attendent encore sur cet appareil/).first().waitFor();check((await vaulted(page)).names.length===3,'la déconnexion prévient d’abord');
      await press('Se déconnecter',main);await page.getByRole('heading',{name:/Connexion|Ton espace/}).first().waitFor().catch(()=>{});await until(async()=>!(await vaulted(page)).names.length,'appareil vide');check(true,'puis elle efface tout');
    }
  });
}
