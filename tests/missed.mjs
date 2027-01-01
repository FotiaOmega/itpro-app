import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {warm} from '../app/later.tsx';
import {missedLetter} from '../app/letters.ts';
import {Reply} from '../app/MissedView.tsx';
import {missedText,reachable} from '../app/missed.ts';
import {arrange} from '../app/model.ts';
import {offers,rightsOf} from '../app/plans.ts';
import {Workspace} from '../app/ui.tsx';
import {render} from './support/screen.mjs';
import {client as someone,firm,shop} from './support/shop.mjs';
import {post} from './support/site.mjs';

// Un appel raté : un SMS prêt, que l'artisan envoie lui-même depuis son téléphone. Arwetowa ne lit pas son journal d'appels.
await warm();
const link='https://essai.itpro68.com/demande?a=martin-plomberie';

test('Le message dit qui écrit, et ne donne une adresse que si une page est en ligne',()=>{
  const plain=missedText(firm),linked=missedText(firm,link);
  assert.match(plain,/^Bonjour,/);assert.match(plain,/Martin Plomberie$/);assert.doesNotMatch(plain,/http|undefined|ici/);
  assert.ok(linked.includes(link));assert.ok(linked.startsWith(plain.slice(0,-firm.name.length).trim()),'le début ne change pas');
  // Ni offre, ni prix : une publicité demanderait d'abord l'accord de la personne.
  for(const text of [plain,linked])assert.doesNotMatch(text,/€|offre|promo|remise|gratuit/i);
});
test('Les mêmes mots existent en allemand et en anglais, avec le même lien',()=>{
  for(const tongue of ['de','en']){
    const {subject,body}=missedLetter(tongue,firm,link);
    assert.ok(body.includes(link)&&body.endsWith('Martin Plomberie')&&subject,tongue);assert.doesNotMatch(missedLetter(tongue,firm,'').body,/http|undefined|request|Anliegen/,'rien n’annonce une page absente');assert.doesNotMatch(body,/Bonjour|votre/);
  }
});
test('Le numéro doit être entier, quel que soit son pays',()=>{
  for(const ok of ['06 12 34 56 78','+49 7621 12345','0041 61 123 45 67','03.89.00.00.00'])assert.equal(reachable(ok),true,ok);
  for(const no of ['','06 12','abcdefghi','3900'])assert.equal(reachable(no),false,no);
});
test('« Ajouter » le propose à qui répond au téléphone, pas au technicien',()=>{
  const menu=role=>render({entries:[someone],panel:{type:'new'},company:firm,...(role&&{me:{id:'x',name:'Sam',role,prefs:{hidden:[],seen:0}}})});
  assert.match(menu(),/Appel raté/);assert.match(menu('bureau'),/Appel raté/);assert.doesNotMatch(menu('terrain'),/Appel raté/);
  const sheet=render({entries:[someone],panel:{type:'missed'},company:firm});
  assert.match(sheet,/Numéro qui t’a appelé/);assert.match(sheet,/Arwetowa ne lit pas ton journal d’appels/);assert.doesNotMatch(sheet,/Ouvrir un SMS/,'rien à envoyer sans numéro');
});
test('Une page que la formule ne montre plus n’est pas donnée',()=>{
  const at={slug:'martin-plomberie',site:true,card:true,published:1,mark:''},says=rights=>html(el(Workspace.Provider,{value:{rows:arrange([]),company:firm,rights,day:'2026-12-24'}},el(Reply,{at,first:'06 12 34 56 78'})));
  assert.match(says(),/demande\?a=martin-plomberie/);assert.doesNotMatch(says(),/Objet de l’e-mail/,'personne à qui écrire un e-mail');assert.match(says(rightsOf(null,0)),/demande\?a=martin-plomberie/,'la version d’essai ouvre tout');
  const over=says(rightsOf(null,0,{...offers,open:true}));assert.match(over,/Je vous rappelle/);assert.doesNotMatch(over,/demande/,'le public verrait « Cette page n’est pas en ligne »');
});
test('Celle qui répond au téléphone sait si la page est en ligne, sans pouvoir la publier',async()=>{
  const me=await shop(),{space,company}=await me.read(),web=async body=>{const r=await me.user.call('/api/site',post(body,{'X-App-Space':space}));return {status:r.status,...await r.json()}},role=name=>me.site.sqlite.prepare('UPDATE members SET role=?').run(name);
  assert.equal((await me.user.company({...company,phone:'0611223344',site:{...company.site,slug:'martin-plomberie'}},space)).status,200);const put=await web({action:'publish',site:false,card:true});assert.equal(put.status,200,put.message);
  role('bureau');const seen=await web({action:'see'});assert.deepEqual([seen.status,seen.slug,seen.card],[200,'martin-plomberie',true]);
  for(const body of [{action:'publish',site:false,card:false},{action:'publish',site:true,card:true}])assert.equal((await web(body)).status,422);
  role('terrain');assert.equal((await web({action:'see'})).status,422,'un technicien n’en a pas l’usage');
  role('gerant');assert.equal((await web({action:'see'})).card,true,'rien n’a été fermé');
});
