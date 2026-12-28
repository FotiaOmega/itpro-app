// Les photos de chantier : avant, après, en grand, dans le rapport, puis effacées. Le lieu caché dans le fichier ne part pas.
import {journey,post,sizes,startCompany} from './outils.mjs';

const id=()=>crypto.randomUUID(),day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(new Date());
for(const size of process.argv[2]?[process.argv[2]]:Object.keys(sizes)){
  console.log('\nPhotos de chantier, '+size);
  await journey({},async site=>{
    const {check}=site,lea=await site.visitor('lea@exemple.fr',{size,name:'photos'}),{page}=lea,dialog=page.getByRole('dialog');
    const press=(label,place=page)=>place.getByRole('button',{name:label,exact:true}).click(),says=async place=>(await place.innerText()).replace(/\s+/g,' ');
    const home=async()=>{await page.reload();await page.getByRole('heading',{name:/^Bonjour/}).waitFor()},read=()=>page.evaluate(async()=>(await fetch('/api/records')).json());
    await startCompany(site,page);
    const client=id(),job=id();
    for(const row of [{id:client,rev:0,kind:'person',name:'Marie Durand',plan:'Particulier',email:'marie@exemple.fr',phone:'',street:'3 rue des Lilas',city:'68100 Mulhouse',notes:''},
      {id:job,rev:0,kind:'visit',clientId:client,label:'Pose d’un lavabo',service:'custom',date:day,time:'10:00',minutes:60,state:'plan',place:'onsite',price:9000,travel:0,parts:0,work:'',signature:'',signer:''}]){
      const answer=await post(page,'/api/records',{row,remove:false});if(answer.status!==200)throw Error(answer.message);
    }
    await home();
    // Une vraie photo de 3000 sur 2000, fabriquée dans le navigateur, avec un lieu ajouté dans un bloc « Exif ».
    const shot=async color=>Buffer.from(await page.evaluate(async color=>{
      const canvas=document.createElement('canvas');canvas.width=3000;canvas.height=2000;const pen=canvas.getContext('2d');
      pen.fillStyle=color;pen.fillRect(0,0,3000,2000);for(let i=0;i<4000;i++){pen.fillStyle=`hsl(${i%360} 60% ${30+i%40}%)`;pen.fillRect((i*137)%3000,(i*89)%2000,60,40)}
      const plain=new Uint8Array(await (await new Promise(done=>canvas.toBlob(done,'image/jpeg',.95))).arrayBuffer()),text=[...'Exif\0\0GPS 47.7508'].map(c=>c.charCodeAt(0)),size=text.length+2;
      return [...plain.slice(0,2),0xff,0xe1,size>>8,size&255,...text,...plain.slice(2)];
    },color));
    const open=async()=>{await page.locator('.vline',{hasText:'Pose d’un lavabo'}).first().click();await dialog.waitFor()};
    await open();
    const pick=async(label,files)=>{await dialog.getByLabel(label,{exact:true}).setInputFiles(files.map((buffer,i)=>({name:'photo'+i+'.jpg',mimeType:'image/jpeg',buffer})))};
    await pick('Photo avant',[await shot('#a33')]);
    await dialog.locator('.photo-grid img').first().waitFor();
    await pick('Photo après',[await shot('#3a3'),await shot('#33a')]);
    await dialog.locator('.photo-grid button').nth(2).waitFor();
    const drawn=()=>page.waitForFunction(()=>[...document.querySelectorAll('dialog img')].every(img=>img.complete&&img.naturalWidth>0),undefined,{timeout:8000}).then(()=>true,()=>false);
    await dialog.locator('.photo-grid').last().scrollIntoViewIfNeeded();
    check(await drawn(),'les trois photos s’affichent');
    await lea.capture('fiche');
    check(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'rien ne dépasse');
    const {photos}=await read(),sent=await page.evaluate(async id=>{const bytes=new Uint8Array(await (await fetch('/api/photos?id='+id)).arrayBuffer());return {size:bytes.length,text:new TextDecoder('latin1').decode(bytes)}},photos[0].id);
    check(photos.map(p=>p.when).join()==='before,after,after','chaque photo garde son moment');
    check(sent.size<=450_000&&!/GPS|Exif/.test(sent.text),'la photo est réduite ('+Math.round(sent.size/1024)+' Ko), et le lieu n’est pas parti');
    await pick('Photo avant',[Buffer.from('pas une image')]);
    check(/ne peut pas être lue/.test(await says(dialog.locator('.errorblock'))),'un fichier illisible est refusé avec une phrase claire');

    await dialog.locator('.photo-grid button').first().click();
    await dialog.getByText(/^Avant, le/).waitFor();check(await drawn(),'la photo s’ouvre en grand');await lea.capture('grande');
    await press('Retour',dialog);await dialog.locator('.photo-grid').first().waitFor();

    // Le rapport : les photos seulement si Léa le demande.
    const {rows}=await read(),row=rows.find(r=>r.id===job);
    await post(page,'/api/records',{row:{...row,state:'fini',work:'Lavabo posé'},remove:false});
    await home();await lea.open('Planning');await open();await press('Rapport',dialog);
    check(!await dialog.locator('.photo-pages').count(),'sans la case, le rapport n’a pas de photo');
    await dialog.getByLabel('Ajouter les photos au rapport').check();
    check(await drawn()&&await dialog.locator('.photo-pages img').count()===3,'avec la case, elles sont dans le rapport');
    await dialog.locator('.photo-pages').scrollIntoViewIfNeeded();await lea.capture('rapport');
    await page.emulateMedia({media:'print'});
    check(!await dialog.getByLabel('Ajouter les photos au rapport').isVisible()&&await dialog.locator('.photo-pages').isVisible(),'à l’impression, la case disparaît et les photos restent');
    await page.emulateMedia({media:null});

    await press('Retour',dialog);await dialog.locator('.photo-grid button').first().click();
    await press('Effacer cette photo',dialog);await press('Effacer',dialog);
    await dialog.locator('.photo-grid').first().waitFor();
    check((await read()).photos.length===2,'une photo s’efface après une confirmation');

    // Un voisin ne voit rien.
    const paul=await site.visitor('paul@exemple.fr',{size,name:'photos-voisin'});await startCompany(site,paul.page,{name:'Paul Plomberie',contact:'Paul Petit'});
    check(await paul.page.evaluate(async id=>(await fetch('/api/photos?id='+id)).status,photos[1].id)===404,'le voisin ne peut pas ouvrir une photo de Léa');
  });
}
