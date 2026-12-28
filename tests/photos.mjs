import {test} from 'node:test';
import assert from 'node:assert/strict';
import {client,seller,shop,work} from './support/shop.mjs';
import {bench} from './support/shop.mjs';
import {jpeg,picture,png} from './support/image.mjs';
import {post} from './support/site.mjs';
import {cleanJpeg} from '../lib/jpeg.ts';
import {maxPhoto,perJob} from '../app/photos.ts';

// Les photos de chantier, sur le vrai code du serveur et un rangement en mémoire qui parle comme R2.
async function ready(site=bench(),email='artisan@exemple.fr'){
  const me=await shop(seller,site,email),{row:job}=await me.write(work({state:'actif'})),{space}=await me.read();
  const ask=async(body,headers={})=>{const r=await me.user.call('/api/photos',post(body,{'X-App-Space':space,...headers}));return {status:r.status,...await r.json()}};
  return {me,site,job,space,ask,add:(more={})=>ask({visit:job.id,when:'before',image:picture(jpeg,'jpeg'),...more}),see:id=>me.user.call('/api/photos?id='+id)};
}
// Un JPEG comme ceux d'un téléphone : le lieu et l'appareil dans un bloc « Exif », un commentaire, et une vidéo collée après la fin.
const segment=(marker,text)=>{const body=Buffer.from(text,'latin1'),size=Buffer.alloc(2);size.writeUInt16BE(body.length+2);return Buffer.concat([Buffer.from([0xff,marker]),size,body])};
const located=Buffer.concat([jpeg.subarray(0,2),segment(0xe1,'Exif\0\0GPS 47.7508 N'),segment(0xed,'Photoshop IPTC'),segment(0xfe,'iPhone de Léa'),jpeg.subarray(2),Buffer.from('ftypmp42 GPS')]);

test('Une photo se range avec son travail, avant ou après, et se relit à l’identique',async()=>{
  const {add,see,me,job,site}=await ready(),{status,photo,message}=await add();
  assert.equal(status,200,message);
  const {photos,rows}=await me.read();
  assert.equal(photos.length,1);assert.deepEqual([photos[0].id,photos[0].visit,photos[0].when],[photo.id,job.id,'before']);
  assert.ok(!rows.some(r=>r.kind==='photo'),'une photo n’est pas une fiche');
  const answer=await see(photo.id);
  assert.equal(answer.status,200);assert.equal(answer.headers.get('content-type'),'image/jpeg');assert.match(answer.headers.get('cache-control'),/no-store/);
  assert.equal(answer.headers.get('x-content-type-options'),'nosniff');
  assert.deepEqual(Buffer.from(await answer.arrayBuffer()),Buffer.from(cleanJpeg(jpeg)));
  assert.equal(site.photos.size,1);
});

test('Le lieu, l’appareil et tout ce qui est caché dans le fichier sont enlevés par le serveur',async()=>{
  const {add,see}=await ready(),{photo}=await add({image:picture(located,'jpeg')}),kept=Buffer.from(await (await see(photo.id)).arrayBuffer()).toString('latin1');
  for(const secret of ['GPS','Exif','iPhone','IPTC','ftyp'])assert.ok(!kept.includes(secret),secret);
  assert.deepEqual(Buffer.from(cleanJpeg(located)),Buffer.from(cleanJpeg(jpeg)),'l’image elle-même ne change pas');
});

test('Un bloc caché après le début du dessin est enlevé aussi',()=>{
  const end=jpeg.subarray(0,-2),late=Buffer.concat([end,segment(0xe1,'Exif\0\0GPS 47.7508 N'),segment(0xfe,'iPhone de Léa'),jpeg.subarray(-2)]);
  assert.deepEqual(Buffer.from(cleanJpeg(late)),Buffer.from(cleanJpeg(jpeg)));
});

test('Seule une vraie photo JPEG entre, et pas trop lourde',async()=>{
  const {add,site}=await ready();
  for(const image of ['',null,picture(png()),'data:image/svg+xml;base64,PHN2Zz4=','data:image/jpeg;base64,'+Buffer.from('<script>').toString('base64'),'data:image/jpeg;base64,'+jpeg.subarray(0,60).toString('base64'),'data:image/jpeg;base64,***'])
    assert.equal((await add({image})).status,422,String(image).slice(0,30));
  const heavy=Buffer.concat([jpeg.subarray(0,-2),Buffer.alloc(maxPhoto),jpeg.subarray(-2)]);
  assert.ok([413,422].includes((await add({image:picture(heavy,'jpeg')})).status));
  for(const more of [{when:'pendant'},{visit:'x'},{owner:'autre'}])assert.equal((await add(more)).status,422);
  assert.equal(site.photos.size,0);assert.equal(site.sqlite.prepare("SELECT COUNT(*) AS n FROM records WHERE kind='photo'").get().n,0);
});

