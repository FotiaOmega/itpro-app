import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bench,client,seller,shop,work} from './support/shop.mjs';
import {bucket,post} from './support/site.mjs';
import {jpeg,png} from './support/image.mjs';
import {cleanJpeg} from '../lib/jpeg.ts';
import {maxMini,maxPhoto,perJob} from '../app/photos.ts';
import {spotNow,spotText} from '../app/spot.ts';
import {eraseSpots} from '../lib/photo-service.ts';

// Les photos de chantier, sur le vrai code du serveur, avec un rangement en mémoire qui parle comme R2.
const noon='2026-12-28T12:00:00.000Z';
async function ready(site=Object.assign(bench(),bucket()),email='artisan@exemple.fr'){
  const me=await shop(seller,site,email),{row:job}=await me.write(work({state:'actif'})),{space}=await me.read();
  const ask=async(path,options)=>{const r=await me.user.call(path,options);return {status:r.status,...await r.json()}};
  // Comme l'application : la petite image, puis la grande, dans un seul envoi. Le reste est dans l'adresse.
  const add=({image=jpeg,mini=jpeg,cut=mini.length,headers,type='image/jpeg',...more}={})=>{
    const facts={id:crypto.randomUUID(),visit:job.id,when:'before',at:noon,mini:cut,...more},body=Buffer.concat([mini,image]);
    return ask('/api/photos?'+new URLSearchParams(Object.entries(facts).filter(([,value])=>value!==undefined)),{method:'POST',body,headers:{'Content-Type':type,'X-App-Request':'manager','X-App-Space':space,...headers}});
  };
  return {me,site,job,space,add,drop:(remove,headers)=>ask('/api/photos',post({remove},{'X-App-Space':space,...headers})),
    see:(id,mini='')=>me.user.call('/api/photos?id='+id+(mini&&'&mini=1')),images:()=>[...site.photos.keys()].filter(key=>!key.endsWith('.mini')).length};
}
// Un JPEG comme ceux d'un téléphone : le lieu et l'appareil dans un bloc « Exif », un commentaire, et une vidéo collée après la fin.
const segment=(marker,text)=>{const body=Buffer.from(text,'latin1'),size=Buffer.alloc(2);size.writeUInt16BE(body.length+2);return Buffer.concat([Buffer.from([0xff,marker]),size,body])};
const located=Buffer.concat([jpeg.subarray(0,2),segment(0xe1,'Exif\0\0GPS 47.7508 N'),segment(0xe2,'MPF\0seconde image'),segment(0xed,'Photoshop IPTC'),segment(0xfe,'iPhone de Léa'),jpeg.subarray(2),Buffer.from('ftypmp42 GPS')]);
const bytes=async answer=>Buffer.from(await answer.arrayBuffer());

test('Une photo se range avec son travail, avant ou après, et se relit à l’identique',async()=>{
  const {add,see,me,job,site}=await ready(),id=crypto.randomUUID(),{status,photo,message}=await add({id,mini:located});
  assert.equal(status,200,message);
  const {photos,rows}=await me.read();
  assert.deepEqual(photos,[{id,visit:job.id,when:'before',at:noon,got:photo.got}]);assert.deepEqual(photo,photos[0]);
  assert.ok(!rows.some(r=>r.kind==='photo'),'une photo n’est pas une fiche');
  const answer=await see(id);
  assert.equal(answer.status,200);assert.equal(answer.headers.get('content-type'),'image/jpeg');assert.match(answer.headers.get('cache-control'),/no-store/);
  assert.equal(answer.headers.get('x-content-type-options'),'nosniff');
  assert.deepEqual(await bytes(answer),Buffer.from(cleanJpeg(jpeg)));
  assert.equal(site.photos.size,2,'la grande et la petite');
  // Sans la petite, la grande la remplace : une copie de secours ne garde que la grande.
  assert.deepEqual(await bytes(await see(id,'mini')),Buffer.from(cleanJpeg(located)));
  site.photos.delete([...site.photos.keys()].find(key=>key.endsWith('.mini')));
  assert.equal((await see(id,'mini')).status,200);
});

