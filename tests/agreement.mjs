import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {asD1} from './support/base.mjs';
import {post} from './support/site.mjs';
import {bench,firm,seller,shop} from './support/shop.mjs';
import {flat,render,text} from './support/screen.mjs';
import {current,pending,versions} from '../app/agreement.ts';
import {legalTexts} from '../app/legal.ts';
import {shift} from '../app/model.ts';
import {Welcome} from '../app/Welcome.tsx';
import {agreementRequest} from '../lib/agreement-service.ts';
import {companyRequest} from '../lib/company-service.ts';
import {spaceFor} from '../lib/requests.ts';

const both=['/conditions','/sous-traitance'],company={...firm,rev:0};
const kept=sqlite=>sqlite.prepare('SELECT company,version,at FROM agreements ORDER BY company,version').all().map(row=>({...row}));
const space=async me=>(await me.read()).space;
const accept=async(me,version)=>{const r=await me.user.agree(await space(me),version);return {status:r.status,...await r.json()}};
// L'artisan avait accepté une version plus ancienne, il y a longtemps.
const older=(sqlite,at=1000)=>sqlite.prepare("UPDATE agreements SET version='2020-01-01',at=?").run(at);

test('Ouvrir son espace demande l’accord, et le garde avec sa version et l’heure du serveur',async()=>{
  const site=bench(),me=await site.enter('artisan@exemple.fr');
  // Case oubliée, accord mal formé, ou page restée ouverte pendant que les textes changeaient.
  for(const agreed of [undefined,'','2020-01-01',true,current.version+' ',[current.version],{version:current.version}]){
    const answer=await me.call('/api/company',post({company,agreed}));
    assert.equal(answer.status,422,JSON.stringify(agreed));
    if(!agreed||agreed==='2020-01-01')assert.match((await answer.json()).message,/Accepte les deux textes.*actualise la page/);
  }
  for(const table of ['companies','members','agreements'])assert.equal(site.count(table),0,table);
  const before=Date.now();
  assert.equal((await me.call('/api/company',post({company,agreed:current.version}))).status,200);
  const {agreements}=await me.read(),[{at}]=agreements;
  assert.deepEqual(agreements,[{version:current.version,at}]);
  assert.ok(Number.isInteger(at)&&at>=before&&at<=Date.now(),String(at));
});

test('Double clic ou second onglet : un seul accord, à la première heure',async()=>{
  const site=bench(),me=await site.enter('artisan@exemple.fr'),open=()=>me.call('/api/company',post({company,agreed:current.version}));
  assert.deepEqual((await Promise.all([open(),open()])).map(answer=>answer.status).sort(),[200,409]);
  assert.equal(site.count('agreements'),1);
  site.sqlite.prepare('UPDATE agreements SET at=1000').run();
  assert.equal((await open()).status,409);
  assert.deepEqual((await me.read()).agreements,[{version:current.version,at:1000}]);
});

test('Une nouvelle version s’ajoute à l’ancienne, et chacun ne voit que son accord',async()=>{
  const me=await shop(),{site}=me,next=await shop(seller,site,'voisin@exemple.fr');
  older(site.sqlite);
  const before=Date.now(),answer=await accept(me),[,{at}]=answer.agreements;
  assert.equal(answer.status,200);
  assert.deepEqual(answer.agreements,[{version:'2020-01-01',at:1000},{version:current.version,at}]);
  assert.ok(at>=before&&at<=Date.now());
  assert.deepEqual((await me.read()).agreements,answer.agreements);
  assert.deepEqual((await next.read()).agreements,[{version:'2020-01-01',at:1000}]);
  // Un second clic garde la première heure.
  site.sqlite.prepare('UPDATE agreements SET at=2000 WHERE version=?').run(current.version);
  assert.deepEqual((await accept(me)).agreements[1],{version:current.version,at:2000});
  assert.equal(site.count('agreements'),3);
});

test('Accepter demande une session, la même origine, le bon espace et la version affichée',async()=>{
  const me=await shop(),{site}=me,own=await space(me),before=(older(site.sqlite),kept(site.sqlite));
  const ask=(call,headers,body={version:current.version})=>call('/api/agreement',post(body,{'X-App-Space':own,...headers}));
  assert.equal((await ask(site.browser())).status,401);
  const {call}=me.user;
  assert.equal((await ask(call,{'Sec-Fetch-Site':'cross-site'})).status,403);
  assert.equal((await ask(call,{'X-App-Request':''})).status,403);
  assert.equal((await ask(call,{'X-App-Space':await spaceFor('autre')})).status,412);
  for(const body of [{},{version:''},{version:'2020-01-01'},{version:true},{version:current.version,at:5},{version:current.version,company:'autre'},[],null])
    assert.equal((await ask(call,{},body)).status,422,JSON.stringify(body));
  // Un compte sans entreprise n'a rien à accepter ici : son accord part avec la création.
  const lone=await site.enter('voisin@exemple.fr');
  assert.equal((await ask(lone.call)).status,412);
  assert.deepEqual(kept(site.sqlite),before);
  assert.equal((await ask(call)).status,200);
});

