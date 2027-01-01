import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import ts from 'typescript';
import {LegalPage,versionOf} from '../app/LegalPage.tsx';
import {LegalLinks,legalPages} from '../app/legal-links.tsx';
import {draft,legalTexts,textsWith} from '../app/legal.ts';
import {announced} from '../app/photos.ts';
import {linkDays,spokenHours,visitDays} from '../app/portal.ts';
import {asksPerDay,asksPerPerson,relayLinkDays,reviewLinkDays,reviewYears,sponsorLinkDays} from '../app/site.ts';
import {addonDays,addonKept} from '../app/extras.ts';
import {arrivalHours,freshMinutes} from '../app/arrival.ts';
import {left} from '../scripts/offsite/archive.ts';
import {missionDays} from '../app/mission.ts';
import {dropsPerDay,shareDays} from '../app/papers.ts';
import {spotDays} from '../app/spot.ts';
import {tagDays} from '../app/warranty.ts';
import {motives,newRow} from '../app/kinds.ts';
import {clauses} from '../app/clauses.ts';
import {host,publisher} from '../app/publisher.ts';
import {Login} from '../app/Login.tsx';
import {Workspace} from '../app/ui.tsx';
import {Screens} from '../app/screens.tsx';
import {newCompany} from '../app/company.ts';
import {current} from '../app/agreement.ts';
import {arrange,newPerson,newVisit,pretty} from '../app/model.ts';
import {jobsFor,written} from '../app/pocket.ts';
import {keptDays as copyDays} from '../app/vault.ts';
import {keptDays} from '../scripts/offsite/save.ts';
import * as closing from '../app/closing.ts';
import {openSite,post} from './support/site.mjs';

const paths=['/mentions-legales','/confidentialite','/conditions','/sous-traitance'];
const page=path=>html(el(LegalPage,{path})),plain=markup=>markup.replace(/<[^>]*>/g,'\n').replaceAll('&#x27;','\'').replaceAll('&quot;','"').replaceAll('&amp;','&').replace(/[\u00a0\u202f]/g,' ');
const said=path=>plain(page(path)),everything=()=>paths.map(said).join('\n');
const settings=()=>html(el(Workspace.Provider,{value:{page:'settings',day:'2026-12-25',rows:arrange([]),company:newCompany(),agreements:[{version:current.version,at:Date.parse('2026-12-25T13:32:00Z')}],online:true}},el(Screens)));
const links=markup=>[...markup.matchAll(/<a [^>]*href="([^"]*)"/g)].map(m=>m[1]);

test('Chaque texte a sa page, son titre, sa date et un retour vers l’application',()=>{
  assert.deepEqual(legalPages.map(([path])=>path),paths);
  for(const [path,title] of legalPages){
    const markup=page(path),{updated}=legalTexts[path];
    assert.ok(existsSync(join('app',path,'page.tsx')),path);
    assert.deepEqual([...markup.matchAll(/<h1[^>]*>([^<]*)/g)].map(m=>m[1]),[title]);
    assert.match(updated,/^\d{4}-\d\d-\d\d$/);
    assert.ok(plain(markup).includes(pretty(updated)),path);
    // Le texte accepté doit pouvoir être gardé. Dans l'application installée, le navigateur n'a pas de menu pour l'imprimer.
    assert.match(markup,/<button[^>]*>(?:<svg.*?<\/svg>)?Imprimer ou enregistrer<\/button>/,path);
    // Il n'y a pas non plus de bouton « précédent ».
    assert.ok(links(markup).includes('/'),path);
    for(const other of paths)if(other!==path)assert.ok(links(markup).includes(other),path+' ne mène pas à '+other);
  }
});

test('Une nouvelle version dit à partir de quand elle vaut pour un compte déjà ouvert',()=>{
  assert.equal(versionOf({updated:'2026-12-25'}),'Version du 25 décembre 2026');
  assert.equal(versionOf({updated:'2026-12-25',from:'2026-12-25'}),'Version du 25 décembre 2026');
  assert.equal(versionOf({updated:'2027-03-01',from:'2027-04-01'}),'Version du 1er mars 2027, valable à partir du 1er avril 2027 pour un compte déjà ouvert');
  for(const path of ['/conditions','/sous-traitance'])assert.equal(legalTexts[path].from,current.from,path);
});

