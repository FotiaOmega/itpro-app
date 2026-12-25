import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {openSite} from './support/site.mjs';
import {readSpace,send,SessionChanged} from '../app/session.ts';
import {newCompany} from '../app/company.ts';
import {current} from '../app/agreement.ts';
import {Login} from '../app/Login.tsx';
import {CompanyForm} from '../app/CompanyForm.tsx';

const paul='paul@exemple.fr';
const opens=step=>error=>error instanceof SessionChanged&&error.step===step;
// Les fonctions de la page parlent au vrai serveur, par un navigateur simulé.
function tab(t,site){t.mock.method(globalThis,'fetch',site.browser())}

test('Parcours complet : adresse, code, entreprise, espace ouvert, puis déconnexion',async t=>{
  const site=openSite(paul);tab(t,site);
  await assert.rejects(readSpace('',false),opens('email'));
  assert.equal((await send('/api/login/code',{email:' Paul@exemple.fr'})).ok,true);
  // Le téléphone recharge souvent la page pendant la lecture de l'e-mail : la saisie du code revient.
  await assert.rejects(readSpace('',false),opens('code'));
  const code=site.mail.get(paul),wrong=code==='00000000'?'11111111':'00000000';
  const refused=await send('/api/login/verify',{code:wrong});
  assert.equal(refused.ok,false);assert.match(refused.data.message,/Code incorrect/);
  assert.equal((await send('/api/login/verify',{code})).ok,true);
  await assert.rejects(readSpace('',false),opens('company'));
  assert.equal((await send('/api/company',{company:{...newCompany(),name:'Dupont Électricité',contact:'Paul Dupont'},agreed:current.version})).ok,true);
  const opened=await readSpace('',false);
  assert.equal(opened.company.name,'Dupont Électricité');assert.deepEqual(opened.rows,[]);
  assert.equal((await send('/api/company',{company:{...opened.company,phone:'0389000000'}},opened.space)).ok,true);
  assert.equal((await readSpace(opened.space,false)).company.phone,'0389000000');
  assert.equal((await send('/api/logout',{})).ok,true);
  await assert.rejects(readSpace(opened.space,true),opens('email'));
});

test('Un autre compte ouvert dans le même navigateur : la page repart de zéro',async t=>{
  const site=openSite(paul+' lea@exemple.fr');tab(t,site);
  const enter=async email=>{
    await send('/api/login/code',{email});await send('/api/login/verify',{code:site.mail.get(email)});
    await send('/api/company',{company:{...newCompany(),name:email,contact:email},agreed:current.version});
    return (await readSpace('',false)).space;
  };
  const old=await enter(paul);await send('/api/logout',{});await enter('lea@exemple.fr');
  await assert.rejects(readSpace(old,true),opens('reload'));
});

test('Une panne ne déconnecte personne',async t=>{
  for(const [status,body] of [[503,{message:'La lecture des données a échoué.'}],[409,{}],[200,{}]]){
    t.mock.method(globalThis,'fetch',async()=>Response.json(body,{status}));
    await assert.rejects(readSpace('',false),error=>!(error instanceof SessionChanged),String(status));
  }
  const page=async()=>new Response('<html>',{status:502});
  t.mock.method(globalThis,'fetch',page);
  const answer=await send('/api/logout',{});
  assert.equal(answer.ok,false);assert.equal(answer.data.message,undefined);
});

test('Le téléphone propose l’adresse enregistrée, puis le code reçu',()=>{
  const view=step=>html(el(Login,{step,go(){},enter:async()=>{}}));
  assert.match(view('email'),/<input[^>]*type="email"[^>]*autoComplete="email"/i);
  assert.match(view('code'),/<input[^>]*inputMode="numeric"[^>]*autoComplete="one-time-code"/i);
  assert.match(view('code'),/Demander un nouveau code/);
});

test('Le formulaire de l’entreprise reprend le profil enregistré',()=>{
  const company={...newCompany(),rev:4,name:'Dupont & fils',contact:'Paul Dupont',phone:'0389000000',email:'contact@exemple.fr',address:'1 rue du Test'};
  const view=html(el(CompanyForm,{company,label:'Enregistrer',submit:async()=>''}));
  for(const text of ['Dupont &amp; fils','Paul Dupont','0389000000','contact@exemple.fr','1 rue du Test'])assert.ok(view.includes(text),text);
});
