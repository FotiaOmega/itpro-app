import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {robotGuard} from '../lib/turnstile.ts';
import {CheckFailed,openCheck} from '../app/human.ts';

const keys={TURNSTILE_CLE_SITE:'0x4AAAcleDuSite',TURNSTILE_CLE_SECRETE:'0x4AAAcleSecrete'};
const trial={TURNSTILE_CLE_SITE:'1x00000000000000000000AA',TURNSTILE_CLE_SECRETE:'1x0000000000000000000000000000000AA'};
const home='https://app.exemple.fr/api/login/code',ask=url=>new Request(url,{method:'POST'});
const answer=data=>async()=>Response.json(data);
const passed={success:true,action:'connexion',hostname:'app.exemple.fr','error-codes':[]};

test('Le serveur fait vérifier le jeton par Cloudflare, sans envoyer l’adresse internet du visiteur',async t=>{
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{calls.push({url,...options});return Response.json(passed)});
  const guard=robotGuard(keys,false);
  assert.equal(guard.site,keys.TURNSTILE_CLE_SITE);
  assert.equal(await guard.human('jeton',ask(home)),true);
  const [{url,method,body,signal}]=calls;
  // Une vérification qui ne répond pas ne bloque pas la connexion sans fin.
  assert.ok(signal instanceof AbortSignal);
  assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');assert.equal(method,'POST');
  assert.deepEqual(JSON.parse(body),{secret:keys.TURNSTILE_CLE_SECRETE,response:'jeton'});
});

test('Un jeton refusé, ou obtenu ailleurs que sur cet écran, ne passe pas',async t=>{
  const hook=t.mock.method(globalThis,'fetch',answer(passed)),guard=robotGuard(keys,false);
  for(const data of [{success:false,'error-codes':['timeout-or-duplicate']},{...passed,success:'true'},{...passed,action:'contact'},{...passed,action:undefined},{...passed,hostname:'autre.fr'},{}]){
    hook.mock.mockImplementation(answer(data));
    assert.equal(await guard.human('jeton',ask(home)),false,JSON.stringify(data));
  }
  // Un jeton absent ou trop long ne dérange même pas Cloudflare.
  const before=hook.mock.callCount();
  for(const token of [undefined,null,'',42,['jeton'],'x'.repeat(2049)])assert.equal(await guard.human(token,ask(home)),false);
  assert.equal(hook.mock.callCount(),before);
});

test('Cloudflare en panne : la vérification échoue, elle ne laisse pas passer',async t=>{
  const hook=t.mock.method(globalThis,'fetch',async()=>{throw new TypeError('réseau')}),guard=robotGuard(keys,false);
  await assert.rejects(guard.human('jeton',ask(home)));
  hook.mock.mockImplementation(async()=>new Response('<html>',{status:502}));
  await assert.rejects(guard.human('jeton',ask(home)));
});

test('En ligne, il faut deux vraies clés : ni oubli, ni clés d’essai publiques',async t=>{
  t.mock.method(globalThis,'fetch',answer({success:true,hostname:'example.com',metadata:{result_with_testing_key:true}}));
  for(const env of [{},{TURNSTILE_CLE_SITE:keys.TURNSTILE_CLE_SITE},{TURNSTILE_CLE_SECRETE:keys.TURNSTILE_CLE_SECRETE},{TURNSTILE_CLE_SITE:'',TURNSTILE_CLE_SECRETE:''},
    trial,{...keys,TURNSTILE_CLE_SECRETE:trial.TURNSTILE_CLE_SECRETE},{...keys,TURNSTILE_CLE_SITE:'3x00000000000000000000FF'}])
    assert.equal(robotGuard(env,false),null,JSON.stringify(env));
  // Sur l'ordinateur de développement : rien à créer, et les clés d'essai servent à voir l'écran.
  const open=robotGuard({},true);
  assert.equal(open.site,'');assert.equal(await open.human(undefined,ask('http://localhost:5173/api/login/code')),true);
  const tried=robotGuard(trial,true);
  assert.equal(tried.site,trial.TURNSTILE_CLE_SITE);
  assert.equal(await tried.human('XXXX.DUMMY.TOKEN.XXXX',ask('http://localhost:5173/api/login/code')),true);
  assert.equal(await tried.human('',ask('http://localhost:5173/api/login/code')),false);
});

test('Le déploiement est refusé tant qu’il manque une clé',()=>{
  const {secrets}=JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url),'utf8').replace(/^\s*\/\/.*$/gm,''));
  for(const name of ['COMPTES_AUTORISES','BREVO_API_KEY','EMAIL_EXPEDITEUR',...Object.keys(keys)])assert.ok(secrets.required.includes(name),name);
});

