import assert from 'node:assert/strict';
import test from 'node:test';
import {newCompany} from '../app/company.ts';
import {codeOf,domainOf} from '../app/domain.ts';
import {offers} from '../app/plans.ts';
import {newSite} from '../app/site.ts';
import {homeOf,registryOf,sweepDomains} from '../lib/domains.ts';
import {asD1} from './support/base.mjs';
import {openSite,post} from './support/site.mjs';
import {seller} from './support/shop.mjs';

// Le nom de domaine d'une entreprise : une seule ligne à poser chez son hébergeur, qui prouve aussi que le nom est à elle.
const home='https://app.arwetowa.test',firm=slug=>({...newCompany(),name:'Martin '+slug,contact:'Paul Martin',phone:'06 11 22 33 44',email:'contact@martin.fr',address:'1 rue de l’Essai\n68000 Colmar',trade:'plombier',modules:[...newCompany().modules,'site','card'],site:{...newSite(),slug,about:'Plombier depuis 2009.',zone:['Colmar']}});
// Un faux Cloudflare et un faux annuaire de noms : « lines » dit vers quoi chaque nom pointe aujourd'hui.
function registry(){const lines=new Map(),hosts=new Map();return {lines,hosts,by:'essai',target:'sites.arwetowa.test',points:async(name,to)=>lines.get(name)===to,add:async name=>{if(!hosts.has(name))hosts.set(name,'attente');return hosts.get(name)},remove:async name=>{hosts.delete(name)},all:async()=>[...hosts.keys()]}}
async function shop(){
  const mails='a@exemple.fr b@exemple.fr tech@exemple.fr',site=openSite(mails),domaine=registry();Object.assign(site,{services:{domaine}});
  const open=async(mail,slug)=>{const user=await site.enter(mail);assert.equal((await user.company(firm(slug))).status,200);const {space}=await user.read();assert.equal((await user.send({billing:{action:'seller',value:seller}},space)).status,200);
    const publish=(on=true,card=false)=>user.call('/api/site',post({action:'publish',site:on,card},{'X-App-Space':space})).then(async r=>({status:r.status,...await r.json()}));
    return {user,space,publish,ask:body=>user.call('/api/outside',post(body,{'X-App-Space':space})).then(async r=>({status:r.status,...await r.json()}))}};
  return {site,domaine,open,see:(host,path='/',method)=>site.page(path,{origin:'https://'+host,domains:home,method})};
}