test('Les textes se trouvent avant la connexion et dans les réglages',()=>{
  const login=html(el(Login,{step:'email',go(){},enter:async()=>{}}));
  for(const markup of [login,settings(),html(el(LegalLinks))])for(const path of paths)assert.ok(links(markup).includes(path),path);
});

test('Ce que les textes promettent dans les réglages s’y trouve, sous le même nom',()=>{
  const screen=plain(settings());
  for(const [name,...pages] of [['Emporter mes fiches','/confidentialite','/conditions'],['Fermer mon compte','/confidentialite','/conditions']]){
    assert.ok(screen.includes(name),name);
    for(const path of pages)assert.ok(said(path).includes('« '+name+' »'),path+' ne parle pas de '+name);
  }
});

// Le contrat promet de garder l'accord : le même mot sur l'écran, dans les conditions, dans le contrat et dans la page « Confidentialité ».
test('Les textes disent comment l’accord est donné, gardé, et redemandé',()=>{
  const terms=said('/conditions'),contract=said('/sous-traitance'),privacy=said('/confidentialite');
  for(const text of [terms,contract])assert.match(text,/en cochant la case/);
  for(const text of [terms,contract,privacy])assert.match(text,/la date, l’heure et la version/);
  assert.match(terms,/redemande ton accord/);assert.match(terms,/30 jours avant/);
  assert.match(terms,/l’ancienne version reste valable/);
  assert.match(terms,/dans les réglages/);assert.match(plain(settings()),/Tu as accepté les conditions et le contrat le 25 décembre 2026 à 14:32/);
});

test('Les clauses de la Commission européenne sont mot pour mot celles du Journal officiel',()=>{
  // Empreinte calculée depuis le texte officiel de la décision (UE) 2021/915, une fois les options choisies.
  const text=clauses.flatMap(({title,body})=>[title,...body]).join('\n');
  assert.equal(createHash('sha256').update(text).digest('hex'),'9ce949e2c0ab7f746a52f1b2bc18355ba38f64b4a1bf0f25d7b78c0dda991371');
  const contract=said('/sous-traitance');
  for(const paragraph of text.split('\n'))assert.ok(contract.includes(paragraph),paragraph.slice(0,80));
  for(const annex of ['I','II','III','IV'])assert.match(contract,new RegExp('ANNEXE '+annex+'\\. '));
});

test('L’éditeur et l’hébergeur sont complets, et écrits à un seul endroit',()=>{
  const notices=said('/mentions-legales');
  // Mentions demandées par https://entreprendre.service-public.gouv.fr/vosdroits/F37351.
  for(const value of [publisher.name,'entrepreneur individuel',publisher.address,publisher.email,publisher.phone,publisher.siren,host.name,host.address,host.phone])assert.ok(notices.includes(value),value);
  const files=['app','lib','db','worker','scripts','public'].flatMap(folder=>readdirSync(folder,{recursive:true,withFileTypes:true}).filter(entry=>entry.isFile()&&!entry.name.endsWith('.png')).map(entry=>join(entry.parentPath,entry.name)));
  for(const value of [publisher.address,publisher.siren,publisher.phone,publisher.email])
    assert.deepEqual(files.filter(file=>readFileSync(file,'utf8').includes(value)),[join('app','publisher.ts')],value);
});

test('Un texte pas encore relu le dit, et rien ne peut rester entre crochets ensuite',()=>{
  const open=everything().match(/\[À [^\]]*\]/g)??[];
  if(draft)for(const path of paths)assert.match(said(path),/Brouillon/,path);
  else assert.deepEqual(open,[]);
});

