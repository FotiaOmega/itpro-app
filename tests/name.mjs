import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {Brand} from '../app/ui.tsx';

// Nom choisi par Guillaume et confirmé le 30 décembre 2026, avec un w (D-078). ITPRO68 reste celui de son entreprise de dépannage.
const name='Arwetowa';
const files=['app','lib','db','public','worker','scripts','drizzle'].flatMap(folder=>readdirSync(folder,{recursive:true,withFileTypes:true})
  .filter(entry=>entry.isFile()&&!/\.(png|woff2)$/.test(entry.name)).map(entry=>join(entry.parentPath,entry.name)));
const lines=[...files,'package.json','package-lock.json','wrangler.jsonc'].flatMap(file=>readFileSync(file,'utf8').split('\n').map((text,i)=>[file+':'+(i+1),text]));
const found=pattern=>lines.filter(([,text])=>pattern.test(text)).map(([place])=>place);

test('Les anciens noms ne restent que là où un changement perdrait des données',()=>{
  assert.ok(lines.length>5000);
  assert.deepEqual(found(/itpro(?!68)/i),[]);
  // La même faute de frappe, partout : le nom prend un w, pas un v.
  assert.deepEqual(found(/arweto(?!wa)/i),[]);
  // Écrits dans une base, un fichier ou un appareil qui existe déjà : ils ne changent plus (D-078).
  const kept={
    'wrangler.jsonc':/"(database_)?name": "burodepoche(-essai)?"|« burodepoche-essai »/,
    [join('app','pocket.ts')]:/const mark='burodepoche\.'/,
    [join('app','device.ts')]:/const box='burodepoche'/,
    [join('app','activity.ts')]:/calendarMark='@burodepoche'/,
    [join('app','backup.ts')]:/const magic=encoder\.encode\('BURODEPOCHE\\x01'\)/,
    // Quelqu'un peut encore taper l'ancien nom dans la recherche de l'aide.
    [join('app','help.ts')]:/arwetowa burodepoche/,
    [join('scripts','offsite','save.ts')]:/familyOf=\(online:boolean\)=>'burodepoche-'/,
    [join('scripts','offsite','base.ts')]:/tmpdir\(\),'burodepoche-'/,
    [join('scripts','offsite','archive.ts')]:/\(\?:d’Arwetowa\|de Burodepoche\)/
  };
  const old=lines.filter(([,text])=>/burodepoche/i.test(text));
  assert.deepEqual(old.filter(([place,text])=>!kept[place.replace(/:\d+$/,'')]?.test(text)).map(([place])=>place),[]);
  assert.deepEqual(Object.keys(kept).filter(file=>!old.some(([place])=>place.startsWith(file+':'))),[],'une exception qui ne sert plus s’enlève');
});

test('Le nom s’accorde dans une phrase : « d’ » et « qu’ », jamais « de » ni « que »',()=>{
  assert.ok(found(new RegExp(name)).length>20);
  assert.deepEqual(found(new RegExp('(?<!\\p{L})(?:de|que|jusque|le|la|ce)(?: |&nbsp;)'+name,'iu')),[]);
});

test('Le logo, l’onglet, l’icône installée et l’e-mail disent le même nom',()=>{
  assert.equal(html(el(Brand)).replace(/<[^>]*>/g,''),name);
  const manifest=JSON.parse(readFileSync('public/manifest.webmanifest','utf8')),layout=readFileSync('app/layout.tsx','utf8');
  assert.deepEqual([manifest.name,manifest.short_name],[name,name]);
  assert.ok(layout.includes('title: "'+name+'"')&&layout.includes("title:'"+name+"'"));
  assert.ok(readFileSync('lib/mail.ts','utf8').includes("sender:{name:'"+name+"'"));
});

test('Deux fichiers ne se distinguent jamais par une majuscule : Windows et Mac les confondent',()=>{
  const code=['app','lib','db','worker','scripts','tests'].flatMap(folder=>readdirSync(folder,{recursive:true,withFileTypes:true})
    .filter(entry=>entry.isFile()&&/\.(tsx?|m?js)$/.test(entry.name)).map(entry=>join(entry.parentPath,entry.name)));
  assert.ok(code.length>100);
  // Un import s'écrit sans l'extension : « ./closing » doit désigner un seul fichier, même sur un disque qui ignore la casse.
  assert.deepEqual(Object.values(Object.groupBy(code,file=>file.replace(/\.[^.]+$/,'').toLowerCase())).filter(list=>list.length>1),[]);
});
