import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {facturxXml} from '../app/facturx.ts';
import {offers} from '../app/plans.ts';
import {platformOf} from '../lib/platform.ts';
import {post} from './support/site.mjs';
import {client,invoice,shop,work} from './support/shop.mjs';

const env={PLATEFORME_URL:'https://api.plateforme.test/flow-service',PLATEFORME_CONNEXION:'https://auth.plateforme.test/token',PLATEFORME_CLIENT:'arwetowa',PLATEFORME_SECRET:'mot'};
function network(...answers){const sent=[];return {sent,call:async(url,init={})=>{sent.push({url:String(url),...init});const [status,body]=answers.shift()??[200,{}];return new Response(body instanceof Uint8Array||typeof body==='string'?body:JSON.stringify(body),{status})}}}
const token=[200,{access_token:'jeton',expires_in:300}];

test('Sans ses quatre réglages, ou avec une adresse qui n’est pas chiffrée, aucune plateforme n’est branchée',()=>{
  assert.ok(platformOf(env));for(const key of Object.keys(env))assert.equal(platformOf({...env,[key]:undefined}),null,key);for(const key of ['PLATEFORME_URL','PLATEFORME_CONNEXION'])assert.equal(platformOf({...env,[key]:'http://api.plateforme.test'}),null,key);
});
test('Une facture part comme la norme XP Z12-013 le demande : jeton, entreprise visée, description et fichier',async()=>{
  const {sent,call}=network(token,[202,{flowId:'flux-1',submittedAt:'2027-10-01T10:00:00Z'}]),platform=platformOf(env,call),xml='<?xml version="1.0"?><a/>';
  assert.equal(await platform.send({account:'org-7',name:'F-000001.xml',xml,rule:'B2B',ref:'ref-1'}),'flux-1');
  const [login,flow]=sent;assert.equal(login.url,env.PLATEFORME_CONNEXION);assert.equal(login.method,'POST');assert.equal(String(login.body),'grant_type=client_credentials&client_id=arwetowa&client_secret=mot');
  assert.equal(flow.url,'https://api.plateforme.test/flow-service/v1/flows');assert.equal(flow.method,'POST');assert.equal(flow.headers.Authorization,'Bearer jeton');assert.equal(flow.headers['Organization-Id'],'org-7');assert.match(flow.headers['Request-Id'],/^[0-9a-f-]{36}$/);
  const info=JSON.parse(await flow.body.get('flowInfo').text());assert.deepEqual(info,{trackingId:'ref-1',name:'F-000001.xml',processingRule:'B2B',flowSyntax:'CII',flowProfile:'CIUS',sha256:createHash('sha256').update(xml).digest('hex')});assert.equal(await flow.body.get('file').text(),xml);
});
test('L’état d’un envoi se lit dans l’accusé, et un envoi sans réponse se retrouve par sa référence',async()=>{
  const ack=(status,details)=>[200,{flowId:'f',submittedAt:'2027-10-01T10:00:00Z',updatedAt:'2027-10-01T11:00:00Z',acknowledgement:{status,...(details&&{details})}}],{sent,call}=network(token,ack('Pending'),token,ack('Ok'),token,ack('Error',[{level:'Error',item:'/Invoice',reasonCode:'InvalidSchema',reasonMessage:'Alice Muller'}]),token,[200,{results:[{flowId:'flux-9'}]}],token,[200,{results:[]}]),platform=platformOf(env,call);
  assert.deepEqual(await platform.state('org-7','flux-1'),{state:'attente',note:''});assert.deepEqual(await platform.state('org-7','flux-1'),{state:'ok',note:''});
  // Le détail d'une erreur peut nommer un client : seul son code est gardé, dit en français.
  const bad=await platform.state('org-7','flux-1');assert.equal(bad.state,'erreur');assert.match(bad.note,/format/);assert.doesNotMatch(bad.note,/Alice/);assert.equal(sent[1].url,'https://api.plateforme.test/flow-service/v1/flows/flux-1?docType=Metadata');
  assert.equal(await platform.find('org-7','ref-1'),'flux-9');assert.deepEqual(JSON.parse(sent[7].body),{limit:1,where:{trackingId:'ref-1',flowDirection:['Out']}});assert.equal(await platform.find('org-7','ref-2'),'');
  // Un identifiant écrit à la main ne sort pas de l'adresse de la plateforme.
  await assert.rejects(platform.state('org-7','../../x'),error=>error.message==='plateforme_flux');
});
test('Les factures reçues se listent, puis se téléchargent telles que le fournisseur les a envoyées',async()=>{
  const {sent,call}=network(token,[200,{results:[{flowId:'in-1',name:'FA-77.pdf',submittedAt:'2027-10-02T08:00:00Z'},{flowId:'in-2',name:'x'.repeat(300),submittedAt:'2027-10-01T08:00:00Z'},{name:'sans identifiant'}]}],token,[200,new Uint8Array([37,80,68,70])],token,[200,new Uint8Array(6_000_000)]),platform=platformOf(env,call);
  const list=await platform.inbox('org-7','2027-09-01T00:00:00.000Z');assert.deepEqual(JSON.parse(sent[1].body),{limit:50,where:{flowType:['SupplierInvoice'],flowDirection:['In'],updatedAfter:'2027-09-01T00:00:00.000Z'}});assert.deepEqual(list[0],{id:'in-1',name:'FA-77.pdf',at:'2027-10-02T08:00:00Z'});assert.equal(list.length,2);assert.equal(list[1].name.length,120);
  assert.deepEqual([...await platform.read('org-7','in-1')],[37,80,68,70]);assert.match(sent[3].url,/\/v1\/flows\/in-1\?docType=Original$/);await assert.rejects(platform.read('org-7','in-2'),error=>error.message==='plateforme_taille');
});
test('Une panne de la plateforme ne donne qu’un code court',async()=>{
  for(const [answers,code] of [[[[401,{error:'Alice'}]],'plateforme_connexion_401'],[[token,[422,{errorMessage:'Alice'}]],'plateforme_422'],[[token,[202,{}]],'plateforme_sans_numero'],[[[200,{}]],'plateforme_connexion_vide']])await assert.rejects(platformOf(env,network(...answers).call).send({account:'o',name:'a',xml:'<a/>',rule:'B2B',ref:'r'}),error=>error.message===code,code);
});