test('Les cookies et les durées annoncés sont ceux du code',async()=>{
  const site=openSite('paul@exemple.fr,marie@exemple.fr'),call=site.browser(),privacy=said('/confidentialite'),contract=said('/sous-traitance'),start=Date.now();
  const words=seconds=>seconds>=86400?seconds/86400+' jours':seconds/60+' minutes';
  const answers=[await call('/api/login/code',post({email:'paul@exemple.fr'})),await call('/api/login/verify',post({code:site.mail.get('paul@exemple.fr')}))];
  const longest=Math.max(...site.sqlite.prepare('SELECT expires FROM limits').all().map(row=>row.expires-start));
  // L'espace client pose les deux siens, sur l'appareil du client.
  const boss=await site.enter('marie@exemple.fr');await boss.company({...newCompany(),name:'Essai',contact:'Paul',modules:[...newCompany().modules,'portal']});
  const {space}=await boss.read(),{row}=await (await boss.write({...newPerson(),name:'Alice',email:'alice@client.fr'},space)).json(),{token}=await (await boss.call('/api/portal',post({action:'link',client:row.id},{'X-App-Space':space}))).json(),guest=site.browser();
  answers.push(await guest('/api/client',post({action:'code',token})));answers.push(await guest('/api/client',post({action:'enter',token,code:site.letters.at(-1).text.match(/\d{4} \d{4}/)[0].replace(' ','')})));
  const cookies=answers.flatMap(answer=>answer.headers.getSetCookie()).map(line=>line.match(/^([^=]+)=.*Max-Age=(\d+)/)).filter(m=>m[2]!=='0');
  assert.equal(cookies.length,4);
  assert.deepEqual([...new Set(privacy.match(/__Host-[\w-]+/g))].sort(),cookies.map(m=>m[1]).sort());
  for(const [,name,life] of cookies){
    assert.ok(privacy.split('\n').some(line=>line.includes(name)&&line.includes(words(Number(life)))),name);
    assert.ok(contract.includes(words(Number(life))),name);
  }
  for(const text of [privacy,contract])assert.ok(text.includes(words(Math.round(longest/60_000)*60)));
  // Les deux compteurs d'une journée sont dits à l'artisan et dans le registre : fermer son compte, et la quantité de données enregistrées.
  for(const text of [privacy,readFileSync('docs/juridique/registre.md','utf8')])assert.match(text,/fermetures d[^.|]*quantité de données[^.|]*/);
  // L'espace client : le lien, l'appareil et le code de vive voix durent ce que disent la page et le registre.
  for(const text of [privacy,readFileSync('docs/juridique/registre.md','utf8')])for(const life of [linkDays+' jours',visitDays+' jours',spokenHours+' heures'])assert.ok(text.includes(life),life);
  // Copies de secours : la même durée dans les trois textes et dans le programme qui les efface.
  for(const path of ['/confidentialite','/conditions','/sous-traitance'])assert.ok(said(path).includes(keptDays+' jours'),path);
  // Fermer son compte : le même délai partout, et l'e-mail promis par la clause 10 du contrat.
  for(const path of ['/confidentialite','/conditions','/sous-traitance']){
    const text=said(path);
    assert.match(text,new RegExp('(tu as|puis) '+closing.keptDays+' jours pour','i'),path);
    assert.match(text,/la nuit suivante/i,path);
    assert.match(text,/un e-mail (te )?le confirme/i,path);
  }
  const [,tries,perAddress,perPlace]=readFileSync('lib/login.ts','utf8').match(/attempts=(\d+);[\s\S]*maxPerAddress=(\d+),maxPerPlace=(\d+)/);
  for(const rule of [tries+' essais',perAddress+' codes par adresse',perPlace+' demandes'])assert.ok(contract.includes(rule),rule);
});