test('Un nom de domaine se lit comme on l’écrit, et un nom qui ne peut pas marcher se refuse avec la raison',()=>{
  const ours='sites.arwetowa.test';for(const typed of ['www.martin-plomberie.fr',' WWW.Martin-Plomberie.fr. ','https://www.martin-plomberie.fr/contact'])assert.deepEqual(domainOf(typed,ours),{name:'www.martin-plomberie.fr',problem:''});
  assert.equal(domainOf('www.élec-azur.fr',ours).name,'www.xn--lec-azur-90a.fr');assert.match(domainOf('martin-plomberie.fr',ours).problem,/www\.martin-plomberie\.fr/);
  for(const typed of ['','martin','www.martin','192.168.1.10','www.martin..fr','localhost','a b.fr','www.'+'x'.repeat(70)+'.fr','app.arwetowa.test','x.sites.arwetowa.test'])assert.ok(domainOf(typed,ours).problem,typed);
});
test('Sans ce service, aucun nom de domaine ne se relie ni ne répond',async()=>{
  const {open,site}=await shop(),a=await open('a@exemple.fr','martin-un');await a.publish();site.services={};assert.equal((await a.ask({do:'domaine',name:'www.martin.fr'})).status,404);site.services={sms:{by:'essai'}};assert.equal((await a.ask({do:'domaine-voir'})).status,404);assert.equal(await site.page('/',{origin:'https://www.martin.fr'}),null);
});
test('L’artisan pose la ligne chez son hébergeur, vérifie, et son site répond à son nom',async()=>{
  const {open,domaine,see,site}=await shop(),a=await open('a@exemple.fr','martin-un');assert.equal((await a.ask({do:'domaine',name:'www.martin.fr'})).status,422,'le site n’est pas publié');await a.publish(false,true);assert.equal((await a.ask({do:'domaine',name:'www.martin.fr'})).status,422,'une carte seule n’a pas de nom de domaine');await a.publish(true,true);
  const first=await a.ask({do:'domaine-voir'});assert.equal(first.name,'');assert.match(first.target,/^[0-9a-f]{12}\.sites\.arwetowa\.test$/);const early=await a.ask({do:'domaine',name:'www.Martin.fr'});assert.deepEqual([early.status,early.found],[200,false]);assert.equal(domaine.hosts.size,0);assert.equal(site.sqlite.prepare('SELECT domain FROM sites').get().domain,null);assert.equal((await see('www.martin.fr')).status,404,'un nom inconnu ne montre rien');
  domaine.lines.set('www.martin.fr',first.target);const done=await a.ask({do:'domaine',name:'www.martin.fr'});assert.deepEqual([done.found,done.name,done.state],[true,'www.martin.fr','attente']);domaine.hosts.set('www.martin.fr','actif');assert.equal((await a.ask({do:'domaine-voir'})).state,'actif');
  const page=await see('www.martin.fr'),html=await page.text();assert.equal(page.status,200);assert.match(html,/Martin martin-un/);assert.ok(html.includes('<link rel="canonical" href="https://www.martin.fr/"'));assert.ok(html.includes(home+'/demande?a=martin-un'),'le formulaire reste chez nous');
  assert.ok((await (await see('app.arwetowa.test','/s/martin-un')).text()).includes('<link rel="canonical" href="https://www.martin.fr/"'),'les moteurs de recherche ne voient qu’une adresse');assert.ok((await (await see('app.arwetowa.test','/c/martin-un')).text()).includes('href="https://www.martin.fr"'),'la carte mène au nom de l’entreprise');
  const map=async()=>(await (await site.page('/sitemap.xml',{origin:home,domains:home,index:true})).text());assert.ok(!(await map()).includes('/s/martin-un'),'le plan du site ne redonne pas l’ancienne adresse');assert.ok((await (await site.page('/sitemap.xml',{origin:home,index:true})).text()).includes('/s/martin-un'));
  assert.deepEqual(site.sqlite.prepare("SELECT action FROM events WHERE action LIKE 'domain%'").all().map(e=>e.action),['domainOn']);
});
test('L’application ne s’ouvre jamais sous le nom d’un autre : tout le reste y est renvoyé chez nous',async()=>{
  const {open,domaine,see}=await shop(),a=await open('a@exemple.fr','martin-un');await a.publish();domaine.lines.set('www.martin.fr',(await a.ask({do:'domaine-voir'})).target);await a.ask({do:'domaine',name:'www.martin.fr'});
  for(const path of ['/client','/api/records','/confidentialite?x=1','/s/martin-un','/connexion']){const r=await see('www.martin.fr',path);assert.equal(r.status,302,path);assert.equal(r.headers.get('location'),home+path)}
  for(const path of ['/','/api/records','/api/public?a=martin-un&photo=x']){const sent=await see('www.martin.fr',path,'POST');assert.equal(sent?.status,302,'rien ne s’envoie à ce nom : '+path)}
  // Les photos de la galerie viennent du même nom : la page n'a le droit d'en charger nulle part ailleurs.
  assert.equal(await see('www.martin.fr','/api/public?a=martin-un&photo=x'),null);assert.match(await (await see('www.martin.fr','/robots.txt')).text(),/Disallow: \//);
  // Chez nous, rien ne change.
  for(const path of ['/','/client','/api/records'])assert.equal(await see('app.arwetowa.test',path),null,path);
});
test('Personne ne prend le nom d’un autre : la ligne posée désigne une seule entreprise',async()=>{
  const {open,domaine,see,site}=await shop(),a=await open('a@exemple.fr','martin-un'),b=await open('b@exemple.fr','voleur');await a.publish();await b.publish();const mine=(await a.ask({do:'domaine-voir'})).target,theirs=(await b.ask({do:'domaine-voir'})).target;assert.notEqual(mine,theirs);
  domaine.lines.set('www.martin.fr',mine);assert.equal((await b.ask({do:'domaine',name:'www.martin.fr'})).found,false);assert.equal((await a.ask({do:'domaine',name:'www.martin.fr'})).found,true);
  // Le vrai propriétaire change de ligne : le nom suit, et l'ancien site ne répond plus.
  domaine.lines.set('www.martin.fr',theirs);assert.equal((await b.ask({do:'domaine',name:'www.martin.fr'})).found,true);assert.match(await (await see('www.martin.fr')).text(),/Martin voleur/);assert.deepEqual(site.sqlite.prepare('SELECT slug,domain FROM sites ORDER BY slug').all().map(r=>({...r})),[{slug:'martin-un',domain:null},{slug:'voleur',domain:'www.martin.fr'}]);
});
test('Changer de nom ou le retirer libère l’ancien. Seul qui gère l’entreprise y touche, dans la bonne formule',async()=>{
  const {open,domaine,see,site}=await shop(),a=await open('a@exemple.fr','martin-un');await a.publish();const {target}=await a.ask({do:'domaine-voir'});for(const name of ['www.un.fr','www.deux.fr']){domaine.lines.set(name,target);assert.equal((await a.ask({do:'domaine',name})).found,true)}
  assert.deepEqual([...domaine.hosts.keys()],['www.deux.fr']);const gone=await see('www.un.fr');assert.equal(gone.status,404);assert.match(await gone.text(),/Cette page n’est pas en ligne/,'un visiteur n’arrive jamais sur l’application');
  await a.user.call('/api/team',post({action:'invite',email:'tech@exemple.fr',name:'Tom',role:'bureau',rights:'',branch:''},{'X-App-Space':a.space}));const tom=await site.enter('tech@exemple.fr'),{invites}=await tom.read();await tom.call('/api/team',post({action:'join',id:invites[0].id}));const his=(await tom.read()).space;assert.equal((await tom.call('/api/outside',post({do:'domaine-retrait'},{'X-App-Space':his}))).status,422);
  assert.equal((await a.ask({do:'domaine-retrait'})).status,200);assert.equal(domaine.hosts.size,0);assert.equal((await see('www.deux.fr')).status,404);assert.deepEqual(site.sqlite.prepare("SELECT action FROM events WHERE action LIKE 'domain%' ORDER BY rowid").all().map(e=>e.action),['domainOn','domainOn','domainOff']);assert.equal((await a.ask({do:'domaine-voir'})).name,'');
  site.offers={...offers,open:true};site.sqlite.prepare("INSERT INTO subscriptions (company,plan,cycle,status,since,until) SELECT id,'essentiel','month','active',0,? FROM companies LIMIT 1").run(Date.now()+30*864e5);assert.equal((await a.ask({do:'domaine',name:'www.un.fr'})).status,402);
});
test('La nuit retire chez Cloudflare les noms qu’aucun site ne porte plus',async()=>{
  const {open,domaine,site}=await shop(),a=await open('a@exemple.fr','martin-un');await a.publish();domaine.lines.set('www.martin.fr',(await a.ask({do:'domaine-voir'})).target);await a.ask({do:'domaine',name:'www.martin.fr'});await domaine.add('www.orphelin.fr');await sweepDomains(asD1(site.sqlite),domaine);assert.deepEqual([...domaine.hosts.keys()],['www.martin.fr']);
  await a.publish(false);await sweepDomains(asD1(site.sqlite),domaine);assert.equal(domaine.hosts.size,0);
});

test('Cloudflare reçoit le nom, rend son état, et l’annuaire des noms dit vers quoi il pointe',async()=>{
  const env={DOMAINES:home,DOMAINE_ZONE:'zone1',DOMAINE_JETON:'jeton',DOMAINE_CIBLE:'sites.arwetowa.test'},answers=[],sent=[],call=async(url,options={})=>{sent.push({url,method:options.method??'GET',headers:options.headers,body:options.body});const [status,body]=answers.shift();return new Response(JSON.stringify(body),{status})},one=registryOf(env,call);
  for(const DOMAINES of ['','ouverts','http://app.arwetowa.test','https://app.arwetowa.test/']){assert.equal(homeOf({DOMAINES}),undefined,DOMAINES);assert.equal(registryOf({...env,DOMAINES},call),null)}assert.deepEqual([home,'http://localhost:5173'].map(DOMAINES=>homeOf({DOMAINES})),[home,'http://localhost:5173']);assert.equal(registryOf({...env,DOMAINE_JETON:''},call),null);
  answers.push([200,{Status:0,Answer:[{name:'www.martin.fr',type:5,data:'abc.sites.arwetowa.test.'}]}],[200,{Status:3}]);assert.equal(await one.points('www.martin.fr','abc.sites.arwetowa.test'),true);assert.equal(await one.points('www.martin.fr','abc.sites.arwetowa.test'),false);assert.match(sent[0].url,/^https:\/\/cloudflare-dns\.com\/dns-query\?name=www\.martin\.fr&type=CNAME$/);assert.equal(sent[0].headers.accept,'application/dns-json');
  for(const line of [{type:5,data:'autre.exemple.fr.'},{type:16,data:'abc.sites.arwetowa.test'}]){answers.push([200,{Answer:[line]}]);assert.equal(await one.points('www.martin.fr','abc.sites.arwetowa.test'),false,line.data)}sent.splice(2,2);
  answers.push([200,{success:true,result:[]}],[201,{success:true,result:{id:'h1',status:'pending',ssl:{status:'pending_validation'}}}]);assert.equal(await one.add('www.martin.fr'),'attente');assert.equal(sent[3].method,'POST');assert.equal(sent[3].url,'https://api.cloudflare.com/client/v4/zones/zone1/custom_hostnames');assert.equal(sent[3].headers.Authorization,'Bearer jeton');assert.deepEqual(JSON.parse(sent[3].body),{hostname:'www.martin.fr',ssl:{method:'http',type:'dv',settings:{min_tls_version:'1.2'}}});
  answers.push([200,{success:true,result:[{id:'h1',hostname:'www.martin.fr',status:'active',ssl:{status:'active'}}]}]);assert.equal(await one.add('www.martin.fr'),'actif');answers.push([200,{success:true,result:[{id:'h1',hostname:'www.martin.fr',status:'active',ssl:{status:'pending_issuance'}}]}]);assert.equal(await one.add('www.martin.fr'),'attente','le certificat n’est pas prêt');answers.push([200,{success:true,result:[{id:'h1',hostname:'www.martin.fr',status:'blocked'}]}]);assert.equal(await one.add('www.martin.fr'),'erreur');
  answers.push([200,{success:true,result:[{id:'h1',hostname:'www.martin.fr'}]}],[200,{success:true}]);await one.remove('www.martin.fr');assert.equal(sent.at(-1).method,'DELETE');assert.match(sent.at(-1).url,/custom_hostnames\/h1$/);answers.push([200,{success:true,result:[]}]);await one.remove('www.parti.fr');assert.equal(sent.at(-1).method,'GET','un nom déjà parti ne se retire pas deux fois');
  answers.push([403,{success:false}]);await assert.rejects(one.add('www.martin.fr'),error=>error.message==='domaine_403');
  assert.match(await codeOf('entreprise-1'),/^[0-9a-f]{12}$/);assert.notEqual(await codeOf('entreprise-1'),await codeOf('entreprise-2'));
});
