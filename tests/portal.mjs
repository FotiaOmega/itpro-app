import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {recordsRequest} from '../lib/records-service.ts';
import {checkPortal} from '../lib/client-portal.ts';
import {newPerson,newVisit} from '../app/model.ts';

test('Sonde signée : erreurs distinctes, sans données de requête ou de réponse dans les journaux',async()=>{
  const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const key=Buffer.from(await crypto.subtle.exportKey('pkcs8',keys.privateKey)).toString('base64');
  const log=[],old=globalThis.fetch,report=console.error;
  console.error=(...args)=>log.push(args);
  try{
    assert.equal((await checkPortal({})).code,'CLE_ABSENTE');
    assert.equal((await checkPortal({key:'invalide'})).code,'CLE_INVALIDE');
    for(const [code,reply] of [
      ['DELAI',()=>{throw new DOMException('contenu privé','TimeoutError')}],
      ['RESEAU',()=>{throw new Error('contenu privé')}],
      ['REDIRECTION_REFUSEE',()=>Response.redirect('https://example.invalid/',307)],
      ['HTTP_403_JSON',()=>Response.json({detail:'contenu privé'},{status:403})],
      ['HTTP_503_TEXTE',()=>new Response('contenu privé',{status:503})],
      ['REPONSE_INVALIDE',()=>Response.json({ok:false})]
    ]){
      globalThis.fetch=async()=>reply();
      assert.deepEqual(await checkPortal({key}),{ok:false,code});
    }
    globalThis.fetch=async(url,options)=>{
      assert.equal(options.redirect,'manual');
      assert.ok(JSON.parse(options.body).ping);
      return Response.json({ok:true});
    };
    assert.deepEqual(await checkPortal({key}),{ok:true});
    assert.equal(log.length,8);
    for(const line of log){
      assert.equal(line.length,1);
      assert.match(line[0],/^\{"event":"portal_link","code":"[A-Z_0-9]+"\}$/);
    }
  }finally{globalThis.fetch=old;console.error=report}
});

test('Activation explicite, périmètre client, signature, mise à jour et révocation', async () => {
  const local=new DatabaseSync(':memory:');
  for(const name of ['0000_smiling_praxagora','0001_acces_client'])local.exec(readFileSync('drizzle/'+name+'.sql','utf8'));
  const db={prepare(sql){
    const query=local.prepare(sql);
    return {bind(...params){return {
      first:()=>query.get(...params)??null,
      all:()=>({results:query.all(...params)}),
      run:()=>({meta:{changes:query.run(...params).changes}})
    }}};
  }};
  const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const key=Buffer.from(await crypto.subtle.exportKey('pkcs8',keys.privateKey)).toString('base64');
  const sent=[];
  let unavailable=true;
  let revokeReply;
  const old=globalThis.fetch;
  globalThis.fetch=async (url,options)=>{
    assert.equal(url,'https://espace.itpro68.com/api/espace/manager');
    assert.ok(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},keys.publicKey,
      Buffer.from(new Headers(options.headers).get('x-itpro-signature'),'base64'),new TextEncoder().encode(options.body)));
    if(unavailable)return Response.json({},{status:503});
    sent.push(JSON.parse(options.body));
    if(sent.at(-1).revoke)return revokeReply(sent.at(-1).grant);
    return Response.json({});
  };
  try {
    async function request(owner,body){
      const identity=async()=>owner?{userId:owner}:null;
      const link='https://manager.test/api/records';
      const {space}=await (await recordsRequest(new Request(link),identity,db,{key})).json();
      return recordsRequest(new Request(link,{method:'POST',headers:{'Content-Type':'application/json','X-ITPRO-Request':'manager','X-ITPRO-Space':space,'Sec-Fetch-Site':'same-origin'},body:JSON.stringify(body)}),identity,db,{key});
    }
    const p={...newPerson(),name:'Privé',notes:'secret',email:'alice@example.org'};
    const other={...newPerson(),name:'Autre',email:'autre@example.org'};
    const v={...newVisit('2026-12-31',p.id),work:'secret',label:'Assistance'};
    const cmd=(action,owner='a')=>request(owner,{portal:{action,id:p.id,rev:1}});
    for(const row of [p,other,v,{...newVisit('2026-12-31',other.id),label:'Autre dossier'}])
      assert.equal((await request('a',{row,remove:false})).status,200);
    assert.equal(sent.length,0);
    assert.equal((await cmd('enable',null)).status,401);
    assert.equal((await cmd('enable','b')).status,404);
    assert.equal((await cmd('enable')).status,503);
    const pending=(await (await cmd('status')).json()).portal;
    assert.equal(pending.pending,true);
    assert.equal(pending.updated,0);
    unavailable=false;
    const retry=await cmd('refresh');
    assert.equal(retry.status,200);
    assert.equal((await retry.json()).portal.pending,false);
    assert.equal((await (await cmd('status')).json()).portal.pending,false);
    assert.equal(sent.length,1);
    assert.deepEqual(sent[0].visits.map(v=>v.label),['Box Internet, Wi-Fi & Imprimante']);
    assert.doesNotMatch(JSON.stringify(sent[0]),/Assistance|Autre|secret|Privé|alice|signature|signer|phone/);
    const change={row:{...p,rev:1,email:'changed@example.org'},remove:false};
    assert.equal((await request('a',change)).status,409);
    assert.equal((await request('a',{row:{...v,rev:1,state:'fini'},remove:false})).status,200);
    assert.equal(sent[1].visits[0].state,'fini');
    assert.ok(sent[1].version>sent[0].version);
    for(const reply of [
      ()=>{throw new Error('réponse perdue')},
      ()=>Response.json({}),
      ()=>Response.json({revoked:crypto.randomUUID()}),
      ()=>Response.json({},{status:503})
    ]){
      revokeReply=reply;
      const failure=await cmd('disable');
      assert.equal(failure.status,503);
      assert.match((await failure.json()).message,/Révocation non confirmée/);
      assert.equal((await (await cmd('status')).json()).portal.closing,true);
      assert.equal((await request('a',change)).status,409);
      const n=sent.length;
      assert.equal((await (await cmd('refresh')).json()).portal.closing,true);
      assert.equal(sent.length,n);
    }
    revokeReply=grant=>Response.json({revoked:grant});
    const disabled=await cmd('disable');
    assert.equal(disabled.status,200);
    assert.equal((await disabled.json()).portal,null);
    assert.equal(sent.length,7);
    assert.ok(sent.slice(2).every(m=>m.revoke===true&&m.grant===sent[0].grant));
    assert.equal((await (await cmd('disable')).json()).portal,null);
    assert.equal(sent.length,7);
    assert.equal((await request('a',change)).status,200);
  } finally {globalThis.fetch=old;local.close()}
});