test('Le serveur note lui-même l’heure où il reçoit la photo : l’appareil ne peut pas la choisir',async()=>{
  const {add,me}=await ready(),{photo}=await add();assert.ok(Math.abs(Date.parse(photo.got)-Date.now())<60_000);assert.equal(photo.at,noon);
  assert.equal((await add({got:noon})).status,422,'une case de plus est refusée');
  // Le même envoi refait plus tard garde la première heure.
  const id=crypto.randomUUID(),one=await add({id}),two=await add({id});assert.equal(two.photo.got,one.photo.got);assert.ok((await me.read()).photos.every(p=>p.got));
});
test('Le lieu ne se garde que si l’entreprise l’a choisi, à cent mètres près, et un an au plus',async()=>{
  const {add,me,site}=await ready(),at=(spot,more)=>add({headers:{'X-Photo-Spot':spot},...more}),raw=id=>JSON.parse(site.sqlite.prepare("SELECT payload FROM records WHERE id='photo:'||?").get(id).payload);
  const before=await at('47.74941,7.33932');assert.equal(before.status,200);assert.ok(!('spot' in before.photo)&&!('spot' in raw(before.photo.id)),'le choix n’est pas fait : rien ne se garde');
  site.sqlite.exec("UPDATE companies SET payload=json_set(payload,'$.spots',json('true'))");
  const {photo}=await at('47.74941,7.33932');assert.equal(photo.spot,'47.749,7.339');assert.equal(raw(photo.id).spot,'47.749,7.339');assert.equal((await me.read()).photos.find(p=>p.id===photo.id).spot,'47.749,7.339');
  // Un lieu illisible, ou hors de la Terre, ne se garde pas. La photo, si.
  for(const odd of ['ici','91,7','47.7','47.7,181','47.7,7.3,9']){const r=await at(odd);assert.equal(r.status,200,odd);assert.ok(!('spot' in r.photo),odd)}
  assert.equal((await at('-21.115,55.536')).photo.spot,'-21.115,55.536');
  const night=days=>eraseSpots(site.db,Date.now()+days*864e5);
  await night(360);assert.equal(raw(photo.id).spot,'47.749,7.339');
  const version=(await me.read()).version;await night(366);assert.ok(!('spot' in raw(photo.id)));assert.equal(raw(photo.id).got,photo.got,'le reste de la fiche ne change pas');assert.notEqual((await me.read()).version,version,'les appareils relisent la photo sans son lieu');
});
test('Le lieu se demande au téléphone sans retenir la photo, et s’arrondit sur place',async()=>{
  const ask=answer=>spotNow({getCurrentPosition:answer});
  assert.equal(await ask(done=>done({coords:{latitude:47.749412,longitude:7.339321}})),'47.749,7.339');assert.equal(await ask((_,fail)=>fail({code:1})),'');assert.equal(await spotNow(undefined),'');
  assert.equal(spotText('47.749,7.339'),'47,749\u00a0N, 7,339\u00a0E');assert.equal(spotText('-21.115,-55.536'),'21,115\u00a0S, 55,536\u00a0O');
});

test('Sans rangement, aucune réponse ne parle de photos, et le reste marche',async()=>{
  const {add,see,drop,me}=await ready(bench());
  assert.ok(!('photos' in await me.read()));
  const {status,message}=await add();assert.equal(status,503);assert.match(message,/pas encore/);
  assert.equal((await see(crypto.randomUUID())).status,503);assert.equal((await drop(crypto.randomUUID())).status,503);
});

test('Le lieu, l’appareil et tout ce qui est caché dans le fichier sont enlevés par le serveur',async()=>{
  const {add,see}=await ready(),{photo}=await add({image:located,mini:located});
  for(const mini of ['','mini']){
    const kept=(await bytes(await see(photo.id,mini))).toString('latin1');
    for(const secret of ['GPS','Exif','MPF','iPhone','IPTC','ftyp'])assert.ok(!kept.includes(secret),secret);
  }
  assert.deepEqual(Buffer.from(cleanJpeg(located)),Buffer.from(cleanJpeg(jpeg)),'l’image elle-même ne change pas');
  // Le profil de couleurs reste : sans lui, les teintes changeraient.
  const toned=Buffer.concat([jpeg.subarray(0,2),segment(0xe2,'ICC_PROFILE\0\x01\x01teintes'),jpeg.subarray(2)]);
  assert.deepEqual(Buffer.from(cleanJpeg(toned)),toned);
});

