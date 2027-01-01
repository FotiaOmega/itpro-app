import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {featuresOf,limitsOf,offers,offersFor,planIds} from '../app/plans.ts';
import {declared,serviceIds,services} from '../app/services.ts';
import {mobileOf,plainSms,senderOf,smsParts} from '../app/sms.ts';
import {mapperOf} from '../lib/map.ts';
import {ar24Signature,readerOf,registrarOf,servicesFor,texterOf,wallOf,writerOf} from '../lib/services.ts';

const local='http://localhost:5173/api/outside',online='https://arwetowa.test/api/outside';
const keys={NOTIFICATIONS_CLE:JSON.stringify({x:'A'.repeat(43),y:'A'.repeat(43),d:'A'.repeat(43)}),BREVO_API_KEY:'cle',SMS_OUVERT:'oui',AR24_JETON:'jeton',AR24_CLE:'secret',ANTHROPIC_CLE:'cle',GOOGLE_JETON:'jeton',PLATEFORME_URL:'https://api.plateforme.test',PLATEFORME_CONNEXION:'https://auth.plateforme.test',PLATEFORME_CLIENT:'a',PLATEFORME_SECRET:'b',CARTE:'oui',INDICE_PRIX:'ouvert',APPELS:'ouvert',VISIO_CLE:'cle',VISIO_JETON:'jeton',DOMAINES:'https://app.exemple.fr',DOMAINE_ZONE:'zone',DOMAINE_JETON:'jeton',DOMAINE_CIBLE:'sites.exemple.fr'};
// Un réseau de papier : il garde ce qui part, et rend la réponse choisie.
function network(...answers){const sent=[];return {sent,call:async(url,init={})=>{sent.push({url:String(url),...init});const [status,body]=answers.shift()??[200,{}];return new Response(typeof body==='string'?body:JSON.stringify(body),{status})}}}

test('Rien n’est branché : sans clé, aucun service. Avec une clé, il faut encore que les textes juridiques nomment le prestataire',()=>{
  assert.deepEqual(servicesFor({},online),{});assert.deepEqual(servicesFor({},local),{});
  assert.deepEqual(servicesFor(keys,online),{},'une clé seule n’ouvre rien');assert.deepEqual(declared,[]);
  assert.deepEqual(Object.keys(servicesFor(keys,online,fetch,serviceIds)).sort(),[...serviceIds].sort());
});

test('Un prestataire ouvert est nommé le même jour dans la page « Confidentialité », le contrat et le registre',()=>{
  const legal=readFileSync('app/legal.ts','utf8'),register=readFileSync('docs/juridique/registre.md','utf8');
  for(const id of serviceIds)if(declared.includes(id)&&services[id].by!=='Brevo')for(const [name,text] of [['la page',legal],['le registre',register]])assert.ok(text.includes(services[id].by),name+' ne nomme pas '+services[id].by);
});

test('Les prestataires simulés ne répondent que sur un ordinateur de développement, jamais à une vraie adresse',()=>{
  const env={SIMULATIONS:'sms, lettre,texte,google,facture,carte,prix,appel,visio,domaine,lecture,devis,alerte,inconnu'};
  assert.deepEqual(Object.keys(servicesFor(env,local)).sort(),['alerte','appel','carte','devis','domaine','facture','google','lecture','lettre','prix','sms','texte','visio']);assert.deepEqual(servicesFor(env,online),{});assert.deepEqual(servicesFor({SIMULATIONS:'sms'},'https://essai.itpro68.com/api/outside'),{},'l’adresse d’essai a de vrais visiteurs');
  for(const service of Object.values(servicesFor(env,local)))assert.equal(service.by,'simulation');
});

test('Les quotas d’un essai se lisent dans un réglage, pour les formules qui contiennent la fonction. Sans lui, ils restent à zéro',()=>{
  for(const plan of planIds)assert.deepEqual([limitsOf(plan,{},offers).sms,limitsOf(plan,{},offers).ai],[0,0]);
  const open=offersFor({QUOTAS:'sms=50, ai=20,phone=zut,autre=9'});
  for(const plan of planIds){const has=featuresOf(plan),{sms,ai,phone}=limitsOf(plan,{},open);assert.deepEqual([sms,ai,phone],[has.has('sms')?50:0,has.has('ai')?20:0,0],plan)}
});