// L'envoi lui-même, sur le vrai code du serveur.
function paper(){const sent=[],box={by:'essai',mode:'',states:{},async send(d){sent.push(d);if(box.mode)throw Error(box.mode);return 'flux-'+sent.length},state:async(_,id)=>box.states[id]??{state:'attente',note:''},find:async()=>box.found??'',inbox:async(account,after)=>{box.asked=[account,after];return [{id:'in-1',name:'FA-77.pdf',at:'2027-10-02T08:00:00Z'}]},read:async()=>new Uint8Array([37,80,68,70])};return {sent,box}}
async function ready(more={}){
  const me=await shop(),{sent,box}=paper();me.site.services={facture:box};me.site.offers=offers;
  const {space}=await me.read(),ask=(body,user=me.user,at=space)=>user.call('/api/outside',post(body,{'X-App-Space':at})).then(async r=>({status:r.status,...await r.json()}));
  const v=work(more);assert.equal((await me.write(v)).status,200);const bill=await invoice(me,{...v,rev:1});
  return {...me,me,sent,box,ask,space,v,bill,link:()=>ask({do:'relier',service:'facture',account:'org-7'})};
}
test('Une facture émise part une seule fois, avec son contenu exact, et son état se relit',async()=>{
  const {ask,sent,box,bill,link,site}=await ready();assert.equal((await ask({do:'facture',bill:bill.number})).status,422,'le compte de l’entreprise manque');assert.equal((await link()).status,200);assert.deepEqual((await ask({do:'etat',bill:bill.number})).flow,null);
  const done=await ask({do:'facture',bill:bill.number});assert.equal(done.status,200,done.message);assert.equal(done.flow.state,'attente');assert.equal(sent.length,1);assert.equal(sent[0].account,'org-7');assert.equal(sent[0].xml,facturxXml(bill));assert.equal(sent[0].rule,'B2C');assert.match(sent[0].ref,new RegExp('^[0-9a-f]{12}-'+bill.number+'$'));
  const again=await ask({do:'facture',bill:bill.number});assert.equal(again.status,409);assert.equal(sent.length,1);
  // Trop de demandes : la plateforme n'est pas interrogée. Relire un état déjà connu reste permis.
  const limit=site.pace;site.pace={limit:async()=>({success:false})};assert.equal((await ask({do:'etat',bill:bill.number})).status,429);site.pace=limit;
  box.states['flux-1']={state:'ok',note:''};assert.equal((await ask({do:'etat',bill:bill.number})).flow.state,'ok');site.pace={limit:async()=>({success:false})};assert.equal((await ask({do:'etat',bill:bill.number})).flow.state,'ok');site.pace=limit;assert.equal((await ask({do:'facture',bill:'F-999999'})).status,404);
});
test('Un refus net se corrige et se renvoie. Un silence ne se renvoie pas à l’aveugle : il se vérifie d’abord',async()=>{
  const {ask,sent,box,bill,link}=await ready();await link();box.mode='plateforme_422';assert.equal((await ask({do:'facture',bill:bill.number})).status,503);assert.equal((await ask({do:'etat',bill:bill.number})).flow,null,'rien n’est parti');
  box.mode='plateforme_500';assert.equal((await ask({do:'facture',bill:bill.number})).status,503);assert.equal((await ask({do:'facture',bill:bill.number})).status,409,'elle est peut-être arrivée');assert.equal(sent.length,2);
  // La plateforme la connaît : l'envoi se retrouve. Elle ne la connaît pas : il peut recommencer.
  box.mode='';box.found='flux-9';box.states['flux-9']={state:'erreur',note:'Le format est refusé.'};const found=await ask({do:'etat',bill:bill.number});assert.deepEqual([found.flow.state,found.flow.note],['erreur','Le format est refusé.']);assert.equal((await ask({do:'facture',bill:bill.number})).status,200,'une facture refusée par la plateforme se renvoie');
});
test('Un envoi perdu, que la plateforme ne connaît pas, peut recommencer',async()=>{
  const {ask,box,bill,link}=await ready();await link();box.mode='plateforme_500';await ask({do:'facture',bill:bill.number});box.mode='';box.found='';assert.equal((await ask({do:'etat',bill:bill.number})).flow,null);assert.equal((await ask({do:'facture',bill:bill.number})).status,200);
});
test('Pendant qu’une facture part, un second appareil attend : il ne la renvoie pas et ne libère rien',async()=>{
  const {ask,sent,box,bill,link}=await ready();await link();let go;const real=box.send;box.send=async d=>{await new Promise(done=>{go=done});return real(d)};
  const first=ask({do:'facture',bill:bill.number});while(!go)await new Promise(done=>setTimeout(done,5));assert.equal((await ask({do:'etat',bill:bill.number})).flow.state,'envoi');assert.equal((await ask({do:'facture',bill:bill.number})).status,409);go();assert.equal((await first).flow.state,'attente');assert.equal(sent.length,1);
});
test('Seul qui gère l’argent envoie une facture ou lit celles qui arrivent',async()=>{
  const {ask,user,space,site,sent,bill,link}=await ready();await link();
  // Un technicien ne voit pas l'argent. Un comptable le lit, mais n'envoie rien.
  for(const [name,role] of [['tom','terrain'],['zoe','comptable']]){
    const email=name+'@exemple.fr';assert.equal((await user.call('/api/team',post({action:'invite',email,name,role,rights:''},{'X-App-Space':space}))).status,200);const mate=await site.enter(email),{invites}=await mate.read();await mate.call('/api/team',post({action:'join',id:invites[0].id}));
    for(const body of [{do:'facture',bill:bill.number},{do:'etat',bill:bill.number},{do:'recues'},{do:'recue',flow:'in-1'}])assert.equal((await ask(body,mate)).status,422,role+' '+body.do);
  }
  assert.equal(sent.length,0);
});
test('La règle d’envoi suit le client, et la facture d’une autre entreprise reste hors d’atteinte',async()=>{
  const {me,ask,sent,link,site}=await ready(),pro={...client,id:crypto.randomUUID(),name:'SARL Test',plan:'Professionnel',siret:'12345678200010'};await link();assert.equal((await me.write(pro)).status,200);
  const v=work({clientId:pro.id});assert.equal((await me.write(v)).status,200);const {newDraft}=await import('../app/invoicing.ts'),{book}=await me.read();assert.equal((await me.bill({action:'draft',value:{...newDraft(v,pro,book.issuer,v.date),rev:0},visitRev:1,issuerRev:1})).status,200);
  const {item}=await me.bill({action:'issue',visitId:v.id,visitRev:1,issuerRev:1,draftRev:1,day:v.date,seq:2,confirmed:true,prepaid:0});assert.ok(item);assert.equal((await ask({do:'facture',bill:item.number})).status,200);assert.equal(sent.at(-1).rule,'B2B');
  const other=await shop(undefined,site,'voisin@exemple.fr'),{space}=await other.read(),out=await ask({do:'facture',bill:item.number},other.user,space);assert.equal(out.status,422);await ask({do:'relier',service:'facture',account:'org-8'},other.user,space);assert.equal((await ask({do:'facture',bill:item.number},other.user,space)).status,404);assert.equal((await ask({do:'etat',bill:item.number},other.user,space)).flow,null);
});
test('Les factures reçues passent par le compte de l’entreprise, sur les deux derniers mois',async()=>{
  const {ask,box,link}=await ready();await link();const {list}=await ask({do:'recues'});assert.equal(list[0].id,'in-1');assert.equal(box.asked[0],'org-7');assert.ok(Date.now()-Date.parse(box.asked[1])<63*864e5);
  const {file}=await ask({do:'recue',flow:'in-1'});assert.equal(Buffer.from(file,'base64').toString(),'%PDF');assert.equal((await ask({do:'recue',flow:'../x'})).status,422);
});