test('Un JPEG coupé, vide ou sans dessin est refusé, quel que soit l’endroit de la coupure',()=>{
  for(let end=0;end<jpeg.length-1;end++)assert.equal(cleanJpeg(jpeg.subarray(0,end)),null,'coupé à '+end);
  // Un JPEG progressif a plusieurs dessins, avec des blocs entre eux : ils restent tous, sauf ceux qui parlent.
  const scan=jpeg.subarray(jpeg.indexOf(Buffer.from([0xff,0xda])),-2),two=Buffer.concat([jpeg.subarray(0,-2),segment(0xfe,'caché'),scan,jpeg.subarray(-2)]);
  assert.equal(Buffer.from(cleanJpeg(two)).toString('hex'),Buffer.concat([jpeg.subarray(0,-2),scan,jpeg.subarray(-2)]).toString('hex'));
  // La taille de l'image : absente, ou nulle.
  const frame=jpeg.indexOf(Buffer.from([0xff,0xc0])),next=frame+2+jpeg.readUInt16BE(frame+2),flat=Buffer.from(jpeg);flat.writeUInt32BE(0,frame+5);
  assert.ok(frame>0);assert.equal(cleanJpeg(Buffer.concat([jpeg.subarray(0,frame),jpeg.subarray(next)])),null);assert.equal(cleanJpeg(flat),null);
});

test('Seule une vraie photo JPEG entre, et pas trop lourde',async()=>{
  const {add,site}=await ready();
  for(const image of [Buffer.alloc(0),png(),Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),jpeg.subarray(0,60)]){
    assert.equal((await add({image})).status,422,image.subarray(0,12).toString('latin1'));
    assert.equal((await add({mini:image})).status,422);
  }
  // Un vrai dessin, trop lourd : la fin du fichier repousse la taille au-delà de la limite.
  const heavy=size=>Buffer.concat([jpeg.subarray(0,-2),Buffer.alloc(size),jpeg.subarray(-2)]);
  assert.equal((await add({image:heavy(maxPhoto)})).status,422);assert.equal((await add({mini:heavy(maxMini)})).status,422);
  assert.equal((await add({image:heavy(maxPhoto+maxMini)})).status,413);
  for(const more of [{when:'pendant'},{visit:'x'},{id:'photo:1'},{id:undefined},{at:'hier'},{cut:0},{cut:-3},{cut:1e9},{cut:'dix'},{owner:'autre'}])assert.equal((await add(more)).status,422,JSON.stringify(more));
  assert.equal((await add({type:'text/plain'})).status,415);
  assert.equal(site.photos.size,0);assert.equal(site.sqlite.prepare("SELECT COUNT(*) AS n FROM records WHERE kind='photo'").get().n,0);
});

