import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readdirSync,readFileSync} from 'node:fs';

// Cloudflare refuse de tirer un nombre au hasard pendant le chargement du programme : la page répondrait « erreur 500 » à tout le monde.
// Un identifiant créé en haut d'un fichier suffit. Les autres tests ne le voient pas, l'essai de la version construite, si.
test('Aucun fichier ne tire un nombre au hasard en se chargeant',()=>{
  const files=['app','lib','worker'].flatMap(dir=>readdirSync(dir).filter(f=>/\.(ts|tsx)$/.test(f)&&!/^(layout|private-response)\./.test(f)&&f!=='index.ts').map(f=>'../'+dir+'/'+f));
  const script=`const no=name=>()=>{throw Error('interdit pendant le chargement : '+name)};
    crypto.randomUUID=no('randomUUID');crypto.getRandomValues=no('getRandomValues');Math.random=no('Math.random');
    const found=[];for(const f of ${JSON.stringify(files)}){try{await import(new URL(f,${JSON.stringify(import.meta.url)}))}catch(e){if(/interdit/.test(e.message))found.push(f+' : '+e.message)}}
    console.log(JSON.stringify(found));process.exit(0);`;
  assert.deepEqual(JSON.parse(execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',script],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim().split('\n').at(-1)),[]);
});
// Ce qui part dès l'ouverture : les imports directs, de proche en proche depuis la page. Un écran que « later() » charge à la demande n'a rien à y faire.
// Une seule fonction prise dans son fichier suffit à le faire partir, avec tous ceux dont il se sert : c'est arrivé, et l'ouverture pesait moitié plus.
test('Un écran chargé à la demande ne part pas dès l’ouverture',()=>{
  const names=readdirSync('app').filter(f=>/\.tsx?$/.test(f)),text=new Map(names.map(f=>[f,readFileSync('app/'+f,'utf8')])),fileOf=name=>[name+'.ts',name+'.tsx'].find(f=>text.has(f));
  const loaded=new Set(['page.tsx']);
  for(const file of loaded)for(const [,given,name] of text.get(file).matchAll(/^(?:import|export)\s+(?!type\b)([^'"]*?\bfrom\s*)?'\.\/([\w-]+)'/gm)){
    // « import {type A,type B} » ne charge rien.
    const list=given?.match(/^\{([^}]*)\}/)?.[1],found=fileOf(name);
    if(found&&!(list&&list.split(',').every(one=>/^\s*(type\s|$)/.test(one))))loaded.add(found);
  }
  assert.ok(loaded.size>50&&loaded.has('screens.tsx')&&loaded.has('dialogs.tsx'),'le parcours suit les imports');
  const asked=new Set([...text.values()].flatMap(code=>[...code.matchAll(/import\('\.\/([\w-]+)'\)/g)].map(([,name])=>fileOf(name))));
  assert.ok(asked.size>25);
  // « Proposer un texte » et « Envoyer un SMS » sont dans les formulaires de l'ouverture.
  assert.deepEqual([...asked].filter(file=>loaded.has(file)),['OutsideView.tsx']);
});
