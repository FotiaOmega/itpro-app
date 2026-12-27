import {test} from 'node:test';
import assert from 'node:assert/strict';
import {codeSender,letterSender,localDevelopment} from '../lib/mail.ts';

const ready={BREVO_API_KEY:'cle-de-test',EMAIL_EXPEDITEUR:'connexion@exemple.fr'};

function mode(t,value){
  const saved=process.env.NODE_ENV;
  t.after(()=>{if(saved===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=saved});
  if(value===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=value;
}

for(const nodeEnv of ['production',undefined,'test'])test('Pas de courrier de secours hors développement ('+nodeEnv+')',t=>{
  mode(t,nodeEnv);
  const spy=t.mock.method(console,'log',()=>{});
  for(const env of [{},{BREVO_API_KEY:'test'},{EMAIL_EXPEDITEUR:'test@exemple.fr'}]){
    assert.equal(letterSender(env,true),null);
    assert.equal(codeSender(env,true),null);
  }
  assert.equal(localDevelopment(new Request('http://localhost:5173/')),false);
  assert.equal(spy.mock.callCount(),0);
});

test('Un mode développement seul ne suffit pas pour autoriser les outils locaux',t=>{
  mode(t,'development');
  for(const url of ['https://exemple.fr/','https://localhost.exemple.fr/','http://localhost:5173/']){
    // Dans le lanceur Node des tests, aucun serveur Vite de développement.
    assert.equal(localDevelopment(new Request(url)),false);
  }
  assert.equal(codeSender({BREVO_API_KEY:'test'},true),null);
  assert.equal(codeSender({EMAIL_EXPEDITEUR:'test@exemple.fr'},true),null);
});

test('Le code part par Brevo, à la bonne adresse, sans apparaître dans l’objet',async t=>{
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{calls.push({url,...options});return new Response('{"messageId":"1"}',{status:201})});
  assert.equal(await codeSender(ready,false)('paul@exemple.fr','01234567'),true);
  assert.equal(calls.length,1);
  const [{url,method,headers,body}]=calls,message=JSON.parse(body);
  assert.equal(url,'https://api.brevo.com/v3/smtp/email');assert.equal(method,'POST');
  assert.equal(new Headers(headers).get('api-key'),'cle-de-test');
  assert.deepEqual(message.to,[{email:'paul@exemple.fr'}]);
  assert.deepEqual(message.sender,{name:'Burodepoche',email:'connexion@exemple.fr'});
  assert.match(message.textContent,/01234567/);assert.match(message.textContent,/10 minutes/);
  // L'objet s'affiche sur un téléphone verrouillé.
  assert.doesNotMatch(message.subject,/\d/);
});

test('Refus ou panne de Brevo : l’envoi est signalé comme raté, sans exception',async t=>{
  const hook=t.mock.method(globalThis,'fetch',async()=>new Response('{}',{status:401}));
  const send=codeSender(ready,false);
  assert.equal(await send('paul@exemple.fr','01234567'),false);
  hook.mock.mockImplementation(async()=>{throw new TypeError('réseau')});
  assert.equal(await send('paul@exemple.fr','01234567'),false);
});

test('Le code ne s’affiche dans la console qu’en développement et sans clé Brevo',async t=>{
  mode(t,'development');
  const log=t.mock.method(console,'log',()=>{}),hook=t.mock.method(globalThis,'fetch',async()=>new Response('{}',{status:201}));
  for(const env of [{},{BREVO_API_KEY:'cle-de-test'},{EMAIL_EXPEDITEUR:'connexion@exemple.fr'},{BREVO_API_KEY:'',EMAIL_EXPEDITEUR:''}])
    assert.equal(codeSender(env,false),null);
  assert.equal(await codeSender({},true)('paul@exemple.fr','01234567'),true);
  assert.equal(log.mock.callCount(),1);assert.equal(hook.mock.callCount(),0);
  // L'essai de connexion lit cette ligne dans le terminal.
  assert.deepEqual(log.mock.calls[0].arguments,['Code de connexion pour paul@exemple.fr : 01234567']);
  await codeSender(ready,true)('paul@exemple.fr','01234567');
  await codeSender(ready,false)('paul@exemple.fr','01234567');
  assert.equal(log.mock.callCount(),1);assert.equal(hook.mock.callCount(),2);
});

test('Les autres e-mails partent aussi par Brevo, et ne montrent jamais l’adresse dans la console',async t=>{
  mode(t,'development');
  const calls=[],log=t.mock.method(console,'log',()=>{}),letter={subject:'Objet',text:'Première ligne\n\nSuite'};
  t.mock.method(globalThis,'fetch',async(url,options)=>{calls.push(options.body);return new Response('{}',{status:201})});
  assert.equal(await letterSender(ready,false)('paul@exemple.fr',letter),true);
  assert.deepEqual(JSON.parse(calls[0]),{sender:{name:'Burodepoche',email:'connexion@exemple.fr'},to:[{email:'paul@exemple.fr'}],subject:'Objet',textContent:'Première ligne\n\nSuite'});
  // Sans clé : rien en production, le texte seul dans le terminal en développement.
  assert.equal(letterSender({},false),null);
  assert.equal(await letterSender({},true)('paul@exemple.fr',letter),true);
  const shown=log.mock.calls.map(call=>call.arguments.join(' ')).join('\n');
  assert.match(shown,/Première ligne/);assert.doesNotMatch(shown,/paul@/);assert.equal(calls.length,1);
});