test('Un compte fermé n’accepte rien, même si la fermeture arrive au même instant',async()=>{
  const me=await shop(),{site:{sqlite}}=me,own=await space(me),{id}=sqlite.prepare('SELECT id FROM companies').get(),db=asD1(sqlite);
  older(sqlite);
  assert.equal((await me.user.closing(true,own)).status,200);
  assert.equal((await accept(me)).status,412);
  // Le serveur a lu un compte encore ouvert. La base, elle, sait qu'il vient de fermer.
  const asked=new Request('https://arwetowa.test/api/agreement',post({version:current.version},{'X-App-Space':own,'Sec-Fetch-Site':'same-origin'}));
  assert.equal((await agreementRequest(asked,async()=>({company:id,closed:null,role:'gerant'}),db)).status,412);
  assert.deepEqual(kept(sqlite).map(row=>row.version),['2020-01-01']);
  assert.equal((await me.user.closing(false,own)).status,200);
  assert.equal((await accept(me)).status,200);
});

test('Une base en panne n’enregistre pas un accord à moitié',async()=>{
  const site=bench(),me=await site.enter('artisan@exemple.fr'),{account}=site.sqlite.prepare('SELECT account FROM sessions').get();
  // L'écriture de l'accord échoue : l'entreprise ne doit pas exister sans lui.
  site.sqlite.exec("CREATE TRIGGER panne BEFORE INSERT ON agreements BEGIN SELECT RAISE(ABORT,'panne'); END");
  const asked=new Request('https://arwetowa.test/api/company',post({company,agreed:current.version},{'Sec-Fetch-Site':'same-origin'}));
  assert.equal((await companyRequest(asked,async()=>({account,company:null,closed:null,role:''}),site.db)).status,503);
  for(const table of ['companies','members','agreements'])assert.equal(site.count(table),0,table);
  site.sqlite.exec('DROP TRIGGER panne');
  assert.equal((await me.company(company)).status,200);
  site.sqlite.exec("CREATE TRIGGER panne BEFORE INSERT ON agreements BEGIN SELECT RAISE(ABORT,'panne'); END");
  older(site.sqlite);
  const answer=await me.agree((await me.read()).space);
  assert.equal(answer.status,503);assert.match((await answer.json()).message,/non confirmé/);
});

const first={version:'2026-12-25',from:'2026-12-25',changes:''},second={version:'2027-03-01',from:'2027-04-01',changes:'Un prestataire de plus.'},third={version:'2027-06-01',from:'2027-07-01',changes:'Un délai plus court.'};
test('Chaque nouvelle version se demande une fois, et peut attendre jusqu’à sa date',()=>{
  const ask=(given,day,list=[first,second,third])=>pending(given.map(({version})=>({version,at:1})),day,list);
  assert.equal(ask([first,second,third],'2027-08-01'),null);
  // Un compte ouvert récemment n'a accepté que la dernière.
  assert.equal(ask([third],'2027-08-01'),null);
  // L'application est revenue à un état plus ancien : elle ne connaît plus la dernière version, et ne redemande rien.
  assert.equal(ask([first,second],'2027-08-01',[first]),null);
  // Jusqu'à la veille, l'artisan peut répondre plus tard.
  assert.deepEqual(ask([first],'2027-03-31',[first,second]),{missing:[second],later:true});
  assert.deepEqual(ask([first],'2027-04-01',[first,second]),{missing:[second],later:false});
  // Une version déjà valable n'a pas été acceptée : la suivante ne redonne pas de délai.
  assert.deepEqual(ask([first],'2027-06-10'),{missing:[second,third],later:false});
  assert.deepEqual(ask([first,second],'2027-06-10'),{missing:[third],later:true});
  // Rien n'a jamais été accepté : il n'y a pas d'ancienne version à garder.
  assert.deepEqual(ask([],'2026-12-25',[first]),{missing:[first],later:false});
});

