import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {openBase} from './support/base.mjs';
import {migrationText,migrations} from './support/offsite.mjs';
import {client,invoice,shop,take,work} from './support/shop.mjs';
import {openSite} from './support/site.mjs';
import {newTask} from '../app/model.ts';

// La base d'essai en ligne s'arrête à la migration 0005, et elle a déjà des comptes et des fiches. Les suivantes doivent y passer sans rien changer à ce qui est écrit.
const passed='0005_securite.sql',old=migrations.filter(name=>name<=passed),waiting=migrations.filter(name=>name>passed);
const all=(base,sql)=>base.prepare(sql).all().map(row=>({...row})),tables=base=>all(base,"SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").map(t=>t.name);
const columns=(base,table)=>all(base,`PRAGMA table_info("${table}")`).map(c=>`"${c.name}"`);
// La base telle que la laisse l'ancienne version : ses tables, ses colonnes, et les lignes d'une vraie entreprise.
async function before(){
  const me=await shop(),{row:job}=await me.write(work());await invoice(me,job);assert.equal((await me.pay(take(job))).status,200);assert.equal((await me.write(newTask('2026-12-31','','Rappeler Léa'))).status,200);
  const now=me.site.sqlite,base=new DatabaseSync(':memory:');for(const name of old)base.exec(migrationText(name));
  base.exec('PRAGMA foreign_keys=OFF');
  // Les verrous des règlements et des factures restent en place : une ligne neuve s'ajoute, rien ne s'y corrige.
  for(const table of tables(base)){const names=columns(base,table);base.exec(`DELETE FROM "${table}"`);for(const row of all(now,`SELECT ${names} FROM "${table}"`))base.prepare(`INSERT INTO "${table}" (${names}) VALUES (${names.map(()=>'?')})`).run(...Object.values(row))}
  base.exec('PRAGMA foreign_keys=ON');
  return {me,base};
}
test('Les migrations en attente passent sur une base déjà remplie, sans toucher une ligne',async()=>{
  assert.ok(old.length===6&&waiting.length>=10,'les migrations 0000 à 0005 sont en ligne');
  const {me,base}=await before(),kept=new Map(tables(base).map(table=>[table,columns(base,table)])),read=()=>Object.fromEntries([...kept].map(([table,names])=>[table,all(base,`SELECT ${names} FROM "${table}"`)])),was=read();
  assert.ok(was.records.length>=6&&was.members.length===1&&was.companies.length===1,'de vraies lignes à garder');
  for(const name of waiting)base.exec(migrationText(name));
  assert.deepEqual(read(),was);assert.deepEqual(all(base,'PRAGMA foreign_key_check'),[]);assert.equal(all(base,'PRAGMA integrity_check')[0].integrity_check,'ok');
  // La base obtenue est la même qu'une base neuve : tables, index et verrous.
  const shape=from=>all(from,"SELECT type,name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name");assert.deepEqual(shape(base),shape(openBase()));
  // L'artisan se reconnecte, retrouve tout, et ajoute une fiche : c'est toujours lui qui dirige son entreprise. Deux heures plus tard, car un code vient de partir.
  const site=openSite('artisan@exemple.fr',base);site.now=()=>Date.now()+2*3_600_000;
  const user=await site.enter('artisan@exemple.fr'),then=await me.read(),today=await user.read();
  assert.ok(then.rows.length>=3&&then.payments.length===1&&then.book.docs.length===1);
  assert.deepEqual(today,then);
  assert.equal((await user.write({...client,id:crypto.randomUUID(),name:'Après la mise à jour'},today.space)).status,200);
});
