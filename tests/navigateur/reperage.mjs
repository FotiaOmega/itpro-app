// Le montage avant et après cache tout seul les visages de face et les plaques. Les photos sont dessinées : aucune vraie personne, aucune vraie plaque.
import {blank,face,plate,shot} from '../support/drawn.mjs';
import {audit,customer,dayOf,job,journey,put,spill,startCompany,turnOn,until} from './outils.mjs';

await journey({accounts:['patron-a@exemple.fr','patron-b@exemple.fr']},async site=>{
  const {check}=site;
  await Promise.all([['telephone','a'],['ordinateur','b']].map(async([size,letter])=>{
    const about=letter+' : ',boss=await site.visitor('patron-'+letter+'@exemple.fr',{size,name:'reperage-'+letter,reducedMotion:'reduce'}),{page}=boss,main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)'),notice=dialog.getByText(/repéré|Recherche des visages/);
    const fits=async label=>{const back=page.viewportSize(),wrong=await spill(page);await page.setViewportSize(back);check(!wrong.length,about+label+' tient à l’écran'+(wrong.length?' : '+wrong.join(', '):''));const faults=[];await audit(page,faults,label);check(!faults.length,about+label+' : rien à redire pour l’accessibilité'+(faults.length?' : '+faults.join(' ; '):''))};
    // La photo dessinée devient un vrai fichier JPEG, comme celui d'un téléphone.
    const jpeg=async photo=>Buffer.from(await page.evaluate(async([gray,w,h])=>{const board=document.createElement('canvas');board.width=w;board.height=h;const pen=board.getContext('2d'),image=pen.createImageData(w,h),bytes=atob(gray);for(let i=0;i<w*h;i++){const v=bytes.charCodeAt(i);image.data.set([v,v,v,255],i*4)}pen.putImageData(image,0,0);return board.toDataURL('image/jpeg',.9).split(',')[1]},[Buffer.from(shot(photo)).toString('base64'),photo.width,photo.height]),'base64');
    const give=async(side,photo)=>{const from=Date.now();await dialog.locator('.promo-pair>div').nth(side).locator('input[type=file]').setInputFiles({name:'photo.jpg',mimeType:'image/jpeg',buffer:await jpeg(photo)});await dialog.getByText(/repérés? et caché|ni plaque repérés/).waitFor();return Date.now()-from},zones=side=>dialog.locator('.promo-pair>div').nth(side).locator('.promo-shot i');
    await startCompany(site,page,{trade:'Mécanicien automobile'});await turnOn(page,'site');const who=customer(),work=job(who,'Refaire la peinture',{state:'fini',work:'Peinture refaite.',date:dayOf(-2)});await put(page,who,work);await page.reload();await main.waitFor();
    await boss.open('Clients');await main.getByRole('button',{name:/Camille Durand/}).first().click();await dialog.getByRole('button',{name:/Refaire la peinture/}).first().click();await dialog.getByRole('button',{name:'Montage avant et après'}).click();

    // À gauche, une plaque. À droite, un visage et une plaque. Tout est caché avant que l'artisan ne touche l'écran.
    const first=await give(0,plate(blank(),230,300,180));check(await zones(0).count()===1&&await zones(0).first().evaluate(el=>el.className==='wide'),about+'la plaque est repérée et cachée, en '+first+' ms');
    await give(1,plate(face(blank(),270,80,110),230,330,180));check(await zones(1).count()===2,about+'le visage et la plaque sont repérés');await notice.waitFor();await boss.capture('cache',{fullPage:true});await fits('le montage');
    // Dans l'image finale, plus rien ne se lit : une ligne de lettres passe sans cesse du noir au blanc, une zone cachée n'a que quelques carrés.
    const jumps=side=>dialog.locator('canvas').evaluate((board,side)=>{const pen=board.getContext('2d'),half=(board.width-6)/2,tall=board.height-128,scale=tall/480,y=Math.round((side?349:319)*scale),x=Math.round((side?half+6:0)+half/2-90*scale),{data}=pen.getImageData(x,y,Math.round(180*scale),1);let turns=0,last=null;for(let i=0;i<data.length;i+=4){const dark=data[i]<130;if(last!==null&&dark!==last)turns++;last=dark}return turns},side);
    await until(async()=>await jumps(0)<=6&&await jumps(1)<=6,'plaques illisibles');check(true,about+'aucune plaque ne se lit dans l’image : '+await jumps(0)+' et '+await jumps(1)+' changements');
    // Une zone de trop s'enlève d'un toucher, et la plaque se lit alors : la mesure voit donc bien la différence.
    const box=await zones(0).first().boundingBox();await page.mouse.click(box.x+box.width/2,box.y+box.height/2);check(await zones(0).count()===0,about+'un toucher enlève la zone');await until(async()=>await jumps(0)>10,'plaque lisible');check(true,about+'sans sa zone, la plaque se lit : '+await jumps(0)+' changements');
    await page.mouse.click(box.x+box.width/2,box.y+box.height/2);check(await zones(0).count()===1,about+'un autre toucher en repose une');
    // Une photo sans rien à cacher le dit, sans rien promettre.
    await give(0,blank());check(await zones(0).count()===0&&/Vérifie quand même/.test(await dialog.innerText()),about+'rien à cacher se dit aussi');
  }));
});
