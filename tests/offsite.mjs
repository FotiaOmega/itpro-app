import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,realpathSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createKey,keyFile,seal,unseal} from '../scripts/offsite/vault.ts';
import {compose,inspect,left,madeAt,open,remade,rows,tables} from '../scripts/offsite/archive.ts';
import {restore} from '../scripts/offsite/restore.ts';
import {save} from '../scripts/offsite/save.ts';
import {launch} from '../scripts/offsite/wrangler.ts';
import {asD1,openBase} from './support/base.mjs';
import {eraseClosed} from '../lib/closing-service.ts';
import {at,bookmark,deployed,emptyBase,exported,filled,ledger,migrationText,migrations,newId,online} from './support/offsite.mjs';

// Un dossier jetable, effacé à la fin du test : le projet et l'endroit des copies y sont deux dossiers voisins.
function place(t){
  const root=realpathSync(mkdtempSync(join(tmpdir(),'copie-test-'))),project=join(root,'projet'),copies=join(root,'copies');
  for(const folder of [project,copies])mkdirSync(folder);
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  return {root,project,copies,secret:join(root,'cle-privee.txt')};
}
// Une paire de clés neuve à chaque test : aucune clé privée n'est écrite dans le projet.
async function keys(t){
  const where=place(t);
  await createKey(where.secret,where.project);
  return {...where,open:readFileSync(join(where.project,keyFile),'utf8'),identity:readFileSync(where.secret,'utf8')};
}

test('une copie se ferme avec la clé publique et ne s’ouvre qu’avec la clé privée',async t=>{
  const mine=await keys(t),other=await keys(t),box=await seal('Léa Martin, 3 rue des Lilas',mine.open);
  assert.ok(!Buffer.from(box).includes('Martin'));
  assert.equal(await unseal(box,mine.identity),'Léa Martin, 3 rue des Lilas');
  await assert.rejects(unseal(box,other.identity),/n’ouvre pas cette copie/);
  const broken=Uint8Array.from(box);
  broken[broken.length-3]^=1;
  await assert.rejects(unseal(broken,mine.identity),/abîmée/);
  await assert.rejects(unseal(box.slice(0,-20),mine.identity),/abîmée/);
  await assert.rejects(unseal(Buffer.from('bonjour'),mine.identity),/abîmée/);
});
test('la clé privée reste hors du projet, et la clé publique ne la contient pas',async t=>{
  const {project,secret,open,identity}=await keys(t),[own]=identity.match(/AGE-SECRET-KEY-1\w+/);
  assert.match(open,/^age1\w+$/m);
  assert.ok(!open.includes('SECRET')&&!open.includes(own));
  assert.deepEqual(readdirSync(project),[keyFile]);
  // Lisible par son seul propriétaire. Windows n'a pas ces droits.
  if(process.platform!=='win32')assert.equal(statSync(secret).mode&0o777,0o600);
});
test('une clé ne s’écrit ni dans le projet, ni par-dessus un fichier',async t=>{
  const {root,project,secret}=place(t);
  await assert.rejects(createKey(join(project,'cle.txt'),project),/hors du projet/);
  mkdirSync(join(project,'docs'));
  await assert.rejects(createKey(join(project,'docs','cle.txt'),project),/hors du projet/);
  await assert.rejects(createKey(join(root,'absent','cle.txt'),project),/n’existe pas/);
  writeFileSync(secret,'précieux');
  await assert.rejects(createKey(secret,project),/existe déjà/);
  assert.equal(readFileSync(secret,'utf8'),'précieux');
  assert.ok(!existsSync(join(project,keyFile)));
});
test('une deuxième clé ne remplace pas la première',async t=>{
  const {root,project,open}=await keys(t),second=join(root,'autre.txt');
  await assert.rejects(createKey(second,project),/a déjà une clé/);
  assert.equal(readFileSync(join(project,keyFile),'utf8'),open);
  assert.ok(!existsSync(second));
});
test('plusieurs clés publiques : chacune des clés privées ouvre la copie',async t=>{
  const one=await keys(t),two=await keys(t),box=await seal('texte',one.open+'\n'+two.open);
  assert.equal(await unseal(box,one.identity),'texte');
  assert.equal(await unseal(box,two.identity),'texte');
});
test('sans clé publique, ou avec une clé privée à sa place, rien n’est fermé',async t=>{
  const {open,identity}=await keys(t);
  await assert.rejects(seal('texte','# rien\n'),/Aucune clé publique/);
  // Ce fichier part sur GitHub : une clé privée collée là doit se voir tout de suite.
  await assert.rejects(seal('texte',open+identity),/clé privée/);
  await assert.rejects(seal('texte','age1faux'),/clé publique/);
  await assert.rejects(unseal(await seal('texte',open),open),/clé privée/);
});

const archive=(sqlite,data=exported(sqlite,[...tables,'d1_migrations']))=>compose({at,bookmark,schema:[ledger+';',...migrations.map(migrationText)],data});
const all=(sqlite,table)=>sqlite.prepare('SELECT * FROM '+table).all();

