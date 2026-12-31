import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readdirSync} from 'node:fs';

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
