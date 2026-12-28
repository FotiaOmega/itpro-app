import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {client,credit,day,firm,invoice,refund,seller,shop,take,vat,work} from './shop.mjs';
import {picture,png} from './image.mjs';
import {branded} from '../../app/seller.ts';
import {newPerson,newTask} from '../../app/model.ts';
import {accept,depositOf,newQuote} from '../../app/quotes.ts';

export const migrations=readdirSync('drizzle').filter(name=>name.endsWith('.sql')).sort();
// La table où Wrangler note les migrations déjà passées, telle qu'il la crée.
export const ledger='CREATE TABLE "d1_migrations"(\n\t\tid         INTEGER PRIMARY KEY AUTOINCREMENT,\n\t\tname       TEXT UNIQUE,\n\t\tapplied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL\n)';
// En ligne, Cloudflare range une table à lui dans chaque base, même neuve.
const hidden='CREATE TABLE _cf_KV (key TEXT PRIMARY KEY,value BLOB) WITHOUT ROWID;';
export const migrationText=name=>readFileSync('drizzle/'+name,'utf8');
// Un texte qui piège une copie mal faite : apostrophes, retours à la ligne, fin de requête, commentaire, antislash, émoji.
export const trap='L’atelier d\'à côté; -- pas un commentaire\nINSERT INTO "records" VALUES(1);\t\\n « 50 % » 🔧';

// Une base telle qu'elle est en ligne : la table de Cloudflare, et celle où Wrangler note les migrations passées.
export function deployed(sqlite){
  sqlite.exec(hidden+ledger+';'+migrations.map(name=>`INSERT INTO d1_migrations (name) VALUES('${name}');`).join(''));
  return sqlite;
}
const ok=answer=>{assert.equal(answer.status,200,answer.message);return answer};
// Deux entreprises avec de tout, écrites par le vrai code du serveur : logo, devis signé et acompte, factures, avoir, argent rendu, client effacé.
export async function filled(){
  const me=await shop(vat),{logo}=ok(await me.send({logo:picture(png())})),{book,company,space}=await me.read(),issuer=branded(book.issuer,{...company,logo});
  ok(await me.user.company({...company,logo},space));
  const {row:quote}=ok(await me.write({...newQuote(firm,day,client.id,issuer),label:'Salle de bain',lines:[{label:'Receveur',qty:1,unit:30000,rate:2000}],deposit:30}));
  const {row:signed}=ok(await me.write(accept(quote,{accepted:day,signer:client.name,signature:''},issuer,client)));
  ok(await me.advance({action:'take',quote:signed.id,day,method:'Carte',amount:depositOf(signed),bill:{seq:1,buyer:client.name,address:'3 rue des Lilas\n68100 Mulhouse',business:false,buyerSiren:'',buyerVat:'',purchase:'',operation:'Prestations de services'}}));
  const {row:job}=ok(await me.write(work()));
  ok(await me.pay(take(job,{rate:2000})));
  const bill=await invoice(me,job);
  ok(await me.pay(refund(job,7500)));
  ok(await me.bill(credit(job,bill)));
  const {row:gone}=ok(await me.write({...newPerson(),name:'Camille Effacée'}));
  ok(await me.write(gone,true));
  ok(await me.write(newTask(day,'',trap)));
  const next=await shop({...seller,prefix:'M-',initial:120},me.site,'voisin@exemple.fr'),{row:other}=ok(await next.write(work()));
  await invoice(next,other,{seq:120});
  ok(await next.pay(take(other)));
  return deployed(me.site.sqlite);
}
// L'export de Wrangler 4.176, relevé sur une vraie base locale : une ligne par fiche, dans l'ordre où les tables ont été créées.
export function exported(sqlite,wanted){
  const tables=sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row=>row.name).filter(name=>wanted.includes(name));
  return ['PRAGMA defer_foreign_keys=TRUE;',...tables.flatMap(table=>{
    const names=sqlite.prepare(`PRAGMA table_info(${table})`).all().map(column=>column.name);
    return sqlite.prepare(`SELECT ${names.map(name=>`quote("${name}")`).join("||','||")} AS line FROM ${table}`).all()
      .map(({line})=>`INSERT INTO "${table}" (${names.map(name=>`"${name}"`)}) VALUES(${line});`);
  })].join('\n');
}

export const at='2026-12-25T11:09:23Z',bookmark='00000085-0000024c-00004c6d-8e61117bf38d7adb71b934ebbf891683';
// Une base en ligne ne peut pas être essayée ici. Celles-ci sont de vraies bases SQLite en mémoire, avec les réponses exactes de Wrangler 4.176.
// « bases » : le nom de chaque base et son contenu. « calls », « files » et « configs » gardent ce qui a été demandé. Une commande inconnue est une erreur.
export function online(bases,{now=at,place={},break:fault,photos=new Map()}={}){
  const calls=[],files=[],configs=[];
  async function wrangler(config,...args){
    const [,action,name]=args,command=args.join(' '),after=flag=>args[args.indexOf(flag)+1];
    calls.push(command);configs.push(config);
    if(fault?.test(command))throw new Error('Panne voulue');
    // Le rangement des photos : « burodepoche-photos/entreprise/photo ».
    if(args[0]==='r2'){
      const key=args[3];
      if(args[2]==='put')photos.set(key,readFileSync(after('--file')));
      else if(photos.has(key))writeFileSync(after('--file'),photos.get(key));
      else throw new Error('The specified key does not exist.');
      return '';
    }
    const known=()=>{if(!bases[name])throw new Error(`Couldn't find a D1 DB with name or binding '${name}'`);return bases[name]};
    if(action==='info')return JSON.stringify({uuid:newId,name,created_at:now,jurisdiction:known()&&(name in place?place[name]:'eu')});
    if(command==='d1 time-travel info '+args[3]+' --json')return JSON.stringify({bookmark});
    if(action==='migrations'){
      const base=bases[args[3]],folder=join(dirname(config),JSON.parse(readFileSync(config,'utf8')).d1_databases[0].migrations_dir);
      base.exec(ledger.replace('CREATE TABLE','CREATE TABLE IF NOT EXISTS'));
      for(const file of readdirSync(folder).sort().filter(file=>!base.prepare('SELECT 1 FROM d1_migrations WHERE name=?').get(file))){
        base.exec(readFileSync(join(folder,file),'utf8'));
        base.prepare('INSERT INTO d1_migrations (name) VALUES(?)').run(file);
      }
      return '';
    }
    if(action==='export'){
      files.push(after('--output'));
      writeFileSync(after('--output'),exported(known(),args.filter((_,i)=>args[i-1]==='--table')));
      return '';
    }
    if(action==='execute'&&args.includes('--file')){
      const sql=readFileSync(after('--file'),'utf8');
      files.push(after('--file'));
      if(!sql.trim())throw new Error('No SQL statements detected.');
      known().exec(sql);
      return '';
    }
    if(action==='execute')return JSON.stringify(after('--command').split(';').map(sql=>({results:known().prepare(sql.replaceAll("'now'",`'${now}'`)).all(),success:true,meta:{}})));
    throw new Error('Commande inconnue : '+command);
  }
  return {wrangler,calls,files,configs,photos};
}
export function emptyBase(){
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec(hidden);
  return sqlite;
}
export const newId='11111111-2222-4333-8444-555555555555';
