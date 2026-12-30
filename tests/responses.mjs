import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as el} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {privacyHeaders,protectPage,respond} from '../lib/private-response.ts';

const response=(type,status=200,more={})=>new Response(status===204||status>=300&&status<400?null:'corps',{status,headers:{...(type?{'content-type':type}:{}),...more}});
function closed(r,label){
  assert.equal(r.headers.get('cache-control'),'private, no-store, max-age=0',label);
  assert.equal(r.headers.get('x-content-type-options'),'nosniff',label);
  assert.equal(r.headers.get('referrer-policy'),'same-origin',label);
  assert.match(r.headers.get('x-robots-tag'),/noindex/,label);
  // Une fois venu en HTTPS, le navigateur ne repasse plus par une connexion ouverte, pendant un an.
  assert.equal(r.headers.get('strict-transport-security'),'max-age=31536000',label);
}

test('Toute réponse dynamique non HTML est privée et sans cache',async()=>{
  // Données de navigation, redirections, refus de méthode, fichier absent, adresse mal formée.
  for(const [type,status,more] of [['text/x-component',200,{'cache-control':'public, max-age=60'}],['text/x-component',404],['',307,{location:'/?_rsc'}],['',302,{location:'/x.png'}],['',204,{allow:'GET'}],
    ['',405],['text/plain;charset=UTF-8',404],['text/plain',400],['text/css',404],['application/json',200],['application/octet-stream',200]]){
    const before=response(type,status,more),after=protectPage(before),label=type+' '+status;
    closed(after,label);
    assert.equal(after.status,status);
    assert.equal(after.headers.get('location'),more?.location??null);
    assert.equal(after.headers.get('allow'),more?.allow??null);
    assert.equal(await after.text(),before.body===null?'':'corps');
  }
});

test('La politique de contenu d’une réponse d’API reste unique et les cookies sont conservés',()=>{
  const api=protectPage(Response.json({},{headers:privacyHeaders(true)}));
  assert.equal(api.headers.get('content-security-policy'),privacyHeaders(true).get('content-security-policy'));
  const headers=new Headers({location:'/'});headers.append('set-cookie','a=1');headers.append('set-cookie','b=2');
  assert.deepEqual(protectPage(new Response(null,{status:307,headers})).headers.getSetCookie(),['a=1','b=2']);
});

test('Les fichiers publics du build gardent leur cache',()=>{
  for(const type of ['text/css','text/javascript;charset=utf-8','application/javascript','image/svg+xml','image/png','font/woff2','application/manifest+json','application/wasm']){
    const file=response(type,200,{'cache-control':'public, max-age=31536000, immutable'});
    assert.equal(protectPage(file),file,type);
  }
  const unchanged=response('',304);
  assert.equal(protectPage(unchanged),unchanged);
});

test('Une panne du rendu répond en français, sans cache ni détail technique',async()=>{
  const {respond}=await import('../lib/private-response.ts');
  const report=console.error,logs=[];
  console.error=(...x)=>logs.push(x.join(' '));
  try{
    const fail=()=>{throw Error('client Camille Durand')};
    const page=await respond(new Request('https://manager.test/'),async()=>fail());
    assert.equal(page.status,500);closed(page,'page');
    assert.match(page.headers.get('content-type'),/^text\/html/);
    assert.match(page.headers.get('content-security-policy'),/object-src 'none'/);
    const html=await page.text();
    assert.match(html,/^<!doctype html><html lang="fr">/i);assert.match(html,/<h1>/);assert.match(html,/href="\/"/);
    const api=await respond(new Request('https://manager.test/api/records'),fail);
    assert.equal(api.status,500);closed(api,'api');
    assert.match((await api.json()).message,/indisponible/);
    assert.doesNotMatch(html+logs.join(),/Camille/);
    assert.equal(logs.length,2);
    // Sans panne, la réponse passe par la même protection.
    closed(await respond(new Request('https://manager.test/'),async()=>response('text/x-component')),'normal');
  }finally{console.error=report}
});

test('Les pages 404 et 500 sont en français, ramènent à l’accueil et ne montrent aucun détail',async()=>{
  const load=async name=>(await import('../app/'+name+'.tsx')).default;
  const error=Object.assign(Error('client Camille Durand'),{digest:'123456'});
  const missing=renderToStaticMarkup(el(await load('not-found')));
  assert.match(missing,/<h1>Page introuvable<\/h1>/);assert.match(missing,/href="\/"/);
  const broken=renderToStaticMarkup(el(await load('error'),{error,reset(){}}));
  const total=renderToStaticMarkup(el(await load('global-error'),{error,reset(){}}));
  assert.match(total,/^<html lang="fr">/);assert.match(total,/<title>/);
  for(const html of [broken,total]){
    assert.match(html,/<h1>Affichage interrompu<\/h1>/);
    assert.match(html,/role="alert"/);assert.match(html,/<button[^>]*>.*Réessayer/);assert.match(html,/href="\/"/);
    assert.doesNotMatch(html,/Camille|123456/);
  }
});

test('Une page n’exécute que les scripts de l’application, avec un numéro neuf à chaque réponse',async()=>{
  const seen=[],marked=[];
  const open=async(path='/',more={})=>{
    const answer=await respond(new Request('https://site.exemple'+path,more),async request=>{seen.push(request.headers.get('content-security-policy'));return response('text/html')},(page,nonce)=>{marked.push(nonce);return page});
    return answer.headers.get('content-security-policy');
  };
  const first=await open(),second=await open(),nonce=policy=>policy.match(/'nonce-([A-Za-z0-9+/=]+)'/)?.[1];
  assert.deepEqual(marked,[nonce(first),nonce(second)],'les scripts de la page portent le numéro de sa réponse');
  assert.notEqual(nonce(first),nonce(second));
  assert.ok(atob(nonce(first)).length>=16);
  const rule=Object.fromEntries(first.split('; ').map(line=>[line.split(' ')[0],line.split(' ').slice(1)]));
  assert.deepEqual(rule['default-src'],["'self'"]);
  // Turnstile est le seul programme venu d'ailleurs, et la seule fenêtre dans la page.
  assert.deepEqual(rule['script-src'],["'self'","'nonce-"+nonce(first)+"'",'https://challenges.cloudflare.com']);
  assert.deepEqual(rule['frame-src'],['https://challenges.cloudflare.com']);
  assert.deepEqual(rule['connect-src'],["'self'"],'aucune fiche ne peut partir vers un autre site');
  assert.deepEqual([rule['object-src'],rule['frame-ancestors'],rule['base-uri'],rule['form-action']],[["'none'"],["'none'"],["'self'"],["'self'"]]);
  // Une règle envoyée par le navigateur ne choisit pas le numéro.
  assert.ok(!(await open('/',{headers:{'content-security-policy':"script-src 'nonce-connu'"}})).includes('connu'));
  // Le rendu n'en reçoit jamais : il refabriquerait la page à chaque visite, au lieu de rendre celle qui est prête.
  assert.deepEqual(seen,[null,null,null]);
});

test('Une demande à l’API arrive telle quelle au service',async()=>{
  const request=new Request('https://site.exemple/api/records',{method:'POST',body:'{}'});
  await respond(request,async got=>{assert.equal(got,request);return Response.json({},{headers:privacyHeaders(true)})},()=>assert.fail('rien à marquer dans une donnée'));
});