// L'empreinte des deux textes, pour chaque version. Le texte entier se retrouve dans git, à la date de la version.
const prints={'2026-12-31':'8cc12cec48a5224bb5614c4783688e268a6ac807266d1f4c043715bf1b6efbfa'};
test('Un texte ne change pas sans nouvelle version, annoncée trente jours avant',()=>{
  const now=createHash('sha256').update(JSON.stringify(both.map(path=>{const {intro,sections}=legalTexts[path];return [intro,sections]}))).digest('hex');
  assert.equal(now,prints[current.version],'Les conditions ou le contrat ont changé. La marche à suivre est dans le README, « Changer les conditions ou le contrat ». Nouvelle empreinte : '+now);
  for(const path of both)assert.equal(legalTexts[path].updated,current.version,path);
  assert.equal(current,versions.at(-1));assert.deepEqual(Object.keys(prints),versions.map(({version})=>version));
  const sound=list=>list.every(({version,from,changes},i)=>/^\d{4}-\d\d-\d\d$/.test(version)&&(i?version>list[i-1].version&&from>=shift(version,30)&&from>=list[i-1].from&&/^[A-ZÀ-Ý«].+\.$/.test(changes):from===version&&!changes));
  assert.ok(sound(versions));
  // Le contrôle voit bien un délai trop court, un changement sans explication et une date qui recule.
  assert.ok(sound([first,second,third]));
  for(const wrong of [{from:'2027-03-30'},{changes:''},{version:'2026-12-24'},{version:'1er mars'}])assert.ok(!sound([first,{...second,...wrong}]),JSON.stringify(wrong));
});

const boxes=markup=>markup.match(/<input type="checkbox"[^>]*>/g)??[];
// Les deux textes s'ouvrent à part : la saisie reste en place.
const apart=markup=>{for(const path of both)assert.match(markup,new RegExp('<a [^>]*href="'+path+'"[^>]*target="_blank"'),path)};
test('L’écran d’ouverture demande l’accord sans cocher la case à la place de l’artisan',()=>{
  const markup=flat(html(el(Welcome,{submit:async()=>''}))),[box,...others]=boxes(markup);
  assert.deepEqual(others,[]);
  assert.match(box,/ required=""/);assert.doesNotMatch(box,/ checked/);
  assert.match(text(markup),/J’accepte les conditions de la bêta et le contrat de sous-traitance/);
  apart(markup);
});

test('Une nouvelle version laisse toujours partir avec ses fiches, et attend sa date',()=>{
  const page=(missing,later,at)=>render({asked:{missing,later},at});
  const early=page([second],true,'2027-03-05'),due=page([second,third],false,'2027-06-10'),start=page([first],false,'2026-12-25');
  const buttons=markup=>[...markup.matchAll(/<button[^>]*>(?:<svg.*?<\/svg>)?([^<]*)/g)].map(m=>m[1]);
  assert.deepEqual(buttons(early),['J’accepte les deux textes','Plus tard','Emporter mes fiches','Fermer mon compte','Se déconnecter']);
  for(const markup of [due,start])assert.deepEqual(buttons(markup),['J’accepte les deux textes','Emporter mes fiches','Fermer mon compte','Se déconnecter']);
  for(const markup of [early,due,start]){assert.match(text(markup),/Deux textes à accepter/);apart(markup)}
  assert.match(text(early),/À partir du 1er avril 2027 Un prestataire de plus\./);assert.match(text(early),/D’ici là, rien ne change pour toi/);
  assert.match(text(due),/Depuis le 1er avril 2027 Un prestataire de plus\. À partir du 1er juillet 2027 Un délai plus court\./);
  // Au premier accord, aucun changement à raconter.
  assert.doesNotMatch(text(due)+text(start),/D’ici là/);assert.doesNotMatch(text(start),/chang/i);
});

test('Les réglages disent quand l’accord a été donné, et pour quelle version',()=>{
  const at=Date.parse('2027-01-31T23:30:00Z'),shown=agreements=>text(render({page:'settings',agreements}));
  assert.match(shown([{version:'2020-01-01',at:1000},{version:'2026-12-25',at}]),/accepté les conditions et le contrat le 1er février 2027 à 00:30 \(version du 25 décembre 2026\)/);
  assert.doesNotMatch(shown([]),/accepté les conditions/);
});

// La commande se tape à la main, sur la vraie base, le jour où un texte change.
test('La commande du README donne chaque compte ouvert et la dernière version acceptée',async()=>{
  const part=readFileSync('README.md','utf8').split('\n## Changer les conditions ou le contrat\n')[1]?.split('\n## ')[0]??'';
  const [list,...others]=[...part.matchAll(/npx wrangler d1 execute DB --remote --command "([^"]+)"/g)].map(found=>found[1]);
  assert.ok(list&&!others.length,'une commande');
  const me=await shop(),{site}=me,next=await shop(seller,site,'voisin@exemple.fr'),listed=()=>site.sqlite.prepare(list).all().map(row=>Object.values(row));
  older(site.sqlite);
  await accept(me);
  assert.deepEqual(listed(),[['artisan@exemple.fr',current.version],['voisin@exemple.fr','2020-01-01']]);
  await next.user.closing(true,await space(next));
  assert.deepEqual(listed(),[['artisan@exemple.fr',current.version]]);
  // Un compte qui n'a rien accepté se voit aussi.
  site.sqlite.exec('DELETE FROM agreements');
  assert.deepEqual(listed(),[['artisan@exemple.fr',null]]);
});