test('Une entreprise ne voit, n’ajoute et n’efface rien chez une autre',async()=>{
  const one=await ready(),{photo}=await one.add(),two=await ready(one.site,'voisin@exemple.fr');
  assert.equal((await two.see(photo.id)).status,404);
  assert.equal((await two.add({visit:one.job.id})).status,409);
  await two.ask({remove:photo.id});
  assert.equal((await one.see(photo.id)).status,200);assert.deepEqual((await two.me.read()).photos,[]);
  const nobody=await one.site.browser()('/api/photos?id='+photo.id);assert.equal(nobody.status,401);
  assert.equal((await one.site.browser()('/api/photos',post({remove:photo.id}))).status,401);
  assert.equal((await one.ask({remove:photo.id},{'Sec-Fetch-Site':'cross-site'})).status,403);
  assert.equal((await one.ask({remove:photo.id},{'X-App-Space':'0'.repeat(64)})).status,412);
  for(const id of ['','../'+photo.id,'%2e%2e','photo:1'])assert.equal((await one.see(id)).status,404);
});

test('Une photo effacée disparaît de la fiche et du rangement',async()=>{
  const {add,ask,see,me,site}=await ready(),{photo}=await add();
  assert.equal((await ask({remove:photo.id})).status,200);
  assert.equal((await see(photo.id)).status,404);assert.deepEqual((await me.read()).photos,[]);assert.equal(site.photos.size,0);
});

test('Une image restée dans le rangement sans sa fiche ne se lit plus',async()=>{
  const {add,ask,see,site}=await ready(),{photo}=await add(),[[key,image]]=[...site.photos];
  await ask({remove:photo.id});site.photos.set(key,image);
  assert.equal((await see(photo.id)).status,404);
});

test('Un travail garde '+perJob+' photos au plus, même envoyées en même temps',async()=>{
  const {add,me,site}=await ready(),all=await Promise.all(Array.from({length:perJob+3},()=>add()));
  assert.equal(all.filter(a=>a.status===200).length,perJob);assert.match(all.find(a=>a.status!==200).message,/12 photos/);
  assert.equal((await me.read()).photos.length,perJob);assert.equal(site.photos.size,perJob,'un refus ne laisse aucune image');
});

test('Le travail effacé emporte ses photos, et la nuit vide le rangement',async()=>{
  const {add,me,job,site}=await ready();await add();
  assert.equal((await me.write(job,true)).status,200);assert.deepEqual((await me.read()).photos,[]);
  assert.equal(site.photos.size,1);await site.nightPhotos(Date.now()+7_200_000);assert.equal(site.photos.size,0);
});

test('La nuit n’efface ni une photo rangée, ni une photo en train d’arriver',async()=>{
  const {add,site}=await ready();await add();
  await site.store.put(crypto.randomUUID()+'/'+crypto.randomUUID(),new Uint8Array([1]));
  await site.nightPhotos();assert.equal(site.photos.size,2,'une image d’il y a un instant attend sa fiche');
  await site.nightPhotos(Date.now()+7_200_000);assert.equal(site.photos.size,1);
  // Un rangement de plus d'une page se vide aussi.
  for(let i=0;i<2300;i++)await site.store.put(crypto.randomUUID()+'/'+crypto.randomUUID(),new Uint8Array([1]));
  await site.nightPhotos(Date.now()+7_200_000);assert.equal(site.photos.size,1);
});

test('Un compte effacé ne laisse aucune photo, un compte fermé se lit encore',async()=>{
  const {add,see,me,space,site}=await ready(),{photo}=await add();
  assert.equal((await me.user.closing(true,space)).status,200);
  assert.equal((await add()).status,412);assert.equal((await see(photo.id)).status,200);
  const then=Date.now()+40*86_400_000;await site.night(then);await site.nightPhotos(then);
  assert.equal(site.photos.size,0);assert.equal(site.count('records'),0);
});

test('Un rangement en panne ne laisse pas une fiche sans image',async()=>{
  const {add,me,site}=await ready(),{put}=site.store;
  site.store.put=async()=>{throw Error('panne')};
  assert.equal((await add()).status,503);assert.deepEqual((await me.read()).photos,[]);
  site.store.put=put;const {photo}=await add();assert.ok(photo);
  // Une base qui refuse n'y laisse pas l'image non plus.
  assert.equal((await add({visit:client.id})).status,409);assert.equal(site.photos.size,1);
});

test('Sans rangement, l’application le dit et le reste marche',async()=>{
  const {add,me,site}=await ready();site.store=null;
  const {status,message}=await add();assert.equal(status,503);assert.match(message,/pas encore disponibles/);assert.equal((await me.read()).rows.length>0,true);
});