test('Un SMS compte ses morceaux : une apostrophe courbe ne double pas le prix, un signe rare oui, et l’artisan le sait avant',()=>{
  assert.equal(plainSms('L’électricien passe à 9\u00a0h, «\u00a0fenêtre\u00a0» du garçon… À demain'),'L\'électricien passe à 9 h, "fenetre" du garcon... A demain');
  assert.equal(smsParts(''),0);assert.equal(smsParts('a'.repeat(160)),1);assert.equal(smsParts('a'.repeat(161)),2);assert.equal(smsParts('a'.repeat(306)),2);assert.equal(smsParts('a'.repeat(307)),3);
  assert.equal(smsParts('€'.repeat(80)),1);assert.equal(smsParts('€'.repeat(81)),2);assert.equal(smsParts('漢'.repeat(70)),1);assert.equal(smsParts('漢'.repeat(71)),2);assert.equal(smsParts('é'.repeat(160)),1);assert.equal(smsParts('ê'.repeat(71)),2);
});

test('Un numéro de mobile se lit dans toutes ses écritures. Un fixe ne reçoit pas de SMS',()=>{
  for(const phone of ['06 12 34 56 78','0612345678','+33 6 12 34 56 78','0033612345678','+33 (0)6 12.34.56.78'])assert.equal(mobileOf(phone),'33612345678',phone);
  assert.equal(mobileOf('+49 151 23456789'),'4915123456789');assert.equal(mobileOf('+41 79 123 45 67'),'41791234567');
  for(const phone of ['03 89 00 00 00','+33 3 89 00 00 00','','0612','15','pas de numéro'])assert.equal(mobileOf(phone),'',phone);
  assert.equal(senderOf('Électricité Müller & fils'),'Electricite');assert.equal(senderOf('68'),'Artisan');assert.equal(senderOf('漢字'),'Artisan');
});

test('Brevo reçoit le message, le nom de l’entreprise et le numéro, et rien d’autre. Une panne ne rend pas son détail',async()=>{
  const {sent,call}=network([201,{messageId:1511882900100020}],[402,{code:'not_enough_credits',message:'Alice 33612345678'}]),texter=texterOf({BREVO_API_KEY:'cle',SMS_OUVERT:'oui'},call);
  assert.equal(await texter.send({to:'33612345678',from:'Martin',text:'Bonjour'}),'1511882900100020');
  assert.equal(sent[0].url,'https://api.brevo.com/v3/transactionalSMS/send');assert.equal(sent[0].headers['api-key'],'cle');assert.deepEqual(JSON.parse(sent[0].body),{sender:'Martin',recipient:'33612345678',content:'Bonjour',type:'transactional',tag:'arwetowa'});
  await assert.rejects(texter.send({to:'33612345678',from:'Martin',text:'Bonjour'}),error=>error.message==='sms_402');
  // La clé des e-mails n'ouvre pas les SMS toute seule : ils se paient.
  assert.equal(texterOf({BREVO_API_KEY:'cle'},call),null);
});

test('AR24 : la signature est celle de sa documentation, et une lettre part avec son destinataire, son texte et sa pièce',async()=>{
  assert.equal(await ar24Signature('2021-05-26 14:00:00','7X9gx9E3Qx4EiUdB63nc'),'bDop0cbjKpkySlpvnNGvBMg7PuYFFgPPqTTS2RAHoY0=');
  const {sent,call}=network([200,{status:'SUCCESS',result:{file_id:'f1'}}],[200,{status:'SUCCESS',result:{id:'42',status:'waiting'}}],[200,{status:'SUCCESS',result:{id:'42',status:'ar',view_date:'2027-01-05 10:00:00'}}],[200,{status:'ERROR',slug:'user_not_exist',message:'Alice'}]),registrar=registrarOf({AR24_JETON:'jeton',AR24_CLE:'secret'},call,()=>Date.parse('2027-01-04T09:30:00Z'));
  const key=await registrar.send({account:'77',to:{first:'Alice',last:'Muller',company:'',email:'alice@exemple.fr'},text:'Mise en demeure',ref:'F-000001',file:{name:'mise-en-demeure.pdf',bytes:new Uint8Array([1,2,3])}});assert.equal(key,'42');
  const [file,mail]=sent.map(({body})=>Object.fromEntries(body));assert.match(sent[0].url,/^https:\/\/app\.ar24\.fr\/api\/attachment$/);assert.equal(file.file_name,'mise-en-demeure.pdf');assert.equal(file.id_user,'77');
  assert.deepEqual([mail.eidas,mail.dest_statut,mail.to_firstname,mail.to_lastname,mail.to_email,mail.ref_dossier,mail['attachment[0]']],['1','particulier','Alice','Muller','alice@exemple.fr','F-000001','f1']);assert.equal(mail.date,'2027-01-04 10:30:00','l’heure de Paris');assert.ok(sent[0].headers.signature);
  assert.deepEqual(await registrar.state('77','42'),{state:'accepte',at:'2027-01-05'});await assert.rejects(registrar.state('77','43'),error=>error.message==='lre_user_not_exist');
});

