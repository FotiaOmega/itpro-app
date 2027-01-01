import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {distinct,group,spot,sums,zones} from '../app/spotting.ts';
import {blank,face,plate,shot} from './support/drawn.mjs';

// Repérer les visages et les plaques avant de publier une photo. Les modèles sont ceux d'OpenCV, mesurés sur de vraies photos (docs/decisions.md, D-122).
const models=JSON.parse(readFileSync('app/reperes.json','utf8')),look=(photo,light)=>zones(shot(photo,light),photo.width,photo.height,models);
// Vrai si la zone cache tout le rectangle, mesuré en points de la photo.
const hides=({x,y,r,h=r},photo,[a,b,w,t])=>x*photo.width-r*photo.width<=a&&x*photo.width+r*photo.width>=a+w&&y*photo.height-h*photo.width<=b&&y*photo.height+h*photo.width>=b+t;

test('Un visage et une plaque se trouvent, chacun à sa place, et la zone les cache en entier',async()=>{
  const photo=plate(face(blank(),80,90,90),360,330,180),found=(await look(photo));
  assert.ok(found.every(z=>z.found));assert.ok(found.some(z=>!z.h&&hides(z,photo,[95,95,60,80])),'le visage');assert.ok(found.some(z=>z.h&&hides(z,photo,[360,330,180,38])),'la plaque');
  assert.equal(found.filter(z=>!z.h).length,1,'les lettres d’une plaque ne comptent pas pour un visage');
});
test('Un mur, un ciel ou une photo toute noire ne montrent rien',async()=>{
  assert.deepEqual(await look(blank()),[]);assert.deepEqual(await zones(new Uint8Array(300*200),300,200,models),[]);assert.deepEqual(await zones(new Uint8Array(300*200).fill(255),300,200,models),[]);assert.deepEqual(await zones(new Uint8Array(12),4,3,models),[],'une image minuscule');
});
test('De près, de loin, à l’ombre et dans un coin, rien n’échappe',async()=>{
  for(const size of [40,70,130,260])for(const light of [1,.4]){const photo=face(blank(),12,10,size);assert.ok((await look(photo,light)).some(z=>!z.h&&hides(z,photo,[12+size*.25,10+size*.2,size*.5,size*.6])),'un visage de '+size+' points, lumière '+light)}
  // Ce qui se lit sur une plaque : ses lettres, entre les deux bandes bleues.
  for(const size of [120,150,300])for(const light of [1,.4]){const at=[640-size-8,480-size*55/260-8],photo=plate(blank(),...at,size);assert.ok((await look(photo,light)).some(z=>z.h&&hides(z,photo,[at[0]+size*.1,at[1],size*.8,size*55/260])),'une plaque de '+size+' points, lumière '+light)}
});
test('Deux personnes côte à côte font deux zones, et une même personne n’en fait qu’une',async()=>{
  const photo=face(face(blank(),60,60,110),330,180,110),found=(await look(photo)).filter(z=>!z.h);assert.equal(found.length,2);assert.ok(Math.abs(found[0].x-found[1].x)>.3);
  const near=[{x:10,y:10,w:50,h:50},{x:12,y:11,w:50,h:50},{x:11,y:9,w:52,h:52}];assert.equal(group(near,2).length,1);assert.deepEqual(group(near.slice(0,2),2),[],'une fenêtre isolée est un hasard');assert.equal(group([...near,...near.map(b=>({...b,x:b.x+200}))],2).length,2);
});
test('Une même chose ne se cache pas deux fois, et une plaque reste cachée d’un bout à l’autre',()=>{
  const plate={x:.5,y:.5,r:.2,h:.05},eyes={x:.55,y:.5,r:.05},person={x:.2,y:.3,r:.1};
  assert.deepEqual(distinct([eyes,plate,person],4/3),[plate,person],'deux lettres prises pour des yeux');
  assert.deepEqual(distinct([person,{...person,x:.22,r:.06}],4/3),[person]);
  // Un visage trouvé à tort autour d'une plaque ne cache que son milieu : la plaque garde sa zone.
  assert.deepEqual(distinct([{x:.5,y:.5,r:.12},plate],4/3),[plate]);assert.deepEqual(distinct([{x:.5,y:.5,r:.21},plate],4/3),[plate],'la plaque passe d’abord');assert.deepEqual(distinct([{...plate,r:.1},plate],4/3),[plate]);assert.equal(distinct([{...plate,x:.35},plate],4/3).length,2,'deux plaques qui se touchent');
});
test('La somme d’un rectangle se lit en quatre nombres, droit ou incliné',()=>{
  const w=13,h=11,gray=Uint8Array.from({length:w*h},(_,i)=>(i*37+i*i)%256),{line,plain,square,slant}=sums(gray,w,h,true),all=(inside,of=v=>v)=>{let sum=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(inside(x,y))sum+=of(gray[y*w+x]);return sum};
  for(let y=0;y<=h;y++)for(let x=0;x<=w;x++){const i=y*line+x;assert.equal(plain[i],all((a,b)=>a<x&&b<y));assert.equal(square[i],all((a,b)=>a<x&&b<y,v=>v*v));assert.equal(slant[i],all((a,b)=>b<y&&Math.abs(a-x+1)<=y-b-1),'incliné en '+x+', '+y)}
});
test('Une forme inclinée se compare à un losange, pas à un carré',async()=>{
  // Un modèle d'une seule question : le losange est-il clair ? Le même, droit, tombe à côté.
  const gray=Uint8Array.from({length:400},(_,i)=>{const x=i%20,y=Math.floor(i/20);return Math.abs(x-9.5)+Math.abs(y-9.5)<5?250:20}),model=tilt=>({w:20,h:20,f:[[tilt,...(tilt?[10,5,5,5]:[13,13,5,5]),1]],s:[[.5,[[[0,-1,0,.25],[0,1]]]]]}),look=tilt=>spot(gray,20,20,model(tilt),{least:1,near:0});
  assert.equal((await look(1)).length,1);assert.equal((await look(0)).length,0);
});
test('Les modèles sont complets, et chaque question mène à une réponse',async()=>{
  for(const [name,w,h,stages] of [['visage',20,20,20],['plaque',60,20,20]]){
    const model=models[name];assert.deepEqual([model.w,model.h,model.s.length],[w,h,stages]);assert.ok(model.f.every(f=>(f.length-1)%5===0&&f.length>10));
    for(const [floor,trees] of model.s){assert.ok(Number.isFinite(floor)&&trees.length);for(const [asks,answers] of trees){assert.equal(answers.length,asks.length/4+1);for(let i=0;i<asks.length;i+=4){assert.ok(model.f[asks[i+2]]);for(const next of [asks[i],asks[i+1]])assert.ok(next>0?next<asks.length/4:-next<answers.length)}}}
  }
  assert.ok((await spot(shot(face(blank(),80,90,90)),640,480,models.visage)).length>0);
});
