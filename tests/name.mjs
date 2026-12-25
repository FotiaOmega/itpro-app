import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {Brand} from '../app/ui.tsx';

// Nom choisi par Guillaume le 25 décembre 2026 (D-050). ITPRO68 reste celui de son entreprise de dépannage.
const name='Burodepoche';
const files=['app','lib','db','public','worker','scripts','drizzle'].flatMap(folder=>readdirSync(folder,{recursive:true,withFileTypes:true})
  .filter(entry=>entry.isFile()&&!entry.name.endsWith('.png')).map(entry=>join(entry.parentPath,entry.name)));
const lines=[...files,'package.json','package-lock.json','wrangler.jsonc'].flatMap(file=>readFileSync(file,'utf8').split('\n').map((text,i)=>[file+':'+(i+1),text]));
const found=pattern=>lines.filter(([,text])=>pattern.test(text)).map(([place])=>place);

test('L’ancien nom ne reste nulle part dans l’application',()=>{
  assert.ok(lines.length>5000);
  assert.deepEqual(found(/itpro(?!68)/i),[]);
});

test('Le nom s’accorde dans une phrase : « de » et « que », jamais « d’ » ni « qu’ »',()=>{
  assert.ok(found(new RegExp(name)).length>20);
  assert.deepEqual(found(new RegExp('(?:qu|[cdjlmnst])[\'’]'+name,'i')),[]);
});

test('Le logo, l’onglet, l’icône installée et l’e-mail disent le même nom',()=>{
  // Le logo est écrit en deux couleurs : on lit le texte sans les balises.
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
