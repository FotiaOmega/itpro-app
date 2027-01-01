// Un iPhone ne sait pas lire un code-barres : Arwetowa le fait lui-même, sur l'appareil. Les codes sont dessinés, puis photographiés de travers.
import {renderSVG} from 'uqr';
import {newRow} from '../../app/kinds.ts';
import {journey,put,spill,startCompany,turnOn,until} from './outils.mjs';

const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1';
await journey({accounts:['a@exemple.fr','b@exemple.fr']},async site=>{
  const {check}=site;
  await Promise.all([['telephone',iphone,'a'],['ordinateur',undefined,'b']].map(async([size,userAgent,letter])=>{
    const about=letter+' : ',boss=await site.visitor(letter+'@exemple.fr',{size,name:'codes',...(userAgent&&{userAgent})}),{page,context}=boss,main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)');
    await startCompany(site,page,{trade:'Plombier'});await turnOn(page,'stock');await put(page,newRow('item',{label:'Joint fibre 15x21',code:'3017620422003'}),newRow('item',{label:'Robinet d’arrêt',ref:'RB-1521'}));await page.reload();await main.waitFor();await boss.open('Stock');await main.getByText('Joint fibre 15x21').waitFor();await page.waitForTimeout(400);
    // Sur un ordinateur, sans appareil photo à tenir en main, le bouton n'est pas là.
    if(!userAgent){check(await main.getByText('Scanner',{exact:true}).count()===0,about+'pas de bouton « Scanner » sur un ordinateur');return}
    // La photo : un fond de table, une étiquette, et le code un peu penché. Le navigateur en fait un JPEG, comme un téléphone.
    const jpeg=async draw=>Buffer.from(await page.evaluate(async draw=>{const board=document.createElement('canvas');board.width=1200;board.height=900;const pen=board.getContext('2d');pen.fillStyle='#6b6257';pen.fillRect(0,0,1200,900);pen.translate(600,450);pen.rotate(.09);pen.fillStyle='#f4f2ec';pen.fillRect(-420,-300,840,600);pen.fillStyle='#1c1c1c';
      // Une barre large est un seul trait : deux traits penchés côte à côte laisseraient un fil blanc entre eux.
      if(draw.bars)for(const {0:run,index} of draw.bars.matchAll(/1+/g))pen.fillRect(-285+index*6,-150,run.length*6,300);else{const image=new Image();image.src='data:image/svg+xml;utf8,'+encodeURIComponent(draw.svg);await image.decode();pen.drawImage(image,-200,-200,400,400)}
      return board.toDataURL('image/jpeg',.85).split(',')[1]},draw),'base64');
    const L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'],R=L.map(c=>[...c].map(b=>1-b).join('')),G=R.map(c=>[...c].reverse().join('')),product='3017620422003',shape='LLGGGL',bars='101'+[...product.slice(1,7)].map((d,i)=>(shape[i]==='L'?L:G)[d]).join('')+'01010'+[...product.slice(7)].map(d=>R[d]).join('')+'101';
    const give=async draw=>main.locator('[data-help="stock.scan"] input').setInputFiles({name:'photo.jpg',mimeType:'image/jpeg',buffer:await jpeg(draw)});
    await main.getByText('Scanner',{exact:true}).waitFor();await give({bars});await dialog.getByRole('heading',{name:'Joint fibre 15x21'}).waitFor();check(true,about+'le code-barres ouvre la fiche de l’article');await boss.capture('article');await page.keyboard.press('Escape');
    await page.waitForTimeout(300);await give({svg:renderSVG('RB-1521',{border:2})});await dialog.getByRole('heading',{name:'Robinet d’arrêt'}).waitFor();check(true,about+'l’étiquette imprimée par Arwetowa se lit aussi');await page.keyboard.press('Escape');
    await page.waitForTimeout(300);await give({bars:'0'.repeat(95)});await main.getByText('Aucun code lisible sur cette photo.').waitFor();check(true,about+'une photo sans code le dit');
    // Dans une cave sans réseau, après une ouverture normale.
    await until(()=>page.evaluate(async()=>!!await caches.match('/')),'application rangée sur l’appareil');await context.setOffline(true);await give({bars});await dialog.getByRole('heading',{name:'Joint fibre 15x21'}).waitFor();check(true,about+'le code se lit aussi sans réseau');await context.setOffline(false);await page.keyboard.press('Escape');
    const wrong=await spill(page);check(!wrong.length,about+'la page tient sur un petit téléphone'+(wrong.length?' : '+wrong.join(' ; '):''));
  }));
});
