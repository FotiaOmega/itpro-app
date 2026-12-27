import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as el} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {privacyHeaders,protectPage,respond} from '../lib/private-response.ts';

const response=(type,status=200,more={})=>new Response(status===204||status>=300&&status<400?null:'corps',{status,headers:{...(type?{'content-type':type}:{}),...more}});

test('La protection des pages conserve la politique déjà posée par le moteur de rendu',()=>{
  const original="base-uri 'none'";
  const h=protectPage(response('text/html',200,{'Content-Security-Policy':original})).headers;
  assert.ok(h.get('content-security-policy').includes(original));
  assert.ok(h.get('content-security-policy').includes("frame-ancestors 'none'"));
  assert.equal(privacyHeaders(true).get('content-security-policy'),"default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
});
function closed(r,label){
  assert.equal(r.headers.get('x-frame-options'),'DENY',label);
  assert.equal(r.headers.get('cache-control'),'private, no-store, max-age=0',label);
  assert.equal(r.headers.get('x-content-type-options'),'nosniff',label);
  assert.equal(r.headers.get('referrer-policy'),'same-origin',label);
  assert.match(r.headers.get('x-robots-tag'),/noindex/,label);
  // Une fois venu en HTTPS, le navigateur ne repasse plus par une connexion ouverte, pendant un an.
  assert.equal(r.headers.get('strict-transport-security'),'max-age=31536000',label);
}

test('Chaque page a son propre nonce, transmis à Vinext, indépendant des en-têtes du visiteur',async()=>{
  const key='content-security-policy',report=key+'-report-only',incoming="script-src 'nonce-visiteur'";
  const request=new Request('https://manager.test/',{headers:{[key]:incoming,[report]:incoming}});
  const nonces=new Set();
  for(let i=0;i<2;i++){
    let internal;
    const page=await respond(request,async input=>{
      internal=input.headers.get(key);
      assert.equal(input.headers.has(report),false);
      return response('text/html');
    });
    const policy=page.headers.get(key);
    assert.equal(policy,internal);
    assert.equal(page.headers.get('x-frame-options'),'DENY');
    assert.doesNotMatch(policy,/visiteur|unsafe-eval/);
    const nonce=policy.match(/script-src 'self' 'nonce-([A-Za-z0-9+/]{24})' https:\/\/challenges\.cloudflare\.com;/)?.[1];
    assert.ok(nonce);
    nonces.add(nonce);
    for(const rule of ["default-src 'self'","img-src 'self' data: blob:","worker-src 'self'","manifest-src 'self'",
      "connect-src 'self' https://challenges.cloudflare.com","frame-src https://challenges.cloudflare.com",
      "frame-ancestors 'none'","script-src-attr 'none'"])assert.ok(policy.split('; ').includes(rule),rule);
  }
  assert.equal(nonces.size,2);
  assert.equal(request.headers.get(key),incoming);
});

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