test('AR24 : un compte est à l’artisan s’il a son adresse de connexion, vérifiée',async()=>{
  const user=email=>[200,{status:'SUCCESS',result:{id:'77',email,confirmed:'1'}}],{sent,call}=network(user('Patron@Exemple.fr'),user('autre@exemple.fr'),[200,{status:'SUCCESS',result:{id:'77',email:'patron@exemple.fr',confirmed:'0'}}],[200,{status:'ERROR',slug:'user_not_exist'}],[500,{}]),registrar=registrarOf({AR24_JETON:'jeton',AR24_CLE:'secret'},call),mine=()=>registrar.owns('77','patron@exemple.fr');
  assert.equal(await mine(),true);assert.match(sent[0].url,/\/api\/user\?.*id_user=77/);assert.equal(await mine(),false,'une autre adresse');assert.equal(await mine(),false,'une adresse pas encore vérifiée');assert.equal(await mine(),false,'un compte inconnu');await assert.rejects(mine(),error=>error.message==='lre_500','une panne n’est pas un refus');
});

test('Une réponse chiffrée d’AR24 se relit avec la date envoyée',async()=>{
  // Le même calcul que leur exemple, dans l'autre sens.
  const {createCipheriv,createHash}=await import('node:crypto'),sha=t=>createHash('sha256').update(t).digest('hex'),date='2027-01-04 10:30:00',secret='secret',cipher=createCipheriv('aes-256-cbc',sha(date+secret).slice(0,32),sha(sha(secret)).slice(0,16)),sealed=cipher.update(JSON.stringify({status:'SUCCESS',result:{id:'9',status:'refused',refused_date:'2027-01-06 08:00:00'}}),'utf8','base64')+cipher.final('base64');
  const registrar=registrarOf({AR24_JETON:'jeton',AR24_CLE:secret},network([200,sealed]).call,()=>Date.parse('2027-01-04T09:30:00Z'));assert.deepEqual(await registrar.state('77','9'),{state:'refuse',at:'2027-01-06'});
});

test('L’assistant reçoit la consigne et le texte de l’artisan, et rend une proposition courte',async()=>{
  const {sent,call}=network([200,{content:[{type:'text',text:' Merci pour votre avis. '}],stop_reason:'end_turn'}],[529,{error:{message:'Alice'}}],[200,{content:[],stop_reason:'refusal'}]),writer=writerOf({ANTHROPIC_CLE:'cle'},call);
  assert.equal(await writer.write({role:'Consigne',facts:'Très bon travail',most:300}),'Merci pour votre avis.');const [{url,headers,body}]=sent,asked=JSON.parse(body);
  assert.equal(url,'https://api.anthropic.com/v1/messages');assert.equal(headers['x-api-key'],'cle');assert.equal(headers['anthropic-version'],'2026-10-21');assert.deepEqual(asked.output_config,{effort:'low'});assert.equal(asked.system,'Consigne');assert.deepEqual(asked.messages,[{role:'user',content:'Très bon travail'}]);assert.ok(asked.max_tokens>=2000&&asked.max_tokens<=4000&&asked.model,'de la place pour réfléchir, et une limite');for(const gone of ['temperature','top_p','top_k'])assert.equal(gone in asked,false,'refusé par cette version');
  await assert.rejects(writer.write({role:'',facts:'x',most:10}),error=>error.message==='texte_529');await assert.rejects(writer.write({role:'',facts:'x',most:10}),error=>error.message==='texte_vide');
});

test('La photo d’un ticket passe avant la question, avec la consigne à part',async()=>{
  const {sent,call}=network([200,{content:[{type:'thinking',thinking:''},{type:'text',text:'{"amount":12}'}],stop_reason:'end_turn'}]),reader=readerOf({ANTHROPIC_CLE:'cle'},call);
  assert.equal(await reader.read({image:'/9j/AAAA',role:'Consigne'}),'{"amount":12}');const [{content,role},...more]=JSON.parse(sent[0].body).messages;
  assert.deepEqual([role,more.length,JSON.parse(sent[0].body).system],['user',0,'Consigne']);assert.deepEqual(content[0],{type:'image',source:{type:'base64',media_type:'image/jpeg',data:'/9j/AAAA'}});assert.equal(content[1].type,'text');assert.equal(content.length,2);
  assert.equal(readerOf({},call),null,'sans clé, rien n’est branché');
});

