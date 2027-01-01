import {test} from 'node:test';
import assert from 'node:assert/strict';
import {film} from './support/film.mjs';
import {aim,lengthOf,readFilm,splitFilm,writeFilm} from '../app/film.ts';
import {cleanVideo} from '../app/mp4.ts';

const latin=bytes=>Buffer.from(bytes).toString('latin1'),joined=parts=>new Uint8Array(Buffer.concat(parts.map(p=>Buffer.from(p))));
const opened=(bytes=film())=>{const moov=splitFilm(bytes).find(b=>b.type==='moov');return readFilm(bytes.subarray(moov.from,moov.to),bytes.length)};
const cut=(bytes,samples)=>samples.map(s=>bytes.slice(s.at,s.at+s.size));
// Les images d'origine, rangées dans un fichier neuf comme le fait l'application avec celles qu'elle vient de réduire.
const again=(bytes=film(),seen=opened(bytes))=>joined(writeFilm(seen,{frames:cut(bytes,seen.video.samples).map((data,i)=>({data,pts:seen.video.samples[i].pts,key:seen.video.samples[i].key})),sound:seen.sound?cut(bytes,seen.sound.samples):[],width:32,height:24,setup:seen.video.description}));

test('Une vidéo de téléphone se lit : où est chaque image, quand elle passe, et le son à côté',()=>{
  const {video,sound}=opened(),{samples}=video;
  assert.deepEqual([video.width,video.height,video.scale,samples.length],[64,48,10240,15]);assert.match(video.codec,/^avc1\.[0-9a-f]{6}$/);
  // Relevé avec ffprobe, un autre programme : l'ordre du fichier n'est pas celui de l'écran.
  assert.deepEqual(samples.slice(0,5).map(s=>s.pts-1024*2),[0,3072,1024,2048,5120]);assert.deepEqual(samples.map(s=>s.key).map(Number).join(''),'100000100000100');
  assert.deepEqual([samples[0].at,samples[0].size],[1996,1112]);assert.equal(lengthOf(video),1.5);
  assert.deepEqual([sound.scale,sound.samples.length],[16000,25]);
});
test('La vidéo refaite garde ses images, son sens et son son, et rien de ce qui parle de l’artisan',()=>{
  const bytes=film(),from=opened(bytes),made=again(bytes),to=opened(made);
  assert.deepEqual(cut(made,to.video.samples),cut(bytes,from.video.samples));assert.deepEqual(cut(made,to.sound.samples),cut(bytes,from.sound.samples));
  for(const part of ['pts','span','key'])for(const track of ['video','sound'])assert.deepEqual(to[track].samples.map(s=>s[part]),from[track].samples.map(s=>s[part]),track+' '+part);
  assert.deepEqual([to.video.width,to.video.height,to.video.codec,to.sound.scale],[32,24,from.video.codec,16000]);assert.deepEqual(to.video.turn,from.video.turn);assert.ok(from.video.turn.some(n=>n));assert.deepEqual(to.video.edits,from.video.edits);
  assert.match(latin(bytes),/secret/);assert.doesNotMatch(latin(made),/secret|\+48\.08|udta|Lavf/);
  // La taille annoncée au lecteur est la nouvelle. Le son avance avec les images, au lieu d'attendre à la fin du fichier.
  const shown=Buffer.from(to.video.head.slice(-8));assert.deepEqual([shown.readUInt32BE(0)/65536,shown.readUInt32BE(4)/65536],[32,24]);assert.ok(to.sound.samples[0].at<to.video.samples.at(-1).at);
  // L'heure où la vidéo a été filmée part avec le reste.
  const dated=Buffer.from(bytes);for(const type of ['mvhd','tkhd','mdhd'])for(let at=dated.indexOf(type);at>0;at=dated.indexOf(type,at+4))dated.write('QUANDICI',at+8,'latin1');
  assert.equal(latin(dated).split('QUANDICI').length,6);assert.doesNotMatch(latin(again(new Uint8Array(dated))),/QUANDICI/);
  // Le sommaire vient avant les images : la vidéo démarre sans attendre la fin du fichier. Et le serveur la reconnaît.
  assert.deepEqual(splitFilm(made).map(b=>b.type),['ftyp','moov','mdat']);assert.ok(cleanVideo(made.slice()));
});
test('Un fichier abîmé, coupé ou d’une autre sorte ne casse rien : il n’est pas touché',()=>{
  const bytes=film(),moov=splitFilm(bytes).find(b=>b.type==='moov'),inside=bytes.subarray(moov.from,moov.to);
  assert.equal(readFilm(inside,2000),null,'des images au-delà de la fin du fichier');assert.equal(readFilm(new Uint8Array(0),9),null);
  for(let at=0;at<inside.length;at+=7)assert.doesNotThrow(()=>readFilm(inside.slice(0,at),bytes.length));
  // Un son que l'on ne sait pas ranger : la vidéo ne devient pas muette, elle reste comme elle est. Une vidéo rangée en morceaux, comme un direct, aussi.
  const renamed=(from,to)=>{const b=Buffer.from(inside);b.write(to,b.indexOf(from),'latin1');return readFilm(new Uint8Array(b),bytes.length)};assert.equal(renamed('mp4a','apac'),null);assert.equal(renamed('avc1','zzzz'),null);assert.equal(renamed('udta','mvex'),null);assert.ok(renamed('udta','free'));
  // Chaque octet abîmé à son tour : jamais d'erreur, jamais une boucle sans fin.
  for(let at=0;at<inside.length;at+=3){const bad=inside.slice();bad[at]=255;const seen=readFilm(bad,bytes.length);if(seen)assert.ok(seen.video.samples.every(s=>s.at+s.size<=bytes.length))}
  assert.deepEqual(splitFilm(bytes.slice(0,40)),[]);
});
const shot=(width,height,seconds,rate=30)=>({video:{width,height,scale:600,samples:Array.from({length:seconds*rate},(_,i)=>({at:0,size:1,pts:i*600/rate,span:600/rate,key:!i}))},sound:{scale:600,samples:[{at:0,size:seconds*16000,pts:0,span:seconds*600,key:true}]}});
test('La taille et le débit visés : 720 lignes au plus, sans jamais agrandir, et toujours sous la limite',()=>{
  const most=40_000_000,goal=(w,h,s,size,rate)=>aim(shot(w,h,s,rate),size,most),dims=g=>g&&[g.width,g.height];
  assert.deepEqual(dims(goal(1920,1080,60,130_000_000)),[1280,720]);assert.deepEqual(dims(goal(3840,2160,20,140_000_000,60)),[1280,720]);assert.deepEqual(dims(goal(1080,1920,60,130_000_000)),[720,1280]);
  assert.deepEqual(dims(goal(1440,1080,60,130_000_000)),[960,720]);assert.deepEqual(dims(goal(854,480,60,90_000_000)),[854,480],'rien ne s’agrandit');
  // Ce qui est déjà léger part tel quel : le refaire l'abîmerait pour rien.
  assert.equal(goal(1920,1080,10,9_000_000),null);assert.equal(goal(1280,720,60,19_000_000),null);
  // Une vidéo longue baisse de qualité pour tenir, puis n'est plus lisible : elle est refusée avant d'attendre.
  const short=goal(1920,1080,60,130_000_000),long=goal(1920,1080,200,400_000_000);assert.ok(long.bitrate<short.bitrate);
  for(const s of [20,60,120,200,280]){const {bitrate}=goal(1920,1080,s,900_000_000);assert.ok(bitrate*s/8+s*16000<most*.96,s+' s')}
  assert.equal(goal(1920,1080,900,900_000_000),null);assert.equal(goal(1920,1080,0,900_000_000),null);
});