test('La page « Confidentialité » dit ce que l’appareil garde pour travailler sans réseau, qui peut le lire et quand il l’efface',()=>{
  const day='2026-12-25',client=newPerson(),[job]=jobsFor(arrange([client,newVisit(day,client.id)]),day),report=written('a'.repeat(64),job,{work:'',signer:'',signature:''},true);
  // Une donnée de plus sur l'appareil change d'abord ce texte et le registre.
  assert.deepEqual(Object.keys(job).sort(),['date','id','label','minutes','name','noted','phone','place','rev','site','state','time']);
  assert.deepEqual(Object.keys(report).sort(),['at','date','id','label','name','problem','ready','rev','signature','signer','space','work']);
  const privacy=said('/confidentialite');
  assert.match(privacy,/Sur ton appareil\s+Pour travailler sans réseau, ton appareil garde tes travaux en cours, d’aujourd’hui et de demain, avec le nom, le téléphone et l’adresse de tes clients, et chaque compte rendu pas encore envoyé, avec sa signature\./);
  // La copie de toutes les fiches : choisie, chiffrée, et sa durée est celle du code.
  assert.match(privacy,new RegExp('Tu peux aussi choisir d’y garder toutes tes fiches.*rien n’est coché d’avance.*chiffrée, s’ouvre pendant '+copyDays+' jours sans réseau','s'));
  assert.match(readFileSync('docs/juridique/registre.md','utf8'),new RegExp('AES-GCM[^|]*\\|[\\s\\S]*'+copyDays+' jours'));
  assert.match(privacy,/Quelqu’un qui le trouve déverrouillé pourrait les lire, et tout s’efface quand tu t’y déconnectes\./);
});

test('Le journal de Cloudflare ne garde ni l’adresse IP des visiteurs ni les requêtes de la base',()=>{
  const {config}=ts.parseConfigFileTextToJson('wrangler.jsonc',readFileSync('wrangler.jsonc','utf8')),{logs,traces}=config.observability;
  // Par défaut, Cloudflare écrit une ligne par demande, avec l'adresse IP, pendant sept jours.
  assert.deepEqual([logs.enabled,logs.invocation_logs,traces.enabled],[true,false,false]);
});