// Un faux Turnstile : la page charge le script, dessine la vérification, puis reçoit un jeton ou une erreur.
function page(t,{site='cle',script='ouvert',width=354,status=200}={}){
  const calls=[],tags=[],place={clientWidth:width};
  const widget={render(where,options){calls.push(['render',where===place]);widget.options=options;return 'w1'},reset:id=>calls.push(['reset',id]),remove:id=>calls.push(['remove',id])};
  t.mock.method(globalThis,'fetch',async(url,options)=>{calls.push(['fetch',url,options?.method??'GET']);return Response.json({site},{status})});
  globalThis.window={};
  globalThis.document={createElement:()=>({remove(){calls.push(['retiré'])}}),head:{appendChild(tag){
    tags.push(tag);
    queueMicrotask(()=>{if(script==='bloqué')tag.onerror();else{if(script==='ouvert')globalThis.window.turnstile=widget;tag.onload()}});
  }}};
  t.after(()=>{delete globalThis.window;delete globalThis.document});
  return {calls,tags,place,widget,unblock(){script='ouvert'}};
}
const soon=()=>new Promise(next=>setImmediate(next));

test('Sans clé, l’écran de connexion ne charge rien chez Cloudflare',async t=>{
  const {tags,calls,place}=page(t,{site:''});
  assert.equal(await openCheck(place),null);
  assert.deepEqual(calls,[['fetch','/api/login/code','GET']]);assert.equal(tags.length,0);
});

test('Un serveur en panne n’est pas pris pour une absence de vérification',async t=>{
  const {place,tags}=page(t,{status:500});
  await assert.rejects(openCheck(place),problem=>!(problem instanceof CheckFailed));
  assert.equal(tags.length,0);
});

for(const script of ['bloqué','vide'])test('Script '+script+' : l’écran le signale, et l’essai suivant le recharge',async t=>{
  const {tags,place,unblock}=page(t,{script});
  await assert.rejects(openCheck(place),CheckFailed);
  unblock();
  assert.ok(await openCheck(place));
  assert.equal(tags.length,2);
  assert.match(tags[1].src,/^https:\/\/challenges\.cloudflare\.com\/turnstile\/v0\/api\.js\?render=explicit$/);
});

test('Deux ouvertures de suite ne chargent le script qu’une fois',async t=>{
  const {tags,place}=page(t);
  await Promise.all([openCheck(place),openCheck(place)]);
  await openCheck(place);
  assert.equal(tags.length,1);
});

test('L’envoi attend le jeton, et chaque envoi en demande un nouveau',async t=>{
  const {calls,place,widget}=page(t),check=await openCheck(place);
  assert.deepEqual(calls.at(-1),['render',true]);
  const {sitekey,action,language,appearance}=widget.options;
  assert.deepEqual({sitekey,action,language,appearance},{sitekey:'cle',action:'connexion',language:'fr',appearance:'interaction-only'});
  let token='';
  const waiting=check.token().then(value=>{token=value});
  await soon();assert.equal(token,'');
  widget.options.callback('jeton 1');await waiting;assert.equal(token,'jeton 1');
  check.renew();assert.deepEqual(calls.at(-1),['reset','w1']);
  const second=check.token();
  widget.options.callback('jeton 2');assert.equal(await second,'jeton 2');
  // Un jeton périmé n'est pas envoyé : la vérification suivante le remplace.
  widget.options['expired-callback']();
  const third=check.token();
  widget.options.callback('jeton 3');assert.equal(await third,'jeton 3');
  check.close();assert.deepEqual(calls.at(-1),['remove','w1']);
});

test('La case à cocher tient dans la largeur, et l’écran sait quand il faut la cocher',async t=>{
  for(const [width,size] of [[354,'flexible'],[300,'flexible'],[299,'compact'],[222,'compact']]){
    const {place,widget}=page(t,{width}),asked=[];
    await openCheck(place,needed=>asked.push(needed));
    assert.equal(widget.options.size,size,String(width));
    widget.options['before-interactive-callback']();widget.options['after-interactive-callback']();
    assert.deepEqual(asked,[true,false]);
    t.mock.restoreAll();
  }
});

test('Une vérification ratée libère tout de suite le bouton, et l’essai suivant repart de zéro',async t=>{
  const {place,widget}=page(t),check=await openCheck(place);
  let problem;
  check.token().catch(error=>{problem=error});
  // Une réponse vraie évite un avertissement de Turnstile dans la console.
  assert.equal(widget.options['error-callback']('300010'),true);
  await soon();assert.ok(problem instanceof CheckFailed);
  const again=check.token();
  widget.options.callback('jeton');assert.equal(await again,'jeton');
});

test('Une vérification sans réponse s’arrête après une minute, comptée à chaque envoi',async t=>{
  const {place,widget}=page(t),check=await openCheck(place);
  t.mock.timers.enable({apis:['setTimeout']});
  const first=check.token();
  t.mock.timers.tick(50_000);
  widget.options.callback('jeton');assert.equal(await first,'jeton');
  check.renew();
  let late=false;
  const second=assert.rejects(check.token().catch(problem=>{late=true;throw problem}),CheckFailed);
  t.mock.timers.tick(50_000);
  await Promise.resolve();await Promise.resolve();assert.equal(late,false);
  t.mock.timers.tick(10_000);
  await second;
});
