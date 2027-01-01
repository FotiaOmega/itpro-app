import assert from 'node:assert/strict';
import test from 'node:test';
import {crow,dayMap,inOrder,paceOf,shorter,timetable} from '../app/tour.ts';

// Des lieux sur une grille d'un kilomètre environ, autour de Colmar.
const at=(x,y)=>[48+y*.00899,7.35+x*.01343],stop=(id,x,y,time='08:00',more={})=>({id,at:at(x,y),time,minutes:60,fixed:false,...more}),home=at(0,0);
const length=(stops,home)=>{const all=[...(home?[home]:[]),...stops.map(s=>s.at),...(home?[home]:[])];return all.slice(1).reduce((n,p,i)=>n+crow(all[i],p),0)};
const orders=list=>list.length<2?[list]:list.flatMap((x,i)=>orders([...list.slice(0,i),...list.slice(i+1)]).map(rest=>[x,...rest]));
let seed=7;const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};

test('Une distance à vol d’oiseau est juste, et ne dépend pas du sens',()=>{
  // Colmar et Mulhouse, à 36 kilomètres l'une de l'autre.
  const colmar=[48.0794,7.3585],mulhouse=[47.7508,7.3359];assert.ok(Math.abs(crow(colmar,mulhouse)-36.6)<.3,String(crow(colmar,mulhouse)));assert.equal(crow(colmar,mulhouse),crow(mulhouse,colmar));assert.equal(crow(colmar,colmar),0);
});
test('La journée part de la première heure prévue, et chaque passage suit le trajet, arrondi au quart d’heure',()=>{
  const list=[stop('a',1,0,'08:30'),stop('b',2,0,'14:00',{minutes:45}),stop('c',3,0,'10:00')];
  assert.deepEqual(timetable(list,[12,7]),{times:{a:'08:30',b:'09:45',c:'10:45'},late:[]});
  // Une heure promise se garde : on attend si l'on arrive plus tôt, on le dit si l'on arrive trop tard.
  assert.deepEqual(timetable([list[0],{...list[1],fixed:true},list[2]],[12,7]),{times:{a:'08:30',b:'14:00',c:'15:00'},late:[]});
  assert.deepEqual(timetable([list[0],{...list[1],time:'09:00',fixed:true},list[2]],[12,7]).late,[{id:'b',minutes:42}]);
  // Une journée qui déborde sur la nuit ne se propose pas.
  assert.equal(timetable([stop('a',0,0,'20:00',{minutes:300}),stop('b',1,0,'20:00')],[10]).times,null);
});
test('Le rythme de la route se lit dans le trajet réel du jour, jamais dans une moyenne inventée',()=>{
  const points=[at(0,0),at(3,0),at(3,4)];assert.ok(Math.abs(paceOf(points,[{km:5,minutes:6},{km:6,minutes:8}])-2)<.01);assert.equal(paceOf([at(0,0),at(0,0)],[{km:0,minutes:0}]),0);
});
test('L’ordre proposé est le plus court, et jamais plus long que celui de l’artisan',()=>{
  // Il passe quatre fois d'un bout de la ville à l'autre.
  const zigzag=[stop('a',1,0,'08:00'),stop('b',9,0,'09:30'),stop('c',2,0,'11:00'),stop('d',8,0,'14:00'),stop('e',3,0,'15:30')];assert.deepEqual(shorter(zigzag,home,2).map(s=>s.id),['a','c','e','d','b']);
  for(let round=0;round<25;round++){
    const n=3+Math.floor(random()*4),list=Array.from({length:n},(_,i)=>stop('s'+i,random()*20-10,random()*20-10,String(8+i).padStart(2,'0')+':00')),best=Math.min(...orders(list).map(o=>length(o,home))),found=shorter(list,home,2);
    assert.deepEqual(found.map(s=>s.id).sort(),list.map(s=>s.id).sort());assert.ok(length(found,home)<=best+1e-6,round+' : '+length(found,home)+' pour '+best);
  }
  // Une longue journée n'est pas essayée dans tous les ordres : elle reste meilleure que l'ordre de départ, et vite trouvée.
  const long=Array.from({length:15},(_,i)=>stop('l'+i,random()*40-20,random()*40-20,String(6+i).padStart(2,'0')+':00',{minutes:20})),start=Date.now(),found=shorter(long,home,1);assert.ok(length(found,home)<length(long,home)*.8);assert.ok(Date.now()-start<1500);
});
test('Une heure promise passe avant les kilomètres, et un ordre déjà bon ne bouge pas',()=>{
  const list=[stop('loin',9,0,'08:00',{fixed:true}),stop('pres',1,0,'09:30'),stop('milieu',5,0,'11:00')];assert.equal(shorter(list,home,2)[0].id,'loin');
  // Un carré autour de la maison : le tour complet serait plus court, mais le coin opposé attend à huit heures.
  const square=[stop('coin',10,10,'08:00',{fixed:true}),stop('est',10,0,'10:00'),stop('nord',0,10,'12:00')];assert.equal(shorter(square,home,2)[0].id,'coin');assert.equal(shorter(square.map(s=>({...s,fixed:false})),home,2)[1].id,'coin');
  const good=[stop('a',1,0,'08:00'),stop('b',2,0,'09:30'),stop('c',3,0,'11:00')];assert.equal(shorter(good,home,2),good,'le même ordre, pas une copie');assert.equal(shorter(good.slice(0,1),home,2).length,1);
  // Sans adresse de départ, seul le chemin entre les clients compte.
  assert.deepEqual(shorter([stop('a',0,0),stop('b',9,0),stop('c',1,0)],null,2).map(s=>s.id),['a','c','b']);
  // Deux clients à la même adresse ne posent aucun problème.
  assert.equal(shorter([stop('a',1,1),stop('b',1,1),stop('c',1,1)],home,2).length,3);
});
test('Les travaux d’une journée se rangent par heure, et le trajet s’ouvre dans la carte du téléphone',()=>{
  const list=[{id:'2',date:'2027-01-05',time:'14:00',state:'plan',place:'onsite'},{id:'1',date:'2027-01-05',time:'08:00',state:'plan',place:'onsite'},{id:'3',date:'2027-01-05',time:'09:00',state:'fini',place:'onsite'},{id:'4',date:'2027-01-05',time:'10:00',state:'plan',place:'workshop'},{id:'5',date:'2027-01-06',time:'08:00',state:'plan',place:'onsite'}];
  assert.deepEqual(inOrder(list,'2027-01-05').map(v=>v.id),['1','2']);
  const url=new URL(dayMap(['1 rue A, 68000 Colmar','2 rue B, 68100 Mulhouse','3 rue C & D, 68300 Saint-Louis']));assert.equal(url.origin+url.pathname,'https://www.google.com/maps/dir/');assert.deepEqual([url.searchParams.get('api'),url.searchParams.get('destination'),url.searchParams.get('waypoints'),url.searchParams.get('travelmode')],['1','3 rue C & D, 68300 Saint-Louis, France','1 rue A, 68000 Colmar, France|2 rue B, 68100 Mulhouse, France','driving']);
  // Dix adresses au plus : la carte n'en accepte pas davantage.
  const many=new URL(dayMap(Array.from({length:14},(_,i)=>'n'+i)));assert.equal(many.searchParams.get('waypoints').split('|').length,9);assert.equal(many.searchParams.get('destination'),'n9, France');assert.equal(new URL(dayMap(['seule'])).searchParams.get('waypoints'),null);
});