test('Les textes suivent la typographie des écrans et ne promettent pas d’accès à vie',()=>{
  for(const path of paths){
    const markup=page(path).replace(/href="[^"]*"/g,'');
    assert.deepEqual(markup.match(/.{0,25}(?: [:;?!»%€]|« ).{0,10}/g)??[],[],path);
    assert.doesNotMatch(markup,/\]\(|undefined|\[object/,path);
  }
  assert.match(said('/conditions'),/pas un accès à vie/);
  // Les liens vers l'extérieur sont tous chiffrés.
  for(const path of paths)for(const link of links(page(path)))assert.match(link,/^(\/|https:\/\/|mailto:|tel:)/);
});

test('Les licences des logiciels livrés au navigateur sont fournies avec l’application',()=>{
  const file=readFileSync('public/licences.txt','utf8'),{dependencies}=JSON.parse(readFileSync('package.json','utf8'));
  assert.ok(links(page('/mentions-legales')).includes('/licences.txt'));
  for(const name of Object.keys(dependencies))assert.ok(file.includes('\n'+name+'\n'),name);
  assert.ok(file.split('Permission is hereby granted').length>5);
  // La licence de ical.js demande de dire où trouver son code source.
  assert.match(file,/ical\.js[\s\S]*https:\/\/github\.com\/kewisch\/ical\.js/);
  // Les modèles qui repèrent un visage ou une plaque ne viennent pas d'un paquet : leurs deux licences sont là aussi.
  assert.match(file,/OpenCV[\s\S]*Apache License[\s\S]*Intel License Agreement/);
});

test('Les textes parlent des photos le jour où leur rangement s’ouvre, pas avant',()=>{
  const {config}=ts.parseConfigFileTextToJson('wrangler.jsonc',readFileSync('wrangler.jsonc','utf8')),open=({r2_buckets=[]})=>r2_buckets.some(({binding})=>binding==='PHOTOS');
  // Ouvrir l'un sans l'autre ferait mentir les textes, ou montrerait des photos dont ils ne parlent pas.
  assert.deepEqual([open(config),open(config.env.essai)],[announced,announced],'« announced » (app/photos.ts) et « PHOTOS » (wrangler.jsonc) changent ensemble : README, « Ouvrir les photos »');
  assert.deepEqual(legalTexts,textsWith(announced));
  const [without,with_]=[false,true].map(photos=>Object.fromEntries(Object.entries(textsWith(photos)).map(([path,{intro,sections}])=>[path,JSON.stringify([intro,sections])])));
  for(const path of paths)assert.doesNotMatch(without[path],/photo/i,path);
  assert.match(with_['/confidentialite'],/photo pas encore envoyée[^"]*chiffrée/);assert.match(with_['/confidentialite'],/héberge l’application, la base et les photos/);
  assert.match(with_['/confidentialite'],/photos de ses travaux[^"]*Demandez-lui de les effacer/);
  assert.match(with_['/conditions'],/accord à ton client avant de photographier/);assert.match(with_['/conditions'],/Les photos n’y sont pas/);
  for(const text of [/Photos des travaux, sans le lieu/,/photo effacée disparaît la nuit suivante/,/base de données et des photos/])assert.match(with_['/sous-traitance'],text);
  assert.equal(with_['/mentions-legales'],without['/mentions-legales']);
});
test('Le site, les avis, le parrainage et l’entraide : les textes disent les durées et les limites du code',()=>{
  const privacy=said('/confidentialite'),contract=said('/sous-traitance'),terms=said('/conditions'),register=readFileSync('docs/juridique/registre.md','utf8').replace(/[\u00a0\u202f]/g,' ');
  assert.equal(sponsorLinkDays,365);
  for(const text of [privacy,contract,register])for(const life of ['avis vaut '+reviewLinkDays+' jours','chantier transmis vaut '+relayLinkDays+' jours','parrainage vaut un an'])assert.ok(text.includes(life),life);
  for(const text of [privacy,register])for(const part of [reviewYears+' ans',asksPerPerson+' par jour et par personne',asksPerDay+' par entreprise'])assert.ok(text.includes(part),part);
  // Ce qui est public, ce que l'artisan promet, et ce que Brevo envoie de plus.
  assert.match(privacy,/visible de tous/);assert.match(privacy,/sites? et les cartes .{0,60}aucun cookie/i);assert.match(privacy,/formulaire de demande/);assert.match(terms,/avis inventé/);assert.match(terms,/accord .{0,60}confrère|confrère.{0,60}accord/);
  assert.match(contract,/lien de parrainage/);assert.match(contract,/confrères/i);assert.ok(!/Sans l’espace client, Brevo ne reçoit/.test(contract));
});
test('L’arrivée en direct : qui voit la position, combien de temps, et ce que l’entreprise doit faire avant',()=>{
  const flat=text=>text.replace(/[\u00a0\u202f]/g,' '),said=path=>flat(JSON.stringify(textsWith(false)[path])),privacy=said('/confidentialite'),contract=said('/sous-traitance'),terms=said('/conditions'),register=flat(readFileSync('docs/juridique/registre.md','utf8')),duties=flat(readFileSync('docs/juridique/arrivee.md','utf8'));
  for(const text of [privacy,contract,register]){assert.ok(text.includes('lien d’une arrivée s’éteint quand le travail commence, ou au bout de '+arrivalHours+' heures'));assert.match(text,/cent mètres/);assert.match(text,/position efface la précédente/)}
  assert.match(privacy,/Ni ton entreprise ni ton équipe ne peuvent la lire/);assert.match(privacy,/la nuit suivante au plus tard/);assert.match(terms,/comité social et économique/);assert.match(terms,/Tu n’obliges personne/);
  for(const part of ['intérêt légitime','comité social et économique','registre','deux mois','cnil.fr'])assert.ok(duties.toLowerCase().includes(part),part);
  // La copie de secours ne prend pas les liens : aucune position n'en sort.
  assert.ok(left.includes('passes'));assert.match(contract,/n’entre dans aucune copie de secours/);
  assert.equal(freshMinutes,5);assert.match(register,/cinq minutes sans nouvelle/);
});
test('Les documents, les liens, le lieu et les litiges : les textes disent les durées et les limites du code',()=>{
  const flat=text=>text.replace(/[\u00a0\u202f]/g,' '),register=flat(readFileSync('docs/juridique/registre.md','utf8')),[shut,open]=[false,true].map(photos=>Object.fromEntries(Object.entries(textsWith(photos)).map(([path,{intro,sections}])=>[path,flat(JSON.stringify([intro,sections]))])));
  // Le lien des travaux en plus et l'étiquette d'un matériel n'ont pas besoin du rangement des fichiers.
  assert.deepEqual([addonKept,tagDays,spotDays],[365,3650,365]);
  for(const text of [shut['/confidentialite'],register]){assert.ok(text.includes('travaux en plus vaut '+addonDays+' jours, puis un an'));assert.match(text,/étiquette[^"]{0,160}dix ans/);assert.match(text,/travaux en plus[^"]{0,400}adresse (IP|internet)/);assert.match(text,new RegExp('confié[^"|]*'+missionDays+' jours après la date prévue'))}
  // Fermé, aucun texte ne parle de fichiers déposés, de lieu ni de transmission.
  for(const [path,text] of Object.entries(shut))assert.doesNotMatch(text,/lieu de l’appareil|déposer un document|document transmis/i,path);
  for(const text of [open['/confidentialite'],register]){
    assert.ok(text.includes('document transmis vaut '+shareDays+' jours'));assert.ok(text.includes(dropsPerDay+' par jour'));assert.match(text,/lieu de l’appareil[^"|]*cent mètres[^"|]*(un an|12 mois)/i);
  }
  assert.match(open['/conditions'],/préviens[^"]*lieu des photos/);assert.match(open['/sous-traitance'],/Documents déposés/);assert.match(open['/sous-traitance'],/lieu de l’appareil/i);
  // Le litige : ses données, qui les lit, et ce qu'Arwetowa ne fait pas.
  assert.match(shut['/sous-traitance'],/Litiges/);assert.match(shut['/conditions'],/ne donne aucun conseil juridique/);assert.match(register,/### Les litiges/);assert.match(register,/loi du 31 décembre 1971/);
});
test('Une page publique dit à qui signaler un contenu, et la réponse promise se tient',()=>{
  const notices=said('/mentions-legales');assert.match(notices,/Signaler un contenu/);for(const part of ['l’adresse exacte','accusé de réception','raison',publisher.email])assert.ok(notices.includes(part),part);
  assert.match(said('/conditions'),/signaler/);assert.ok(Object.keys(motives).includes('auteur'));
});
// Ces commandes se tapent à la main, sur la vraie base, quand quelqu'un signale une page ou un avis.
test('Les commandes du README, « Retirer une page ou un avis signalé », ne touchent que cette entreprise',async()=>{
  const part=readFileSync('README.md','utf8').split('\n## Retirer une page ou un avis signalé\n')[1]?.split('\n## ')[0]??'',[off,hide]=[...part.matchAll(/npx wrangler d1 execute DB --remote --command "([^"]+)"/g)].map(m=>m[1]);assert.ok(off&&hide);
  const site=openSite('a@exemple.fr b@exemple.fr');for(const [who,slug] of [['a@exemple.fr','martin'],['b@exemple.fr','durand']]){
    const me=await site.enter(who),firm={...newCompany(),name:slug,contact:'Léa',phone:'0611223344',modules:[...newCompany().modules,'site','card']};await me.company({...firm,site:{...firm.site,slug}});const {space}=await me.read();
    assert.equal((await me.call('/api/site',post({action:'publish',site:false,card:true},{'X-App-Space':space}))).status,200);
    await me.write({...newPerson(),id:'11111111-1111-4111-8111-11111111111'+(slug==='martin'?1:2),name:'Alice'},space);await me.write({...newRow('review',{clientId:'11111111-1111-4111-8111-11111111111'+(slug==='martin'?1:2),stars:1,text:'INJURE',name:'A.',date:'2026-12-01',at:'2026-12-02T10:00:00.000Z'})},space);
  }
  site.sqlite.exec(off.replaceAll('ADRESSE','martin'));assert.deepEqual(['martin','durand'].map(slug=>site.sqlite.prepare('SELECT card+site AS n FROM sites WHERE slug=?').get(slug).n),[0,1]);
  site.sqlite.exec(hide.replaceAll('ADRESSE','martin').replaceAll('NOM_AFFICHE','A.'));
  const seen=site.sqlite.prepare("SELECT s.slug,json_extract(r.payload,'$.motive') AS motive,json_extract(r.payload,'$.rev')=r.revision AS even FROM records r JOIN sites s ON s.company=r.owner WHERE r.kind='review' ORDER BY s.slug").all().map(r=>({...r}));
  assert.deepEqual(seen,[{slug:'durand',motive:'',even:1},{slug:'martin',motive:'injure',even:1}]);
});
