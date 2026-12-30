import fs from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openBase} from './support/base.mjs';
import {journal} from './support/journal.mjs';
import {balance} from '../app/payments.ts';
import {change} from '../db/queries.ts';
import sharp from 'sharp';
import {draw,icons} from '../scripts/icons.mjs';
import {arrange, recordSchema, newPerson,newVisit,newExpense,monthStats,conflict,total,week,parseMoney,pretty,slide,shift,today,csvCell} from '../app/model.ts';

const owed=(rows,v)=>balance(rows,v,[]).owed;
const day='2026-12-18',p={...newPerson(),city:'Mulhouse',name:'Client test'};
const job={...newVisit(day,p.id),label:'Contrôle',price:6500,travel:1000};
test('Un règlement vaut une seule recette et aucune avance fictive',async()=>{
 const v={...job,state:'fini'},spend={...newExpense(day),amount:725,label:'Essence'};
 const rows=payments=>arrange([p,v,spend],payments),stats=payments=>monthStats(rows(payments),'2026-12');
 assert.equal(total(v),7500);assert.equal(owed(rows([]),v),7500);assert.equal(stats([]).income,0);
 const paid=await journal({v,at:day+'T10:00:00.000Z'});
 assert.equal(owed(rows(paid),v),0);assert.deepEqual(stats(paid),{income:7500,spend:725,net:6775,count:1});
 assert.equal(stats(await journal({v,at:'2027-01-03T10:00:00.000Z'})).income,0);
 const signed={...v,signature:'M10,10L15,15L20,20',signer:'Test',work:'Essai'};
 assert.ok(recordSchema.safeParse(signed).success);
 assert.equal(recordSchema.safeParse({...signed,state:'devis'}).success,false);
 assert.equal(recordSchema.safeParse({...v,travel:-1}).success,false);
 assert.equal(parseMoney('7,25'),725);assert.ok(Number.isNaN(parseMoney('8,999')));
 assert.equal(csvCell('=2+2'),"\"'=2+2\"");
});
test('Planning et changement de date en France',()=>{
 assert.equal(today(new Date('2026-12-17T23:10:00Z')),day);
 assert.equal(week(day)[0],'2026-12-14');assert.equal(shift('2026-12-31',1),'2027-01-01');
 assert.deepEqual(['2027-01-01','2026-12-11','2026-12-21'].map(d=>pretty(d)),['1er janvier 2027','11 décembre 2026','21 décembre 2026']);
 assert.equal(slide('2027-01',-1),'2026-12');
 assert.ok(conflict(job,{...newVisit(day),time:'09:45'}));
 assert.ok(!conflict(job,{...newVisit(day),time:'10:00'}));
 assert.ok(!conflict(job,{...newVisit(day),state:'devis'}));
});
test('Isolation des comptes, révision, doublons et contacts liés',()=>{
 const db=openBase('g','x');
 const write=(r,owner='g',remove=false)=>{const a=change(owner,recordSchema.parse(r),remove);return db.prepare(a.sql).run(...a.params).changes};
 assert.equal(write(p),1);assert.equal(write(p),0);assert.equal(write(job,'x'),0);
 assert.equal(write(job),1);assert.equal(write({...p,rev:1},'g',true),0);
 const done={...job,state:'fini',rev:1};
 assert.equal(write(done),1);assert.equal(write(done),0);assert.equal(write({...done,rev:2},'x'),0);
 const data=arrange(db.prepare('select payload from records where owner=?').all('g').map(x=>JSON.parse(x.payload)));
 assert.equal(monthStats(data,'2026-12').count,1);
 assert.equal(write({...done,rev:1},'g',true),0);assert.equal(write({...done,rev:2},'x',true),0);
 assert.equal(write({...done,rev:2},'g',true),1);assert.equal(write({...p,rev:1},'g',true),1);
});
test('Un espace neuf ne contient aucune donnée et les indicateurs sont à zéro',()=>{
 const empty=arrange([]);
 assert.deepEqual(empty,{people:[],visits:[],quotes:[],expenses:[],devices:[],tasks:[],payments:[]});
 assert.deepEqual(monthStats(empty,'2026-12'),{income:0,spend:0,net:0,count:0});
});
test('Un rapport signé reste figé',()=>{
 const db=openBase('owner');
 const write=r=>{const a=change('owner',recordSchema.parse(r),false);return db.prepare(a.sql).run(...a.params).changes};
 const v={...job,state:'fini',signature:'M10,10L15,15L20,20',work:'Essai',signer:'Test'};
 assert.equal(write(p),1);assert.equal(write(v),1);
 for(const more of [{work:'Changé'},{signature:''},{state:'annule',signature:'',signer:''},{price:1}])assert.equal(write({...v,rev:1,...more}),0);
});
test('Chaque icône montre le logo de l’application',async()=>{
 // Un logo changé sans relancer « node scripts/icons.mjs » laisserait l'ancien sur les écrans d'accueil.
 for(const [file,size,source] of icons){
  const [shown,drawn]=await Promise.all([sharp('public/'+file).raw().toBuffer(),draw(size,source).raw().toBuffer()]);
  assert.equal(shown.length,drawn.length,file);
  // Deux machines ne lissent pas un bord exactement pareil : seul un écart visible compte.
  const off=shown.reduce((sum,value,i)=>sum+Math.abs(value-drawn[i]),0)/shown.length;
  assert.ok(off<2,file+' : '+off.toFixed(1));
 }
});
test('Lancement autonome avec des icônes opaques',()=>{
 const manifest = JSON.parse(fs.readFileSync('public/manifest.webmanifest','utf8'));
 assert.equal(manifest.display,'standalone');
 assert.equal(manifest.start_url,'/');
 assert.equal(manifest.short_name,'Arwetowa');
 for (const [filename,size] of [['apple-touch-icon.png',180],...manifest.icons.map(icon=>[icon.src.split('?')[0].slice(1),parseInt(icon.sizes)])]){
  const bytes=fs.readFileSync('public/'+filename);
  assert.equal(bytes.toString('ascii',1,4),'PNG');
  assert.equal(bytes.readUInt32BE(16),size);
  assert.equal(bytes.readUInt32BE(20),size);
  assert.equal(bytes.readUInt8(25),2);
 }
});
