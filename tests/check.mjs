import fs from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {change} from '../db/queries.ts';
import {arrange, recordSchema, newPerson,newVisit,newExpense,monthStats,conflict,total,due,week,parseMoney,slide,shift,today,csvCell} from '../app/model.ts';
import {localPrice,catalog} from '../app/catalog.ts';

const day='2026-12-18',p={...newPerson(),city:'Mulhouse (68100)',name:'Client test'};
const job={...newVisit(day,p.id),travel:1000};
test('Pack Wi-Fi, trajet, Club, urgence, prestation à distance et catalogue',()=>{
 assert.equal(catalog.length,25);
 const normal=localPrice('wifi',p);
 assert.equal(normal.price+normal.fee,75);
 const club=localPrice('wifi',{...p,plan:'Club ITPRO'});
 assert.deepEqual([club.price,club.fee],[46,0]);
 assert.equal(localPrice('distance',p).fee,0);
 assert.equal(localPrice('wifi',{...p,city:'Belfort'},true).fee,35);
 assert.equal(localPrice('wifi',{...p,city:'Strasbourg'}).fee,20);
 assert.equal(localPrice('wifi',{...p,city:'Inconnue'}).known,false);
});
test('Un règlement vaut une seule recette et aucune avance fictive',()=>{
 let v={...job,state:'fini'};
 assert.ok(due(v));assert.equal(total(v),7500);
 const spend={...newExpense(day),amount:725,label:'Essence'};
 const stats=x=>monthStats(arrange([p,x,spend]),'2026-12');
 assert.equal(stats(v).income,0);
 v.paid=day;assert.ok(!due(v));assert.deepEqual(stats(v),{income:7500,spend:725,net:6775,count:1});
 assert.equal(stats({...v,paid:'2027-01-03'}).income,0);
 assert.equal(stats({...v,paid:''}).income,0);
 assert.equal(recordSchema.safeParse({...v,state:'devis'}).success,false);
 assert.equal(recordSchema.safeParse({...v,travel:-1}).success,false);
 assert.equal(parseMoney('7,25'),725);assert.ok(Number.isNaN(parseMoney('8,999')));
 assert.equal(csvCell('=2+2'),"\"'=2+2\"");
});
test('Planning et changement de date en France',()=>{
 assert.equal(today(new Date('2026-12-17T23:10:00Z')),day);
 assert.equal(week(day)[0],'2026-12-14');assert.equal(shift('2026-12-31',1),'2027-01-01');
 assert.equal(slide('2027-01',-1),'2026-12');
 assert.ok(conflict(job,{...newVisit(day),time:'09:45'}));
 assert.ok(!conflict(job,{...newVisit(day),time:'10:00'}));
 assert.ok(!conflict(job,{...newVisit(day),state:'devis'}));
});
test('Isolation des comptes, révision, doublons et contacts liés',()=>{
 const db=new DatabaseSync(':memory:');db.exec(fs.readFileSync('drizzle/0000_smiling_praxagora.sql','utf8'));
 const write=(r,owner='g',remove=false)=>{const a=change(owner,recordSchema.parse(r),remove);return db.prepare(a.sql).run(...a.params).changes};
 assert.equal(write(p),1);assert.equal(write(p),0);assert.equal(write(job,'x'),0);
 assert.equal(write(job),1);assert.equal(write({...p,rev:1},'g',true),0);
 const paid={...job,state:'fini',paid:day,rev:1};
 assert.equal(write(paid),1);assert.equal(write(paid),0);assert.equal(write({...paid,rev:2},'x'),0);
 const data=arrange(db.prepare('select payload from records where owner=?').all('g').map(x=>JSON.parse(x.payload)));
 assert.equal(monthStats(data,'2026-12').income,7500);
 assert.equal(write({...paid,rev:2},'g',true),0);
 assert.equal(write({...paid,rev:2,price:9999}),0);
 assert.equal(write({...paid,rev:2,paid:''}),1);
 assert.equal(write({...paid,rev:3,paid:''},'g',true),1);assert.equal(write({...p,rev:1},'g',true),1);
});
test('Un espace neuf ne contient aucune donnée et les indicateurs sont à zéro',()=>{
 const empty=arrange([]);
 assert.deepEqual(empty,{people:[],visits:[],expenses:[],devices:[],tasks:[]});
 assert.deepEqual(monthStats(empty,'2026-12'),{income:0,spend:0,net:0,count:0});
});
test('Le rapport signé reste figé au règlement et lors de sa correction',()=>{
 const db=new DatabaseSync(':memory:');db.exec(fs.readFileSync('drizzle/0000_smiling_praxagora.sql','utf8'));
 const write=r=>{const a=change('owner',recordSchema.parse(r),false);return db.prepare(a.sql).run(...a.params).changes};
 const v={...job,state:'fini',signature:'M10,10L15,15L20,20',work:'Essai',signer:'Test'};
 assert.equal(write(p),1);assert.equal(write(v),1);
 assert.equal(write({...v,rev:1,work:'Changé'}),0);
 assert.equal(write({...v,rev:1,paid:day}),1);
 assert.equal(write({...v,rev:2,paid:''}),1);
 assert.equal(write({...v,rev:3,signature:''}),0);
});
test('Lancement autonome avec des icônes iPhone et Xcode opaques',()=>{
 const manifest = JSON.parse(fs.readFileSync('public/manifest.webmanifest','utf8'));
 assert.equal(manifest.display,'standalone');
 assert.equal(manifest.start_url,'/');
 assert.equal(manifest.short_name,'ITPRO68');
 for (const [filename,size] of [['apple-touch-icon.png',180],['ITPRO68-1024.png',1024],...manifest.icons.map(icon=>[icon.src.split('?')[0].slice(1),parseInt(icon.sizes)])]){
  const bytes=fs.readFileSync('public/'+filename);
  assert.equal(bytes.toString('ascii',1,4),'PNG');
  assert.equal(bytes.readUInt32BE(16),size);
  assert.equal(bytes.readUInt32BE(20),size);
  assert.equal(bytes.readUInt8(25),2);
 }
});