test('Une entreprise ne voit, n’ajoute et n’efface rien chez une autre',async()=>{
  const one=await ready(),{photo}=await one.add(),two=await ready(one.site,'voisin@exemple.fr');
  assert.equal((await two.see(photo.id)).status,404);
  assert.equal((await two.add({visit:one.job.id})).status,409);
  // Le même identifiant chez le voisin est une autre photo : la première ne bouge pas.
  assert.equal((await two.add({id:photo.id,image:located})).status,200);await two.drop(photo.id);
  assert.equal((await one.see(photo.id)).status,200);assert.deepEqual((await two.me.read()).photos,[]);assert.equal((await one.me.read()).photos.length,1);
  const nobody=one.site.browser();
  assert.equal((await nobody('/api/photos?id='+photo.id)).status,401);assert.equal((await nobody('/api/photos',post({remove:photo.id}))).status,401);
  for(const headers of [{'Sec-Fetch-Site':'cross-site'},{'X-App-Request':''}]){assert.equal((await one.drop(photo.id,headers)).status,403);assert.equal((await one.add({headers})).status,403)}
  assert.equal((await one.me.user.call('/api/photos?id='+photo.id,{headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);
  for(const headers of [{'X-App-Space':'0'.repeat(64)}]){assert.equal((await one.drop(photo.id,headers)).status,412);assert.equal((await one.add({headers})).status,412)}
  for(const id of ['','../'+photo.id,'%2e%2e','photo:1',photo.id+'.mini'])assert.equal((await one.see(id)).status,404);
});

test('Un envoi refait après une réponse perdue ne crée pas de double, et n’écrase rien',async()=>{
  const {add,see,me,site}=await ready(),id=crypto.randomUUID(),first=await add({id}),writes=site.store.puts;
  const again=await add({id});assert.equal(again.status,200);assert.deepEqual(again.photo,first.photo);
  assert.equal((await me.read()).photos.length,1);assert.equal(site.store.puts,writes,'l’image n’est pas envoyée au rangement une seconde fois');
  // Deux onglets au même instant.
  const both=crypto.randomUUID();assert.deepEqual((await Promise.all([add({id:both}),add({id:both})])).map(a=>a.status),[200,200]);
  assert.equal((await me.read()).photos.length,2);
  // Le même identifiant pour autre chose : refusé, l'image d'avant reste.
  const other=Buffer.concat([jpeg.subarray(0,-2),Buffer.from([1,2,3]),jpeg.subarray(-2)]);
  assert.equal((await add({id,image:other})).status,409);assert.equal((await add({id,when:'after'})).status,409);
  assert.deepEqual(await bytes(await see(id)),Buffer.from(cleanJpeg(jpeg)));
});

test('Une photo effacée disparaît de la fiche et du rangement',async()=>{
  const {add,drop,see,me,site}=await ready(),{photo}=await add();
  assert.equal((await drop(photo.id)).status,200);
  assert.equal((await see(photo.id)).status,404);assert.deepEqual((await me.read()).photos,[]);assert.equal(site.photos.size,0);
  assert.equal((await drop(photo.id)).status,200,'un second appui ne change rien');
  assert.equal((await drop('x')).status,422);
});

test('Un travail garde '+perJob+' photos au plus, même envoyées en même temps',async()=>{
  const {add,me,site,images}=await ready(),all=await Promise.all(Array.from({length:perJob+3},()=>add()));
  assert.equal(all.filter(a=>a.status===200).length,perJob);assert.match(all.find(a=>a.status!==200).message,/12 photos/);
  assert.equal((await me.read()).photos.length,perJob);
  // Ce qu'un refus a laissé derrière lui part avec la nuit.
  await site.nightPhotos(Date.now()+7_200_000);assert.equal(images(),perJob);
  assert.match((await add()).message,/12 photos/);assert.equal(images(),perJob,'une fiche pleine se voit avant d’envoyer l’image');
});

test('L’heure est celle de l’appareil, jamais dans le futur',async()=>{
  const {add}=await ready(),before=Date.now(),{photo}=await add({at:'2031-01-01T00:00:00.000Z'});
  assert.ok(Date.parse(photo.at)>=before&&Date.parse(photo.at)<=Date.now());
});

test('Le travail effacé emporte ses photos, et la nuit vide le rangement',async()=>{
  const {add,me,job,site}=await ready(),{row:other}=await me.write(work({state:'actif',label:'Autre'}));
  await add();const {photo:kept}=await add({visit:other.id});
  assert.equal((await me.write(job,true)).status,200);assert.deepEqual((await me.read()).photos,[kept]);
  await site.nightPhotos(Date.now()+7_200_000);assert.equal(site.photos.size,2);
});

test('Un travail qui ne s’efface pas garde ses photos',async()=>{
  const {add,me,job}=await ready();await add();
  assert.equal((await me.write({...job,rev:9},true)).status,409);assert.equal((await me.read()).photos.length,1);
});

test('La nuit n’efface ni une photo rangée, ni une photo en train d’arriver',async()=>{
  const {add,site}=await ready(),stray=()=>site.store.put(crypto.randomUUID()+'/'+crypto.randomUUID(),new Uint8Array([1]));await add();
  await stray();await site.nightPhotos();assert.equal(site.photos.size,3,'une image d’il y a un instant attend sa fiche');
  await site.nightPhotos(Date.now()+7_200_000);assert.equal(site.photos.size,2);
  // Un rangement de plus d'une page se vide aussi.
  for(let i=0;i<2300;i++)await stray();
  await site.nightPhotos(Date.now()+7_200_000);assert.equal(site.photos.size,2);
});

test('Un compte fermé se lit encore, et son effacement emporte les images avant de le dire',async()=>{
  const {add,drop,see,me,space,site}=await ready(),{photo}=await add();await (await ready(site,'voisin@exemple.fr')).add();
  assert.equal((await me.user.closing(true,space)).status,200);
  assert.equal((await add()).status,412);assert.equal((await drop(photo.id)).status,412);assert.equal((await see(photo.id)).status,200);
  const then=Date.now()+40*86_400_000,{list}=site.store;site.letters.length=0;
  // Un rangement en panne : rien ne s'efface et rien ne s'annonce. La nuit suivante recommence.
  site.store.list=async()=>{throw Error('panne')};
  await assert.rejects(site.night(then));assert.equal(site.count('companies'),2);assert.deepEqual(site.letters,[]);
  site.store.list=list;await site.night(then);
  assert.equal(site.count('companies'),1);assert.equal(site.letters.length,1);
  assert.equal(site.photos.size,2,'celles du voisin restent');assert.equal(site.sqlite.prepare("SELECT COUNT(*) AS n FROM records WHERE kind='photo'").get().n,1);
});

test('Un rangement en panne ne laisse pas une fiche sans image',async()=>{
  const {add,me,site}=await ready(),{put}=site.store;
  site.store.put=async()=>{throw Error('panne')};
  assert.equal((await add()).status,503);assert.deepEqual((await me.read()).photos,[]);
  site.store.put=put;assert.equal((await add()).status,200);
  const {status,message}=await add({visit:client.id});
  assert.equal(status,409,'un client n’a pas de photos');assert.match(message,/n’existe plus/);assert.equal(site.photos.size,2,'l’image n’est pas rangée pour rien');
});

test('Les photos comptent dans la limite d’une journée, et une rafale s’arrête',async()=>{
  const {add,site}=await ready();
  site.sqlite.prepare("UPDATE limits SET count=50000 WHERE id LIKE 'ecritures:%'").run();
  const {status,message}=await add();assert.equal(status,429);assert.match(message,/en une journée/);
  site.sqlite.exec('DELETE FROM limits');assert.equal((await add()).status,200);
  site.pace={limit:async()=>({success:false})};const rushed=await add();assert.equal(rushed.status,429);assert.doesNotMatch(rushed.message,/en une journée/);
});

test('Le repère de version suit une photo : l’appareil qui l’envoie n’a rien à relire, les autres si',async()=>{
  const {add,drop,me}=await ready(),{version}=await me.read(),added=await add();
  assert.equal(added.was,version);assert.notEqual(added.version,version);
  assert.equal((await me.read()).version,added.version);
  const gone=await drop(added.photo.id);assert.equal(gone.was,added.version);assert.equal((await me.read()).version,gone.version);
});

test('Le terrain voit et ajoute les photos de ses travaux, pas celles des autres, et un rôle inconnu aucune',async()=>{
  const {add,see,drop,me,site}=await ready(),{photo}=await add(),role=name=>site.sqlite.prepare('UPDATE members SET role=?').run(name);
  role('terrain');assert.deepEqual((await me.read()).photos,[]);assert.equal((await see(photo.id)).status,404);assert.equal((await add()).status,409);await drop(photo.id);assert.equal(site.count('records WHERE kind=\'photo\''),1,'elle reste');
  const {id}=site.sqlite.prepare('SELECT account AS id FROM members').get();site.sqlite.prepare("UPDATE records SET payload=json_set(payload,'$.who',json(?)) WHERE kind='visit'").run(JSON.stringify([id]));
  assert.equal((await me.read()).photos.length,1);assert.equal((await see(photo.id)).status,200);assert.equal((await add()).status,200);
  role('inconnu');assert.deepEqual((await me.read()).photos,[]);assert.equal((await see(photo.id)).status,404);assert.equal((await add()).status,422);
});