test('chaque table de la base est copiée, ou écartée exprès',()=>{
  const real=openBase().prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row=>row.name);
  assert.deepEqual([...tables,...left,...remade].sort(),real.sort());
  // Le document d'architecture dit à quoi sert chacune.
  const told=readFileSync('ARCHITECTURE.md','utf8').match(/^## Les données\n[^]*?\n\n[A-ZÀ-Ý]/m)[0];
  assert.deepEqual([...tables,...left].filter(name=>!told.includes('`'+name+'`')),[],'absentes d’ARCHITECTURE.md');
});
test('la copie recrée toute la base, avec ses verrous, et rien pour se connecter',async()=>{
  const real=await filled(),text=archive(real),copy=open(text);
  assert.ok(all(real,'records').length>12&&all(real,'companies').length===2);
  for(const table of [...tables,'d1_migrations'])assert.deepEqual(all(copy,table),all(real,table),table);
  assert.equal(all(real,'sessions').length,2);
  for(const table of left)assert.equal(all(copy,table).length,0,table);
  for(const {id} of all(real,'sessions'))assert.ok(!text.includes(id));
  assert.throws(()=>copy.exec("UPDATE records SET payload='{}' WHERE kind='payment'"),/comptable/);
  assert.throws(()=>copy.exec("DELETE FROM records WHERE kind='invoice'"),/comptable/);
  assert.ok(text.includes(at)&&text.includes(bookmark));
});
test('l’ordre des tables dans l’export ne compte pas',async()=>{
  // Une migration qui recrée la table des entreprises la placerait après les fiches qui en dépendent.
  const real=await filled(),[defer,...list]=exported(real,[...tables,'d1_migrations']).split('\n');
  assert.equal(rows(open(archive(real,[defer,...list.reverse()].join('\n')))),rows(real));
});
test('une copie faite sous l’ancien nom se reconnaît toujours',async()=>{
  const text=archive(await filled()),old=text.replace('d’Arwetowa','de Burodepoche');
  assert.ok(text.startsWith('-- Copie de secours d’Arwetowa, faite le '));assert.notEqual(old,text);
  assert.equal(madeAt(text),at);assert.equal(madeAt(old),at);
  assert.equal(madeAt(text.replace('Copie','Autre')),undefined);
});
test('une copie coupée ou incohérente ne s’ouvre pas',async()=>{
  const real=await filled(),text=archive(real);
  assert.throws(()=>open(text.slice(0,-40)));
  assert.throws(()=>open(archive(real,exported(real,['accounts','members','records','d1_migrations']))),/FOREIGN KEY/);
});
test('les lignes tirées de la copie remplissent une base neuve à l’identique',async()=>{
  const real=await filled(),fresh=openBase(),text=rows(open(archive(real)));
  // Sans « defer_foreign_keys » : une entreprise passe avant ses fiches.
  fresh.exec(text);
  for(const table of tables)assert.deepEqual(all(fresh,table).map(row=>JSON.stringify(row)).sort(),all(real,table).map(row=>JSON.stringify(row)).sort(),table);
  assert.equal(rows(fresh),text);
  // Les mêmes fiches, écrites dans l'ordre inverse, donnent le même texte.
  const reversed=openBase();
  reversed.exec('BEGIN;PRAGMA defer_foreign_keys=TRUE;'+text.split('\n').reverse().join('\n')+'COMMIT;');
  assert.equal(rows(reversed),text);
  // Un texte différent se voit, même d'un seul caractère.
  fresh.exec("UPDATE records SET revision=revision+1 WHERE kind='task'");
  assert.notEqual(rows(fresh),text);
});
test('un compte fermé revient fermé, et la nuit l’efface aussi dans la base restaurée',async()=>{
  const real=await filled(),fresh=openBase(),closed=Date.now()-40*86_400_000,names=()=>all(fresh,'accounts').map(row=>row.email);
  real.prepare("UPDATE companies SET closed=? WHERE id=(SELECT m.company FROM members m JOIN accounts a ON a.id=m.account WHERE a.email='artisan@exemple.fr')").run(closed);
  fresh.exec(rows(open(archive(real))));
  assert.deepEqual(all(fresh,'companies').map(row=>row.closed).sort(),[closed,null]);
  assert.deepEqual(names().sort(),['artisan@exemple.fr','voisin@exemple.fr']);
  await eraseClosed({db:asD1(fresh),post:async()=>true});
  assert.deepEqual(names(),['voisin@exemple.fr']);
  assert.equal(all(fresh,'records').length,all(real,'records').filter(row=>row.owner===all(fresh,'companies')[0].id).length);
});
test('une copie saine se compte et ne signale rien',async()=>{
  const {counts,problems}=await inspect(open(archive(await filled())));
  assert.deepEqual(problems,[]);
  assert.deepEqual(counts,{companies:2,records:20,bills:4,payments:4});
});
test('chaque dégât de la base se voit dans la copie',async()=>{
  const text=archive(await filled()),change=(path,value,where)=>`UPDATE records SET payload=json_set(payload,'$.${path}',${value}) WHERE ${where}`;
  const first="rowid=(SELECT MIN(rowid) FROM records WHERE kind=";
  for(const [name,sql,expected] of [
    ['un règlement changé',change('amount',1,first+"'payment')"),/journal des règlements.*ligne 1\b/],
    ['un règlement effacé','DELETE FROM records WHERE '+first+"'payment')",/journal des règlements.*ligne 1\b/],
    ['une facture effacée','DELETE FROM records WHERE '+first+"'invoice')",/factures.*numéro 1\b/],
    ['deux factures au même numéro',change('seq',1,"kind='credit'"),/factures.*numéro 2\b/],
    ['un devis signé changé',change('label',"'Autre chose'","kind='quote'"),/devis signé n° 1\b/],
    ['une fiche coupée',"UPDATE records SET payload=substr(payload,1,30) WHERE kind='task'",/illisible/],
    ['une entreprise coupée',"UPDATE companies SET payload='{' WHERE rowid=1",/illisible/]
  ]){
    const copy=open(text);
    copy.exec('DROP TRIGGER kept_update;DROP TRIGGER kept_delete;'+sql);
    const {problems}=await inspect(copy);
    assert.equal(problems.length,1,name+' : '+problems.join(' | '));
    assert.match(problems[0],expected,name);
    // Un identifiant d'entreprise suffit : ni nom, ni adresse dans un message.
    assert.doesNotMatch(problems[0],/Martin|Cliente|exemple/,name);
  }
});
test('une fiche trop longue pour revenir chez Cloudflare est signalée',async()=>{
  const copy=open(archive(await filled()));
  copy.exec("UPDATE records SET payload=json_set(payload,'$.notes',replace(hex(zeroblob(30000)),'0','''')) WHERE kind='task'");
  assert.match((await inspect(copy)).problems.join(),/trop longue/);
});

