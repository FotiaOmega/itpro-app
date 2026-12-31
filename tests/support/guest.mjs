import assert from 'node:assert/strict';
import {newCompany,newService} from '../../app/company.ts';
import {newPerson,today} from '../../app/model.ts';
import {newQuote} from '../../app/quotes.ts';
import {openSite,post} from './site.mjs';
import {seller as issuer} from './shop.mjs';

// Une entreprise avec son espace client, et de quoi y entrer comme un client : le lien, le code reçu par e-mail, puis l'espace.
const day=today();
export const firm={...newCompany(),name:'Martin Plomberie',contact:'Paul Martin',phone:'0600000000',email:'contact@martin.fr',address:'1 rue de l’Essai',trade:'plombier',modules:[...newCompany().modules,'portal'],services:[{...newService(),label:'Fuite',price:9000}]};
// « company » et « person » : ce qui change du profil et de la fiche de la cliente.
export async function shop({email='alice@client.fr',company={},person={}}={}){
  const site=openSite('patron@exemple.fr'),boss=await site.enter('patron@exemple.fr');
  await boss.company({...firm,...company});const {space}=await boss.read();
  assert.equal((await boss.send({billing:{action:'seller',value:issuer}},space)).status,200);
  const save=async(row,remove=false)=>{const r=await boss.write(row,space,remove),data=await r.json();assert.equal(r.status,200,data.message);return data.row};
  const alice=await save({...newPerson(),name:'Alice Muller',email,phone:'0611111111',street:'2 rue du Port',city:'68300 Saint-Louis',notes:'SECRET-NOTE',...person});
  const portal=async body=>{const r=await boss.call('/api/portal',post(body,{'X-App-Space':space}));return {status:r.status,...await r.json()}};
  const quote=async(more={})=>save({...newQuote(firm,day,alice.id,issuer),label:'Chauffe-eau',lines:[{label:'Chauffe-eau 200 L',qty:1,unit:120000,rate:0}],withdrawal:'services',deposit:30,shared:day,...more});
  // Un client ouvre son lien dans son navigateur.
  const guest=(token,headers={})=>{const call=site.browser(),ask=async body=>{const r=await call('/api/client',post(token&&!('token' in body)?{...body,token}:body,headers));return {status:r.status,...await r.json()}};return Object.assign(ask,{call})};
  const link=async(more={})=>{const made=await portal({action:'link',client:alice.id,...more});assert.equal(made.status,200,made.message);return made};
  const codeOf=letter=>letter.text.match(/\b(\d{4}) (\d{4})\b/).slice(1).join('');
  // Le parcours entier : le lien, le code reçu par e-mail, puis l'espace ouvert.
  const enter=async(token,headers)=>{const me=guest(token,headers);assert.equal((await me({action:'code'})).status,202);const seen=await me({action:'enter',code:codeOf(site.letters.at(-1))});assert.equal(seen.status,200,seen.message);return Object.assign(me,{view:seen.view})};
  return {site,boss:{...boss,space,save},alice,portal,quote,guest,link,enter,codeOf,row:id=>JSON.parse(site.sqlite.prepare('SELECT payload FROM records WHERE id=?').get(id).payload),asks:()=>site.sqlite.prepare("SELECT payload FROM records WHERE kind='ask' ORDER BY rowid").all().map(r=>JSON.parse(r.payload))};
}
