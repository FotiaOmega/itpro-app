// La copie de secours, de bout en bout, avec le vrai Wrangler et de vraies bases locales de Cloudflare. Rien ne part en ligne.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {cpSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,realpathSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {left,open,rows} from '../../scripts/offsite/archive.ts';
import {unseal} from '../../scripts/offsite/vault.ts';
import {launch} from '../../scripts/offsite/wrangler.ts';
import {filled,trap} from '../support/offsite.mjs';

const root=realpathSync(mkdtempSync(join(tmpdir(),'copie-essai-'))),project=join(root,'projet'),copies=join(root,'copies'),temp=join(root,'temp'),key=join(root,'cle.txt');
const tsx=import.meta.resolve('tsx'),script=resolve('scripts/copie.ts');
// Les fichiers temporaires vont dans un dossier à part : à la fin, il ne doit y rester aucune base en clair.
const env={...process.env,INIT_CWD:project,TMPDIR:temp,TEMP:temp,TMP:temp};
const command=(...args)=>{
  const {status,stdout,stderr}=spawnSync(process.execPath,['--no-warnings','--import',tsx,script,...args],{cwd:project,encoding:'utf8',env});
  return {status,out:stdout+stderr};
};

test('une copie de la vraie base locale s’ouvre et recrée tout',async t=>{
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  for(const folder of [project,copies,temp])mkdirSync(folder);
  for(const name of ['wrangler.jsonc','drizzle'])cpSync(name,join(project,name),{recursive:true});
  const config=join(project,'wrangler.jsonc'),wrangler=launch(root),real=await filled(),data=rows(real);

  await t.test('la base est remplie comme en ligne, sessions comprises',async()=>{
    const quote=table=>{
      const names=real.prepare(`PRAGMA table_info(${table})`).all().map(column=>column.name);
      return real.prepare(`SELECT ${names.map(name=>`quote(${name})`).join("||','||")} AS line FROM ${table}`).all().map(({line})=>`INSERT INTO ${table} VALUES(${line});`);
    };
    writeFileSync(join(root,'depart.sql'),[data,...left.flatMap(quote)].join('\n'));
    await wrangler(config,'d1','migrations','apply','DB','--local');
    await wrangler(config,'d1','execute','DB','--local','--yes','--file',join(root,'depart.sql'));
    const [{results:[{n}]}]=JSON.parse(await wrangler(config,'d1','execute','DB','--local','--json','--command','SELECT COUNT(*) AS n FROM sessions'));
    assert.equal(n,2);
  });
  let file='';
  await t.test('la commande fait une copie fermée',()=>{
    assert.equal(command('cle',key).status,0);
    const {status,out}=command('locale',copies);
    assert.equal(status,0,out);
    assert.match(out,/2 entreprises et 19 fiches, dont 4 factures ou avoirs et 4 règlements/);
    const names=readdirSync(copies).sort();
    assert.equal(names.length,2,names.join());
    file=join(copies,names[1]);
    assert.ok(!readFileSync(file).includes('Cliente'));
  });
  await t.test('elle contient chaque fiche au caractère près, et rien pour se connecter',async()=>{
    const text=await unseal(readFileSync(file),readFileSync(key,'utf8')),copy=open(text);
    assert.equal(rows(copy),data);
    assert.ok(copy.prepare("SELECT payload FROM records WHERE kind='task'").all().some(({payload})=>Object.values(JSON.parse(payload)).includes(trap)));
    for(const {id} of real.prepare('SELECT id FROM sessions').all())assert.ok(!text.includes(id));
  });
  await t.test('l’outil officiel « age » l’ouvre aussi',t=>{
    const {error,status,stdout}=spawnSync('age',['--decrypt','--identity',key,file],{encoding:'utf8',maxBuffer:1e9});
    if(error?.code==='ENOENT')return t.skip('age n’est pas installé ici');
    assert.equal(status,0);
    assert.equal(rows(open(stdout)),data);
  });
  await t.test('la relire recrée une base identique, sans toucher à la première',()=>{
    const {status,out}=command('relire',file,key);
    assert.equal(status,0,out);
    assert.match(out,/recrée toute la base, à l’identique/);
  });
  await t.test('un verrou enlevé se voit',async()=>{
    await wrangler(config,'d1','execute','DB','--local','--command','DROP TRIGGER kept_delete');
    const {status,out}=command('locale',copies);
    assert.equal(status,1);
    assert.match(out,/migrations du projet : kept_delete/);
  });
  assert.deepEqual(readdirSync(temp).filter(name=>name.startsWith('burodepoche-')),[],'aucune base en clair ne reste');
});