// Un projet prêt, une base en ligne remplie, et la commande qui en fait une copie.
async function ready(t,real,options){
  const here=await keys(t),base=real??await filled(),cloud=online({DB:base},options);
  cpSync('drizzle',join(here.project,'drizzle'),{recursive:true});
  return {...here,...cloud,base,save:more=>save({wrangler:cloud.wrangler,online:true,project:here.project,into:here.copies,...more})};
}
const stem='burodepoche-2026-12-25-110923';

test('la copie part fermée, avec un résumé sans donnée personnelle',async t=>{
  const here=await ready(t),done=await here.save();
  assert.deepEqual(done.problems,[]);
  assert.deepEqual(readdirSync(here.copies).sort(),[stem+'.json',stem+'.sql.age']);
  assert.equal(done.file,join(here.copies,stem+'.sql.age'));
  const box=readFileSync(done.file),text=readFileSync(join(here.copies,stem+'.json'),'utf8');
  assert.deepEqual(JSON.parse(text),{at,bookmark,sha256:createHash('sha256').update(box).digest('hex'),size:box.length,counts:{companies:2,records:20,bills:4,payments:4},problems:[]});
  assert.equal(rows(open(await unseal(box,here.identity))),rows(here.base));
  assert.ok(!box.includes('Cliente'));
});
test('la copie n’emporte ni session ni code, et note le point de retour avant de lire la base',async t=>{
  const here=await ready(t);
  await here.save();
  const order=here.calls.map(call=>call.split(' ').slice(1,3).join(' '));
  assert.ok(order.indexOf('time-travel info')<order.findIndex(call=>call.startsWith('export')),order.join(', '));
  for(const table of left)assert.ok(!here.calls.some(call=>call.includes('--table '+table)),table);
  // Tout est demandé à la base en ligne, jamais à celle de l'ordinateur.
  for(const call of here.calls.filter(call=>/execute|export/.test(call)))assert.match(call,/--remote/);
});
test('la base ne reste jamais en clair sur l’ordinateur, même après une panne',async t=>{
  for(const fault of [undefined,/export/,/time-travel/]){
    const here=await ready(t,undefined,{break:fault});
    if(fault)await assert.rejects(here.save(),/Panne voulue/);else await here.save();
    for(const file of here.files)assert.ok(!existsSync(dirname(file)),file);
    if(fault)assert.deepEqual(readdirSync(here.copies),[]);
  }
});
test('des données qui ne remplissent pas une base neuve ne font pas une copie',async t=>{
  // Une colonne ajoutée à la main en ligne : l'export en parle, les migrations non.
  const here=await ready(t);
  here.base.exec("ALTER TABLE records ADD COLUMN brouillon text DEFAULT 'x'");
  await assert.rejects(here.save(),/ne remplissent pas une base neuve.*brouillon/);
  assert.deepEqual(readdirSync(here.copies),[]);
  assert.ok(here.files.length===1&&!existsSync(dirname(here.files[0])));
  const other=await ready(t);
  rmSync(join(other.project,'drizzle','0001_journal.sql'));
  await assert.rejects(other.save(),/0001_journal\.sql.*pas dans ce projet/);
});
test('sans clé publique, ou vers un mauvais dossier, rien n’est lu',async t=>{
  const here=await ready(t);
  await assert.rejects(here.save({into:join(here.root,'absent')}),/n’existe pas/);
  await assert.rejects(here.save({into:here.project}),/hors du projet/);
  rmSync(join(here.project,keyFile));
  await assert.rejects(here.save(),/copie:cle/);
  assert.deepEqual(here.calls,[]);
});
test('un verrou enlevé en ligne se voit, et la copie est faite quand même',async t=>{
  for(const [sql,name] of [['DROP TRIGGER kept_delete','kept_delete'],['DROP INDEX by_account_client','by_account_client'],['CREATE TABLE brouillon (id text)','brouillon'],
    ["DROP TRIGGER kept_update;CREATE TRIGGER kept_update BEFORE UPDATE ON records WHEN 0 BEGIN SELECT 1; END",'kept_update']]){
    const here=await ready(t);
    here.base.exec(sql);
    const {problems,file}=await here.save();
    assert.equal(problems.length,1,sql);
    assert.match(problems[0],new RegExp('migrations.*'+name),sql);
    assert.ok(existsSync(file));
    assert.deepEqual(JSON.parse(readFileSync(file.replace('.sql.age','.json'),'utf8')).problems,problems);
  }
});
test('une copie qui a perdu des factures ou des règlements est signalée',async t=>{
  // L'export rend moins de lignes que la base n'en comptait juste avant.
  const here=await ready(t),{wrangler}=here;
  const {problems}=await here.save({wrangler:async(config,...args)=>{
    const answer=await wrangler(config,...args),file=args[args.indexOf('--output')+1];
    if(args[1]==='export')writeFileSync(file,readFileSync(file,'utf8').split('\n').slice(0,-1).join('\n'));
    return answer;
  }});
  assert.match(problems.join(),/incomplète/);
  // Moins qu'à la copie d'avant : la base en ligne a perdu des lignes que personne ne peut effacer.
  const next=await ready(t),note=(name,bills)=>writeFileSync(join(next.copies,name),JSON.stringify({counts:{companies:2,records:30,bills,payments:4}}));
  note('burodepoche-2026-12-24-080000.json',5);
  assert.match((await next.save()).problems.join(),/moins de factures.*2026-12-24/);
  // Une copie d'essai de la base locale ne compte pas.
  const last=await ready(t);
  writeFileSync(join(last.copies,'burodepoche-local-2026-12-24-080000.json'),JSON.stringify({counts:{companies:2,records:30,bills:50,payments:4}}));
  writeFileSync(join(last.copies,'burodepoche-2026-12-23-080000.json'),'abîmé');
  assert.deepEqual((await last.save()).problems,[]);
});
test('un compte que la nuit aurait dû effacer se voit dans la copie en ligne',async t=>{
  const here=await ready(t),close=days=>here.base.exec(`UPDATE companies SET closed=${Date.parse(at)-days*86_400_000} WHERE rowid=1`);
  // Trente jours, puis la fin du dernier jour et l'heure de la tâche : rien d'anormal avant le trente-deuxième.
  close(31.9);
  assert.deepEqual((await here.save()).problems,[]);
  close(32.1);
  const {problems}=await here.save();
  assert.equal(problems.length,1);
  assert.match(problems[0],/toujours là : 1\. .*tâche de nuit.*« Fermer un compte »/);
  // Sur l'ordinateur, aucune tâche ne tourne la nuit : ce n'est pas une panne.
  assert.deepEqual((await here.save({online:false})).problems,[]);
});
test('une copie de plus de 90 jours s’efface, et rien d’autre',async t=>{
  const old=['burodepoche-2026-09-25-110923','burodepoche-2025-12-25-000000'],kept=['burodepoche-2026-09-26-000000','burodepoche-2026-12-24-235959'];
  const others=['burodepoche-local-2025-01-01-000000.sql.age','mes-photos-2020-01-01-000000.sql.age','burodepoche-2020-01-01.sql.age','burodepoche-2020-01-01-000000.sql.age.txt','cle.txt'];
  const fill=here=>{
    for(const name of [...old,...kept]){writeFileSync(join(here.copies,name+'.sql.age'),'x');writeFileSync(join(here.copies,name+'.json'),'{}')}
    for(const name of others)writeFileSync(join(here.copies,name),'x');
  };
  const here=await ready(t);
  fill(here);
  assert.deepEqual((await here.save()).erased,[...old].sort().map(name=>name+'.sql.age'));
  assert.deepEqual(readdirSync(here.copies).sort(),[...kept,stem].flatMap(name=>[name+'.json',name+'.sql.age']).concat(others).sort());
  // Au moindre problème, tout est gardé : une vieille copie peut être la dernière bonne.
  const bad=await ready(t);
  fill(bad);
  bad.base.exec('DROP TRIGGER kept_delete');
  const {erased,problems}=await bad.save();
  assert.deepEqual([erased,problems.length],[[],1]);
  assert.equal(readdirSync(bad.copies).length,2*(old.length+kept.length+1)+others.length);
});
test('la base de l’ordinateur sert à s’entraîner, sous un autre nom',async t=>{
  const here=await ready(t),{file,bookmark:point}=await here.save({online:false});
  assert.equal(file,join(here.copies,'burodepoche-local-2026-12-25-110923.sql.age'));
  assert.equal(point,'');
  assert.ok(here.calls.length&&here.calls.every(call=>!call.includes('--remote')&&!call.includes('time-travel')));
});