test('Google reçoit un texte et une image publique, pour la fiche de cet artisan seulement',async()=>{
  const {sent,call}=network([200,{name:'accounts/1/locations/2/localPosts/3'}]),wall=wallOf({GOOGLE_JETON:'jeton'},call);
  assert.equal(await wall.publish({account:'accounts/1/locations/2',text:'Salle de bain refaite à Colmar',photo:'https://arwetowa.test/i/1.jpg'}),'accounts/1/locations/2/localPosts/3');
  assert.equal(sent[0].url,'https://mybusiness.googleapis.com/v4/accounts/1/locations/2/localPosts');assert.deepEqual(JSON.parse(sent[0].body),{languageCode:'fr',summary:'Salle de bain refaite à Colmar',topicType:'STANDARD',media:[{mediaFormat:'PHOTO',sourceUrl:'https://arwetowa.test/i/1.jpg'}]});
  // Un chemin écrit à la main ne sort pas de l'adresse de Google.
  for(const account of ['../../evil','accounts/1','accounts/1/locations/2?x=1',''])await assert.rejects(wall.publish({account,text:'x'}),error=>error.message==='google_compte',account);
});

test('La carte reçoit une adresse sans nom, et ne se trompe pas de commune',async()=>{
  const spot=(lng,lat,properties)=>[200,{features:[{geometry:{coordinates:[lng,lat]},properties}]}],{sent,call}=network(spot(7.3359,47.7508,{postcode:'68100',type:'housenumber',label:'3 Rue des Lilas 68100 Mulhouse'}),spot(2.35,48.85,{postcode:'75001',type:'street'}),spot(7.35,48.08,{postcode:'68000',type:'municipality'}),[200,{features:[]}],[200,{features:[{geometry:{coordinates:['x',1]},properties:{postcode:'68000'}}]}]),map=mapperOf({CARTE:'oui'},call);
  const lilas={street:'3 rue des Lilas',code:'68100',city:'Mulhouse'};assert.deepEqual(await map.find([lilas]),[{at:[47.7508,7.3359],rough:false}]);const url=new URL(sent[0].url);assert.equal(url.origin+url.pathname,'https://data.geopf.fr/geocodage/search');assert.deepEqual([url.searchParams.get('q'),url.searchParams.get('postcode'),url.searchParams.get('limit'),url.searchParams.get('index')],['3 rue des Lilas 68100 Mulhouse','68100','1','address']);
  // Une autre commune que celle écrite n'est pas une réponse. Le centre de la commune en est une, à peu près. Rien, c'est rien.
  assert.deepEqual(await map.find([lilas]),[null]);assert.deepEqual(await map.find([{...lilas,code:'68000',city:'Colmar'}]),[{at:[48.08,7.35],rough:true}]);assert.deepEqual(await map.find([lilas]),[null]);assert.deepEqual(await map.find([{...lilas,code:'68000'}]),[null]);
  assert.equal(mapperOf({}),null);
});
test('Le trajet passe par chaque client dans l’ordre, et rend les kilomètres et les minutes de chaque bout',async()=>{
  const {sent,call}=network([200,{distance:30000,duration:40,portions:[{distance:10000,duration:15},{distance:20000,duration:25}]}],[200,{distance:5000,duration:6,portions:[{distance:5000,duration:6}]}],[200,{portions:[{distance:1}]}],[200,{portions:[{distance:1,duration:1}]}],[504,'panne']),map=mapperOf({CARTE:'oui'},call);
  assert.deepEqual(await map.legs([[48.08,7.35],[47.75,7.34],[47.59,7.56]]),[{km:10,minutes:15},{km:20,minutes:25}]);const url=new URL(sent[0].url),ask=key=>url.searchParams.get(key);assert.equal(url.origin+url.pathname,'https://data.geopf.fr/navigation/itineraire');
  assert.deepEqual([ask('resource'),ask('profile'),ask('optimization'),ask('start'),ask('intermediates'),ask('end'),ask('distanceUnit'),ask('timeUnit'),ask('getSteps'),ask('crs')],['bdtopo-osrm','car','fastest','7.35,48.08','7.34,47.75','7.56,47.59','meter','minute','false','EPSG:4326']);
  await map.legs([[48.08,7.35],[47.75,7.34]]);assert.equal(new URL(sent[1].url).searchParams.get('intermediates'),null);
  // Un trajet incomplet ne s'invente pas.
  for(let i=0;i<2;i++)await assert.rejects(map.legs([[1,1],[2,2],[3,3]]),error=>error.message==='carte_trajet');await assert.rejects(map.legs([[1,1],[2,2]]),error=>error.message==='carte_504');
});
