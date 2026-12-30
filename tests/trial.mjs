import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

// La version d'essai (« env.essai » dans wrangler.jsonc). Cloudflare ne reprend d'en haut ni la base, ni les limites, ni les clés
// obligatoires : un oubli ne se verrait qu'en ligne, par exemple une connexion sans limite de débit.
const {config}=ts.parseConfigFileTextToJson('wrangler.jsonc',readFileSync('wrangler.jsonc','utf8'));
const trial=config.env?.essai;

test('La version d’essai a les mêmes accès, les mêmes limites et les mêmes clés obligatoires que la vraie',()=>{
  assert.ok(trial,'env.essai manque dans wrangler.jsonc');
  const same=settings=>({
    bases:settings.d1_databases.map(({binding,migrations_dir})=>({binding,migrations_dir})),
    limits:settings.ratelimits.map(({name,simple})=>({name,simple})),
    keys:settings.secrets.required
  });
  assert.deepEqual(same(trial),same(config));
  // Le reste vient d'en haut : la date, les journaux sans adresse IP, l'effacement de nuit, aucune adresse « workers.dev ».
  assert.deepEqual(Object.keys(trial).sort(),['d1_databases','name','ratelimits','routes','secrets']);
  assert.deepEqual([config.workers_dev,config.preview_urls],[false,false]);
});

test('La version d’essai ne partage avec la vraie ni sa base, ni ses compteurs, ni son adresse',()=>{
  const ids=settings=>[...settings.d1_databases.flatMap(base=>[base.database_id,base.database_name]),...settings.ratelimits.map(limit=>limit.namespace_id)];
  assert.deepEqual(ids(trial).filter(id=>ids(config).includes(id)),[]);
  assert.equal(new Set(ids(trial)).size,ids(trial).length);
  assert.deepEqual(trial.routes,[{pattern:'essai.itpro68.com',custom_domain:true}]);
  assert.ok(!JSON.stringify(config.routes??[]).includes('essai.itpro68.com'));
});

test('La version d’essai garde le programme et la base qui existent déjà chez Cloudflare',()=>{
  // Sans « name », Cloudflare prendrait celui d'en haut suivi de « -essai » : un autre programme, sans clés ni adresse, et un envoi refusé.
  assert.deepEqual([trial.name,trial.d1_databases[0].database_name],['burodepoche-essai','burodepoche-essai']);
});

test('Sans rien préciser, une mise en ligne vise la vraie version, qui n’a pas encore de base : elle échoue au lieu de toucher à l’essai',()=>{
  assert.equal(config.name,'arwetowa');
  assert.match(trial.d1_databases[0].database_id,/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
  assert.doesNotMatch(trial.d1_databases[0].database_id,/^0{8}-/);
});