// Une copie faite, puis relue dans une autre base : jetable sans nom, en ligne avec.
async function copied(t,bases={DB:emptyBase()},options){
  const here=await ready(t),{file}=await here.save(),cloud=online(bases,options);
  return {...here,file,...cloud,bases,restore:more=>restore({wrangler:cloud.wrangler,file,identity:here.identity,project:here.project,...more})};
}
// Les trois verrous des écritures comptables, et les repères de version que la base change elle-même.
const guards=['kept_delete','kept_insert','kept_update','version_agreement','version_company','version_delete','version_insert','version_joined','version_left','version_member','version_plan','version_profile','version_replan','version_update'];
const locks=sqlite=>sqlite.prepare("SELECT name FROM sqlite_master WHERE type='trigger' ORDER BY name").all().map(row=>row.name);

test('relire une copie recrée toute la base dans une base jetable',async t=>{
  const here=await copied(t),done=await here.restore();
  assert.deepEqual(done,{at,counts:{companies:2,records:20,bills:4,payments:4},problems:[],id:'',photos:0});
  assert.equal(rows(here.bases.DB),rows(here.base));
  assert.deepEqual(locks(here.bases.DB),guards);
  assert.equal(all(here.bases.DB,'sessions').length,0);
  // Ni la base en ligne, ni celle de l'ordinateur : une configuration à part, effacée ensuite avec tout le reste.
  assert.ok(here.calls.every(call=>!call.includes('--remote')));
  for(const path of [...here.configs,...here.files])assert.ok(!path.startsWith(here.project)&&!existsSync(dirname(path)),path);
});
test('la copie d’une base encore vide se relit aussi',async t=>{
  // La première copie se fait souvent avant la première entreprise.
  const here=await ready(t,deployed(openBase())),{file,problems}=await here.save(),target={DB:emptyBase()};
  assert.deepEqual(problems,[]);
  const done=await restore({wrangler:online(target).wrangler,file,identity:here.identity,project:here.project});
  assert.deepEqual([done.counts,done.problems],[{companies:0,records:0,bills:0,payments:0},[]]);
  assert.deepEqual(locks(target.DB),guards);
});
test('une mauvaise clé ou une copie abîmée s’arrête avant de toucher une base',async t=>{
  const here=await copied(t),other=await keys(t);
  await assert.rejects(here.restore({identity:other.identity}),/n’ouvre pas cette copie/);
  await assert.rejects(here.restore({file:join(here.copies,'absent.sql.age')}),/n’existe pas/);
  writeFileSync(here.file,readFileSync(here.file).subarray(0,-9));
  await assert.rejects(here.restore(),/abîmée/);
  assert.deepEqual(here.calls,[]);
});
test('restaurer en ligne demande une base neuve et vide, dans l’Union européenne',async t=>{
  const name='burodepoche-2',write=call=>/migrations|--file/.test(call);
  const far=await copied(t,{[name]:emptyBase()},{place:{[name]:null}});
  await assert.rejects(far.restore({base:name}),/Union européenne/);
  const used=await copied(t,{[name]:openBase('a')});
  await assert.rejects(used.restore({base:name}),/pas vide/);
  assert.equal(all(used.bases[name],'companies').length,1);
  const none=await copied(t,{});
  await assert.rejects(none.restore({base:name}),/Couldn't find/);
  for(const here of [far,used,none])assert.ok(!here.calls.some(write),here.calls.join());

  const here=await copied(t,{[name]:emptyBase()}),done=await here.restore({base:name});
  assert.deepEqual([done.id,done.problems],[newId,[]]);
  assert.equal(rows(here.bases[name]),rows(here.base));
  assert.deepEqual(locks(here.bases[name]),guards);
  // Chaque commande vise cette base en ligne, jamais celle du projet.
  for(const call of here.calls)assert.ok(call.includes(' '+name+' ')&&!call.includes('--local'),call);
});
test('une base restaurée qui diffère de la copie, même d’une fiche, est refusée',async t=>{
  const here=await copied(t),lossy=async(config,...args)=>{
    const file=args[args.indexOf('--file')+1];
    if(args.includes('--file'))writeFileSync(file,readFileSync(file,'utf8').split('\n').slice(0,-1).join('\n'));
    return here.wrangler(config,...args);
  };
  await assert.rejects(here.restore({wrangler:lossy}),/différente de la copie/);
  for(const file of here.files)assert.ok(!existsSync(dirname(file)));
});
test('une vieille copie revient avec ses migrations à elle',async t=>{
  const here=await copied(t),extra=join(here.project,'drizzle','9999_plus.sql');
  writeFileSync(extra,'CREATE TABLE plus (id text);');
  assert.deepEqual((await here.restore()).problems,[]);
  assert.ok(!here.bases.DB.prepare("SELECT 1 FROM sqlite_master WHERE name='plus'").get());
  const lost=await copied(t);
  rmSync(join(lost.project,'drizzle','0001_journal.sql'));
  await assert.rejects(lost.restore(),/0001_journal\.sql.*pas dans ce projet/);
  assert.deepEqual(lost.calls,[]);
});
test('une copie d’avant l’ajout d’une table se relit encore, et une base en retard se copie',async t=>{
  // La table des accords est arrivée avec la migration 0003. Une copie de la semaine d'avant ne la connaît pas.
  const before=await filled();
  before.exec("DROP TABLE bells;DROP TABLE keys;DROP TABLE prices;DROP TABLE flows;DROP TABLE links;DROP TABLE sites;DROP TABLE passes;DROP TABLE guests;DROP TABLE invites;DROP TABLE alumni;DROP TABLE changes;DROP TRIGGER version_joined;DROP TRIGGER version_left;DROP INDEX members_by_company;DROP TABLE subscriptions;DROP TABLE usage;DROP TABLE promos;DROP TRIGGER version_member;DROP TABLE events;DROP TABLE factors;ALTER TABLE members DROP COLUMN role;ALTER TABLE members DROP COLUMN rights;ALTER TABLE members DROP COLUMN name;ALTER TABLE members DROP COLUMN branch;ALTER TABLE members DROP COLUMN hourly;ALTER TABLE members DROP COLUMN since;ALTER TABLE members DROP COLUMN prefs;ALTER TABLE login_codes DROP COLUMN passed;DROP TRIGGER version_company;DROP TRIGGER version_profile;DROP TRIGGER version_insert;DROP TRIGGER version_update;DROP TRIGGER version_delete;DROP TABLE versions;DROP INDEX by_kind;DROP TABLE agreements;DELETE FROM d1_migrations WHERE name>='0003'");
  const here=await ready(t,before),{file,counts,problems}=await here.save(),target={DB:emptyBase()};
  assert.deepEqual(problems,[]);
  assert.ok(!here.calls.some(call=>call.includes('agreements')));
  const done=await restore({wrangler:online(target).wrangler,file,identity:here.identity,project:here.project});
  assert.deepEqual([done.counts,done.problems],[counts,[]]);
  assert.equal(all(target.DB,'records').length,all(before,'records').length);
  assert.equal(rows(target.DB),rows(before));
  // La même table, enlevée d'une base qui devrait l'avoir, se voit.
  const cut=await filled();
  cut.exec('DROP TABLE agreements');
  const {problems:[lost,...others]}=await (await ready(t,cut)).save();
  assert.match(lost,/migrations du projet : agreements/);assert.deepEqual(others,[]);
});
test('un fichier fermé avec la bonne clé, mais qui n’est pas une copie, est refusé',async t=>{
  const here=await copied(t);
  writeFileSync(here.file,await seal("CREATE TABLE piege (id text);",here.open));
  await assert.rejects(here.restore(),/n’est pas une copie/);
  assert.deepEqual(here.calls,[]);
});
test('une migration changée depuis la copie se voit',async t=>{
  // Une migration déjà passée ne change jamais. Si elle a perdu un verrou, la base restaurée l'aurait perdu aussi.
  const here=await copied(t),file=join(here.project,'drizzle','0001_journal.sql'),text=readFileSync(file,'utf8');
  writeFileSync(file,text.slice(0,text.lastIndexOf('CREATE TRIGGER')));
  const {problems}=await here.restore();
  assert.equal(problems.length,1);
  assert.match(problems[0],/migrations.*changé depuis cette copie.*kept_insert/);
});
test('un problème noté à la copie ou trouvé à la relecture est redit',async t=>{
  const here=await copied(t),note=here.file.replace('.sql.age','.json'),known=JSON.parse(readFileSync(note,'utf8'));
  writeFileSync(note,JSON.stringify({...known,problems:['La base ne ressemble plus aux migrations du projet : kept_delete.']}));
  assert.deepEqual((await here.restore()).problems,['La base ne ressemble plus aux migrations du projet : kept_delete.']);
  // Deux résumés échangés, ou un résumé abîmé, se voient. Sans résumé, une copie se relit quand même.
  for(const [text,expected] of [[JSON.stringify({...known,sha256:'0'.repeat(64)}),/pas le sien/],['{',/illisible/]]){
    writeFileSync(note,text);
    assert.match((await here.restore({wrangler:online({DB:emptyBase()}).wrangler})).problems.join(),expected);
  }
  rmSync(note);
  const again=online({DB:emptyBase()});
  assert.deepEqual((await here.restore({wrangler:again.wrangler})).problems,[]);
  // Un règlement changé en ligne, dans une base sans verrou : la copie le garde, et la relecture le dit.
  const real=await filled();
  real.exec("DROP TRIGGER kept_update;UPDATE records SET payload=json_set(payload,'$.amount',1) WHERE kind='payment' AND json_extract(payload,'$.seq')=2");
  const bad=await ready(t,real),{file,problems}=await bad.save();
  assert.ok(problems.some(text=>/journal des règlements.*ligne 2/.test(text)));
  rmSync(file.replace('.sql.age','.json'));
  const last=await restore({wrangler:online({DB:emptyBase()}).wrangler,file,identity:bad.identity,project:bad.project});
  assert.equal(last.problems.length,1);
  assert.match(last.problems[0],/journal des règlements.*ligne 2/);
});

// Un faux programme à la place de Wrangler : il dit ce qu'il a reçu, ou échoue comme lui.
function program(t,body){
  const {root,project}=place(t),bin=join(root,'faux.cjs'),config=join(project,'wrangler.jsonc');
  writeFileSync(bin,body);
  return {root,project,config,wrangler:launch(root,bin)};
}
test('Wrangler reçoit la configuration, et n’envoie ni statistique ni journal ailleurs',async t=>{
  const here=program(t,"console.log(JSON.stringify([process.argv.slice(2),process.cwd(),process.env.WRANGLER_SEND_METRICS,process.env.WRANGLER_LOG_PATH]))");
  assert.deepEqual(JSON.parse(await here.wrangler(here.config,'d1','info','x')),[['d1','info','x','--config',here.config],here.project,'false',join(here.root,'journal')]);
});
test('une erreur de Wrangler est dite sans couleur, sans l’adresse de l’export, et avec la marche à suivre',async t=>{
  const fail=async body=>{const {wrangler,config}=program(t,body+';process.exitCode=1');try{await wrangler(config,'d1')}catch(problem){return problem.message}assert.fail('aucune erreur')};
  const secret='https://stockage.exemple/export.sql?X-Amz-Signature=abcdef';
  const shown=await fail(`console.log('Lien : ${secret}');console.error('\\x1b[33mWARNING proxy\\x1b[0m\\n\\x1b[31m[ERROR]\\x1b[0m Lecture coupée ${secret}')`);
  assert.match(shown,/Lecture coupée/);
  assert.doesNotMatch(shown,/Signature|\x1b|WARNING/);
  assert.match(await fail("console.log(JSON.stringify({error:{text:'no such table: absente'}}))"),/no such table: absente/);
  assert.match(await fail("console.error('[ERROR] it is necessary to set a CLOUDFLARE_API_TOKEN environment variable')"),/npx wrangler login/);
  assert.match(await fail("console.log('rien de clair')"),/rien de clair/);
  // Le journal est effacé avec le dossier jetable : inutile d'y renvoyer.
  assert.equal(await fail(`console.log('Resource location: local');console.error('[ERROR] Base pleine.\\n\\n\\n🪵  Logs were written to "/tmp/x/journal/wrangler.log"\\n')`),'Wrangler s’est arrêté.\n[ERROR] Base pleine.');
});
// Un programme à part, dans un dossier choisi : son code de sortie et ce qu'il a écrit.
const tsx=import.meta.resolve('tsx');
function start(args,{cwd,meet,env}={}){
  return new Promise(done=>{
    const child=spawn(process.execPath,['--no-warnings','--import',tsx,...args],{cwd,env:{...process.env,INIT_CWD:cwd,...env}});
    let out='';
    for(const stream of [child.stdout,child.stderr])stream.setEncoding('utf8').on('data',part=>{out+=part;meet?.(out,child)});
    child.on('close',(code,signal)=>done({code,signal,out}));
  });
}
test('un arrêt demandé efface tous les dossiers en clair',{skip:process.platform==='win32'},async()=>{
  const base=pathToFileURL(resolve('scripts/offsite/base.ts')).href;
  const work=`import {inTemp} from '${base}';await inTemp(async a=>inTemp(async b=>{console.log(a+' '+b+' prêt');await new Promise(r=>setTimeout(r,20000))}))`;
  for(const signal of ['SIGINT','SIGTERM']){
    let sent=false;
    const {code,out}=await start(['--input-type=module','-e',work],{meet:(text,child)=>{if(!sent&&text.includes('prêt')){sent=true;child.kill(signal)}}});
    const folders=out.trim().split(' ').slice(0,2);
    assert.equal(code,130,out);
    for(const folder of folders)assert.ok(/burodepoche-/.test(folder)&&!existsSync(folder),folder);
  }
});
const command=(cwd,...args)=>start([resolve('scripts/copie.ts'),...args],{cwd});
test('la commande de la clé dit où elle est, sans jamais l’afficher',async t=>{
  const {project,secret}=place(t),{code,out}=await command(project,'cle','../cle-privee.txt');
  assert.equal(code,0,out);
  assert.match(readFileSync(secret,'utf8'),/^AGE-SECRET-KEY-1/m);
  assert.ok(existsSync(join(project,keyFile))&&out.includes(secret)&&out.includes(keyFile));
  assert.doesNotMatch(out,/AGE-SECRET-KEY-1/);
  const again=await command(project,'cle','../autre.txt');
  assert.equal(again.code,1);
  assert.match(again.out,/a déjà une clé/);
  assert.doesNotMatch(again.out,/ {4}at /);
});
test('une commande mal tapée donne la bonne, et ne fait rien',async t=>{
  const {project,copies}=place(t),{scripts}=JSON.parse(readFileSync('package.json','utf8'));
  for(const [args,expected] of [[[],/npm run copie </],[['faire',copies,'encore'],/npm run copie </],[['locale'],/npm run copie:locale </],[['planifier'],/npm run copie:planifier </],[['cle'],/npm run copie:cle </],
    [['relire','x.sql.age'],/npm run copie:relire <.*> </],[['restaurer','x.sql.age','y'],/npm run copie:restaurer <.*> <.*> </]]){
    const {code,out}=await command(project,...args);
    assert.equal(code,1,args.join());
    assert.match(out,expected,args.join());
    // La commande proposée existe, et ne montre pas l'avertissement de Node sur SQLite.
    assert.equal(scripts[out.match(/npm run (\S+) </)[1]],'node --disable-warning=ExperimentalWarning --import tsx scripts/copie.ts '+(args[0]??'faire'));
  }
  assert.deepEqual(readdirSync(copies),[]);
});
test('un fichier de clé introuvable est dit en français, avant de commencer',async t=>{
  const {project,copies}=place(t),{code,out}=await command(project,'relire',join(copies,'x.sql.age'),'../absente.txt');
  assert.equal(code,1);
  assert.match(out,/^Le fichier de la clé .*absente\.txt n’existe pas\.\s*$/);
});
// Deux photos rangées comme en ligne : l'image dans R2, sa fiche dans la base.
async function pictured(t,options){
  const base=await filled(),owner=base.prepare('SELECT id FROM companies ORDER BY id').get().id,photos=new Map(),ids=['11111111-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000002'];
  for(const id of ids){
    const bytes=Buffer.from('image '+id);photos.set(`photos-test/${owner}/${id}`,bytes);
    base.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) VALUES (?,?,'photo',NULL,1,?)").run(owner,'photo:'+id,JSON.stringify({kind:'photo',id:'photo:'+id,visit:id,when:'before',at,size:bytes.length,hash:createHash('sha256').update(bytes).digest('hex')}));
  }
  const here=await ready(t,base,{photos,...options});
  writeFileSync(join(here.project,'wrangler.jsonc'),'{ "r2_buckets": [\n    { "binding": "PHOTOS", "bucket_name": "photos-test", "jurisdiction": "eu" }\n  ] }');
  return {...here,owner,names:ids.map(id=>owner+'.'+id+'.jpg.age'),album:join(here.copies,'photos')};
}
test('chaque photo est copiée une seule fois, fermée, puis remise en ligne',async t=>{
  const here=await pictured(t),{photos,problems,file}=await here.save();
  assert.deepEqual([photos,problems],[{kept:2,added:2},[]]);
  assert.deepEqual(readdirSync(here.album).sort(),here.names);
  assert.ok(!readFileSync(join(here.album,here.names[0])).includes('image'));
  assert.deepEqual((await here.save()).photos,{kept:2,added:0});
  assert.equal(here.calls.filter(call=>call.startsWith('r2 object get')).length,2);assert.ok(here.calls.every(call=>!call.startsWith('r2')||call.endsWith('--remote --jurisdiction eu')));
  const read=online({DB:emptyBase()}),back={identity:here.identity,project:here.project,file};
  assert.equal((await restore({wrangler:read.wrangler,...back})).photos,2);assert.equal(read.photos.size,0,'relire ne touche à rien en ligne');
  const cloud=online({neuve:emptyBase()}),done=await restore({wrangler:cloud.wrangler,...back,base:'neuve'});
  assert.deepEqual(done.problems,[]);assert.deepEqual([...cloud.photos].sort(),[...here.photos].sort());
  // Le rangement n'est plus dans le projet : les fiches reviennent, et la commande dit que les images manquent.
  writeFileSync(join(here.project,'wrangler.jsonc'),'{}');
  assert.match((await restore({wrangler:online({neuve:emptyBase()}).wrangler,...back,base:'neuve'})).problems.join(),/photos ne sont pas remises/);
});
test('un document déposé est copié, fermé et remis comme une photo, avec son format',async t=>{
  const here=await pictured(t),bytes=Buffer.from('%PDF-1.7 attestation'),hash=createHash('sha256').update(bytes).digest('hex'),id='33333333-0000-4000-8000-000000000003',path=`photos-test/${here.owner}/${id}-${hash}`;
  const row=(id,more)=>here.base.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) VALUES (?,?,'doc',NULL,1,?)").run(here.owner,id,JSON.stringify({kind:'doc',id,rev:1,label:'Décennale',size:bytes.length,type:'pdf',hash,...more}));
  row(id);row('44444444-0000-4000-8000-000000000004',{size:0,type:'',hash:''});here.photos.set(path,bytes);
  const {photos,problems,file}=await here.save();
  assert.deepEqual([photos,problems],[{kept:3,added:3},[]],'un document sans fichier ne manque à personne');
  assert.ok(existsSync(join(here.album,here.owner+'.'+id+'-'+hash+'.pdf.age')));
  const cloud=online({neuve:emptyBase()}),done=await restore({wrangler:cloud.wrangler,project:here.project,file,identity:here.identity,base:'neuve'});
  assert.deepEqual([done.photos,done.problems],[3,[]]);assert.deepEqual(cloud.photos.get(path),bytes);
  assert.ok(cloud.calls.some(call=>/ put .*application\/pdf/.test(call)));
});
test('une photo absente ou abîmée se voit, à la copie comme à la relecture',async t=>{
  const here=await pictured(t),[first,second]=[...here.photos.keys()].sort();
  here.photos.set(second,Buffer.from('autre chose'));
  const {photos,problems,file}=await here.save();
  assert.deepEqual(photos,{kept:1,added:1});assert.match(problems.join(),/absents de leur rangement, ou abîmés : 1/);
  rmSync(join(here.album,here.names.find(name=>first.includes(name.slice(37,73)))));
  const {problems:again}=await restore({wrangler:online({DB:emptyBase()}).wrangler,file,identity:here.identity,project:here.project});
  assert.match(again.join(),/absents de la copie, ou abîmés : 2/);
});
test('deux photos échangées dans le dossier des copies ne passent pas l’une pour l’autre',async t=>{
  const here=await pictured(t),{file}=await here.save(),[one,two]=here.names.map(name=>join(here.album,name)),kept=readFileSync(one);
  writeFileSync(one,readFileSync(two));writeFileSync(two,kept);
  const {problems}=await restore({wrangler:online({DB:emptyBase()}).wrangler,file,identity:here.identity,project:here.project});
  assert.match(problems.join(),/absents de la copie, ou abîmés : 2/);
});
test('une photo effacée quitte aussi les copies, 90 jours plus tard',async t=>{
  const here=await pictured(t);await here.save();
  here.base.prepare('DELETE FROM records WHERE id=?').run('photo:'+here.names[0].slice(37,73));
  assert.deepEqual((await here.save()).erased,[]);
  const later=online({DB:here.base},{now:'2027-04-01T10:00:00Z',photos:here.photos}),{erased}=await here.save({wrangler:later.wrangler});
  assert.ok(erased.includes(here.names[0])&&!erased.includes(here.names[1]));
  assert.deepEqual(readdirSync(here.album),[here.names[1]]);
});

test('tant que la base en ligne n’existe pas, la commande le dit',async t=>{
  const {project,copies}=await keys(t);
  cpSync('wrangler.jsonc',join(project,'wrangler.jsonc'));
  // Rien ne se planifie non plus tant qu'une première copie n'a pas réussi.
  for(const action of ['faire','planifier']){
    const {code,out}=await command(project,action,copies);
    assert.equal(code,1);
    assert.match(out,/base en ligne n’existe pas encore/);
    assert.doesNotMatch(out,/crontab|C’est réglé/);
  }
  assert.deepEqual(readdirSync(copies),[]);
});
