import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import {chosen,optional,withSettings} from '../scripts/dev.mjs';

// La version d'essai (« env.essai » dans wrangler.jsonc). Cloudflare ne reprend d'en haut ni la base, ni les limites, ni les clés
// obligatoires : un oubli ne se verrait qu'en ligne, par exemple une connexion sans limite de débit.
const {config}=ts.parseConfigFileTextToJson('wrangler.jsonc',readFileSync('wrangler.jsonc','utf8'));
const trial=config.env?.essai;

test('La version d’essai a les mêmes accès, les mêmes limites et les mêmes clés obligatoires que la vraie',()=>{
  assert.ok(trial,'env.essai manque dans wrangler.jsonc');
  const same=settings=>({
    bases:settings.d1_databases.map(({binding,migrations_dir})=>({binding,migrations_dir})),
    limits:settings.ratelimits.map(({name,simple})=>({name,simple})),
    // Le rangement des photos, le jour où il s'ouvre : dans l'Union européenne, pour les deux.
    albums:(settings.r2_buckets??[]).map(({binding,jurisdiction})=>({binding,jurisdiction})),
    keys:settings.secrets.required
  });
  assert.deepEqual(same(trial),same(config));
  // Le reste vient d'en haut : la date, les journaux sans adresse IP, l'effacement de nuit, aucune adresse « workers.dev ».
  assert.deepEqual(Object.keys(trial).filter(key=>key!=='r2_buckets').sort(),['d1_databases','ratelimits','routes','secrets']);
  for(const {jurisdiction} of [...config.r2_buckets??[],...trial.r2_buckets??[]])assert.equal(jurisdiction,'eu');
  assert.deepEqual([config.workers_dev,config.preview_urls],[false,false]);
});

test('La version d’essai ne partage avec la vraie ni sa base, ni ses compteurs, ni ses photos, ni son adresse',()=>{
  const ids=settings=>[...settings.d1_databases.flatMap(base=>[base.database_id,base.database_name]),...settings.ratelimits.map(limit=>limit.namespace_id),...(settings.r2_buckets??[]).map(one=>one.bucket_name)];
  assert.deepEqual(ids(trial).filter(id=>ids(config).includes(id)),[]);
  assert.equal(new Set(ids(trial)).size,ids(trial).length);
  assert.deepEqual(trial.routes,[{pattern:'essai.itpro68.com',custom_domain:true}]);
  assert.ok(!JSON.stringify(config.routes??[]).includes('essai.itpro68.com'));
});

test('Sans rien préciser, une mise en ligne vise la vraie version, qui n’a pas encore de base : elle échoue au lieu de toucher à l’essai',()=>{
  assert.equal(config.name,'burodepoche');
  assert.match(trial.d1_databases[0].database_id,/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
  assert.doesNotMatch(trial.d1_databases[0].database_id,/^0{8}-/);
});

test('En local, un réglage facultatif de « .dev.vars » arrive au serveur, et rien d’autre ne change',()=>{
  // Wrangler ne lit que les clés obligatoires : les autres se perdaient sans un mot.
  const text='COMPTES_AUTORISES=a@exemple.fr\nCAISSE=simulation\r\n# ABONNEMENTS=ouverts\nPAIEMENT = "simulation"\nCAISSE_STRIPE_CLE=\nINCONNU=1\n',extra=chosen(text);assert.deepEqual(extra,{CAISSE:'simulation',PAIEMENT:'simulation'});
  const made=JSON.parse(withSettings(readFileSync('wrangler.jsonc','utf8'),extra,'/projet'));assert.deepEqual(made.vars,{...config.vars,...extra});assert.equal(made.main.replaceAll('\\','/'),'/projet/worker/index.ts');assert.equal(made.env,undefined);
  for(const key of ['d1_databases','ratelimits','secrets','triggers','compatibility_date','compatibility_flags','observability'])assert.deepEqual(made[key],config[key],key);
  // Un réglage facultatif ajouté plus tard doit passer aussi. Le rangement des photos n'est pas un réglage.
  const named=[...readFileSync('app/env.d.ts','utf8').matchAll(/^ {4}([A-Z_]+)\?: string/gm)].map(m=>m[1]).filter(name=>!config.vars?.[name]&&name!=='REFERENCEMENT');assert.deepEqual(named.filter(name=>!optional.includes(name)),[]);assert.ok(named.includes('CAISSE'));
});
