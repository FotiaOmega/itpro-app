// Une vidéo de chantier trop lourde s'allège sur l'appareil, sans perdre ni son sens, ni son son, puis part. Celle que le navigateur ne sait pas lire part telle quelle, ou se refuse.
// La vidéo d'essai est un dessin de ce programme : deux couleurs et un carré qui avance, filmés « debout ».
import {film} from '../support/film.mjs';
import {lengthOf,readFilm,splitFilm,writeFilm} from '../../app/film.ts';
import {customer,journey,put,startCompany,turnOn,until} from './outils.mjs';

const opened=bytes=>{const moov=splitFilm(bytes).find(b=>b.type==='moov');return moov&&readFilm(bytes.subarray(moov.from,moov.to),bytes.length)};
const box=(type,size,text='')=>{const b=Buffer.alloc(size);b.writeUInt32BE(size);b.write(type,4,'latin1');b.write(text,8,'latin1');return b},place='+48.0800+007.3600/';
await journey({photos:true,accounts:['patron@exemple.fr']},async site=>{
  const {check,sqlite}=site,boss=await site.visitor('patron@exemple.fr',{size:'telephone',name:'artisan'}),{page}=boss,main=page.getByRole('main'),dialog=page.locator('dialog[open]:not(.help-panel)');
  const docs=()=>sqlite.prepare("SELECT payload FROM records WHERE kind='doc'").all().map(row=>JSON.parse(row.payload)),named=label=>docs().find(d=>d.label===label);
  const stored=async({id})=>Buffer.from(await page.evaluate(async id=>{const all=new Uint8Array(await (await fetch('/api/files?id='+id)).arrayBuffer());let text='';for(let i=0;i<all.length;i+=32768)text+=String.fromCharCode(...all.subarray(i,i+32768));return btoa(text)},id),'base64');
  await startCompany(site,page,{trade:'Plombier'});await turnOn(page,'papers');const who=customer({email:''});await put(page,who);await page.reload();await main.waitFor();
  const add=async(name,buffer)=>{await boss.open('Clients');await main.getByRole('button',{name:/Camille Durand/}).first().click();await dialog.locator('[data-help="doc.new"]').click();await dialog.locator('input[type=file]').setInputFiles({name,mimeType:'video/mp4',buffer});await dialog.getByRole('button',{name:'Enregistrer',exact:true}).click()};
  const shut=async()=>{while(await dialog.count()){await page.keyboard.press('Escape');await page.waitForTimeout(250)}};

  // 1 080 lignes, soixante images par seconde, avec le son, le lieu et treize mégaoctets de trop.
  const shots=await page.evaluate(async()=>{
    const list=[],pen=new OffscreenCanvas(1920,1080),ink=pen.getContext('2d'),text=bytes=>{let s='';for(const b of bytes)s+=String.fromCharCode(b);return btoa(s)};let setup='';
    const encoder=new VideoEncoder({error:e=>{throw e},output:(chunk,about)=>{const data=new Uint8Array(chunk.byteLength),given=about?.decoderConfig?.description;chunk.copyTo(data);if(given)setup||=text(new Uint8Array(given));list.push({data:text(data),key:chunk.type==='key',at:chunk.timestamp})}});
    const config={codec:'avc1.64002a',width:1920,height:1080,bitrate:12_000_000,framerate:60,avc:{format:'avc'}};if(!(await VideoEncoder.isConfigSupported(config)).supported)return null;
    encoder.configure(config);
    for(let i=0;i<90;i++){ink.fillStyle='#c00000';ink.fillRect(0,0,960,1080);ink.fillStyle='#0000c0';ink.fillRect(960,0,960,1080);ink.fillStyle='#fff';ink.fillRect(i*20,500,60,60);const frame=new VideoFrame(pen,{timestamp:Math.round(i*1e6/60)});encoder.encode(frame,{keyFrame:!(i%30)});frame.close()}
    await encoder.flush();encoder.close();return {list,setup};
  });
  if(!shots)throw Error('Ce navigateur ne sait pas écrire de H.264 : essaie avec Chrome.');
  const small=film(),base=opened(small),cut=s=>small.slice(s.at,s.at+s.size),frames=shots.list.map(f=>({data:Buffer.from(f.data,'base64'),key:f.key,pts:2048+Math.round(f.at/1e6*10240)}));
  const heavy=Buffer.concat([...writeFilm(base,{frames,sound:base.sound.samples.map(cut),width:1920,height:1080,setup:Buffer.from(shots.setup,'base64')}),box('udta',64,place),box('free',13_000_000)]);
  await add('Avant travaux.mp4',heavy);const told=dialog.getByText(/Ta vidéo s’allège sur cet appareil/);await told.waitFor();
  // Rien ne couvre cette ligne, ni le bas de l'écran, ni le bouton « Aide » : ses quatre coins se touchent.
  check(await told.evaluate(el=>{const {left,right,top,bottom}=el.getBoundingClientRect();return [[left+12,top+6],[right-12,top+6],[left+12,bottom-6],[right-12,bottom-6]].every(([x,y])=>document.elementFromPoint(x,y)===el)}),'l’artisan voit où en est sa vidéo sans chercher');await boss.capture('allegee');check(await dialog.getByRole('button',{name:'Enregistrer',exact:true}).isDisabled(),'pendant ce temps, le bouton attend');
  await until(()=>named('Avant travaux')?.hash,'la vidéo déposée',90_000);const light=await stored(named('Avant travaux')),seen=opened(new Uint8Array(light));
  check(light.length<2_000_000&&named('Avant travaux').size===light.length,'de '+Math.round(heavy.length/1e6)+' Mo à '+Math.round(light.length/1e3)+' Ko');
  check(seen.video.width===1280&&seen.video.height===720&&seen.video.samples.length>=43&&seen.video.samples.length<=47,'720 lignes et trente images par seconde : '+seen.video.samples.length+' images sur 90');
  check(Math.abs(lengthOf(seen.video)-1.5)<.06&&seen.sound.samples.length===25&&seen.sound.samples.every((s,i)=>light.subarray(s.at,s.at+s.size).equals(Buffer.from(cut(base.sound.samples[i])))),'la même durée, et le son d’origine');
  check(!light.toString('latin1').includes(place)&&!/secret|udta/.test(light.toString('latin1')),'le lieu et le titre ont disparu');
  // Elle se lit dans la fiche, dans le bon sens : tournée d'un quart de tour, la gauche rouge passe d'un côté, la droite bleue de l'autre.
  const view=dialog.locator('video');await view.waitFor();
  const look=await view.evaluate(async v=>{const wait=name=>new Promise((done,lost)=>{v.addEventListener(name,done,{once:true});setTimeout(()=>lost(Error(name)),15_000)});v.preload='auto';v.muted=true;if(v.readyState<1)await wait('loadedmetadata');const ready=wait('seeked');v.currentTime=.7;await ready;
    const pen=document.createElement('canvas');pen.width=v.videoWidth;pen.height=v.videoHeight;const ink=pen.getContext('2d');ink.drawImage(v,0,0);const dot=y=>[...ink.getImageData(40,Math.round(pen.height*y),1,1).data.slice(0,3)];return {wide:pen.width,high:pen.height,length:v.duration,ends:[dot(.1),dot(.9)]}});
  const red=([r,,b])=>r>140&&b<60,blue=([r,,b])=>b>140&&r<60;check(look.wide===720&&look.high===1280&&Math.abs(look.length-1.5)<.1,'elle se lit debout : '+look.wide+' × '+look.high+', '+look.length+' s');
  check(red(look.ends[1])&&blue(look.ends[0])||red(look.ends[0])&&blue(look.ends[1]),'ses couleurs sont les bonnes : '+JSON.stringify(look.ends));await boss.capture('deposee');await shut();

  // Une sorte d'images que le navigateur ne connaît pas : sous la limite, la vidéo part comme avant, sans son lieu. Au-dessus, l'écran dit quoi faire.
  const odd=Buffer.from(small);odd.write('zzzz',odd.lastIndexOf('avc1'),'latin1');const strange=Buffer.concat([odd,box('udta',64,place),box('free',13_000_000)]);
  await add('Format inconnu.mp4',strange);await until(()=>named('Format inconnu')?.hash,'la vidéo telle quelle',60_000);const same=await stored(named('Format inconnu'));check(same.length===strange.length&&!same.toString('latin1').includes(place),'un format inconnu part tel quel, sans son lieu');await shut();
  await add('Trop longue.mp4',Buffer.concat([odd,box('free',41_000_000)]));await until(()=>named('Trop longue'),'la fiche enregistrée');await dialog.getByText(/fichier/i).first().waitFor();check(!named('Trop longue').hash,'trop lourde et illisible : rien ne part');await boss.capture('refusee');
  await dialog.locator('input[type=file]').setInputFiles({name:'Trop longue.mp4',mimeType:'video/mp4',buffer:Buffer.concat([odd,box('free',41_000_000)])});await dialog.getByText('Ce fichier est trop lourd : 40 Mo au plus. Coupe la vidéo, ou filme moins longtemps.').waitFor();check(true,'et l’écran dit pourquoi');
});
