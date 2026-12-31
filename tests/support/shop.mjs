import assert from 'node:assert/strict';
import {openSite} from './site.mjs';
import {newPerson,newVisit,today,total} from '../../app/model.ts';
import {newCompany} from '../../app/company.ts';
import {newDraft} from '../../app/invoicing.ts';
import {kept} from '../../app/payments.ts';

// Une entreprise prête, sur le vrai code du serveur, et les gestes d'argent de son écran.
export const day=today();
export const firm={...newCompany(),rev:1,name:'Martin Plomberie',contact:'Léa Martin',trade:'plombier'};
export const client={...newPerson(),name:'Cliente de contrôle',street:'3 rue des Lilas',city:'68100 Mulhouse',email:'cliente@exemple.fr'};
export const work=(more={})=>({...newVisit(day,client.id),label:'Dépannage',state:'fini',price:6500,travel:1000,...more});
export const seller={kind:'issuer',rev:0,legal:'Martin Plomberie',form:'EI',companyType:'',capital:'',siren:'123456782',address:'12 rue du Test\n68000 Colmar',email:'',tax:'franchise',vatId:'',debits:false,instructions:'Virement',mentions:'',prefix:'F-',initial:1,delay:30};
export const vat={...seller,tax:'tva',vatId:'FR00123456782'};

// « issuer » à null : l'identité légale de l'entreprise n'est pas remplie.
export const bench=()=>openSite('artisan@exemple.fr voisin@exemple.fr');
export async function shop(issuer=seller,site=bench(),email='artisan@exemple.fr'){
  const user=await site.enter(email);
  await user.company({...firm,rev:0});
  const {space}=await user.read(),send=async body=>{const r=await user.send(body,space);return {status:r.status,...await r.json()}};
  const log=async()=>(await user.read()).payments;
  // Le navigateur annonce le numéro attendu : celui qui suit la dernière ligne qu'il connaît.
  const next=async command=>({seq:(await log()).length+1,...command});
  const me={site,user,send,log,read:user.read,write:(row,remove=false)=>send({row,remove}),bill:billing=>send({billing}),
    pay:async command=>send({payment:await next(command)}),advance:async command=>send({deposit:await next(command)})};
  assert.equal((await me.write(client)).status,200);
  if(issuer)assert.equal((await me.bill({action:'seller',value:issuer})).status,200);
  return me;
}
export const take=(v,more={})=>({action:'take',target:v.id,rev:v.rev,day,method:'Carte',amount:total(v),...more});
export const cancel=(entry,more={})=>({action:'cancel',target:entry.target,original:entry.seq,reason:'Mauvais montant',...more});
export const refund=(v,amount,more={})=>({action:'refund',target:v.id,rev:v.rev,day,method:'Virement',amount,reason:'Geste commercial',...more});
// Un brouillon enregistré, puis émis au numéro suivant de la série. « lines » remplace le détail de la fiche.
export async function invoice(me,v,{quote,lines,...more}={}){
  const {book,payments}=await me.read(),{issuer}=book,rev=book.drafts.find(d=>d.visitId===v.id)?.rev??0,value={...newDraft(v,client,issuer,day,quote),rev,...(lines&&{lines})};
  assert.equal((await me.bill({action:'draft',value,visitRev:v.rev,issuerRev:issuer.rev})).status,200);
  const {item,...answer}=await me.bill({action:'issue',visitId:v.id,visitRev:v.rev,issuerRev:issuer.rev,draftRev:rev+1,day,seq:(book.docs[0]?.seq??0)+1,confirmed:true,prepaid:v.quote?kept({payments},v.quote):0,...more});
  assert.equal(answer.status,200,answer.message);
  return item;
}
export const credit=(v,bill,seq=bill.seq+1)=>({action:'credit',visitId:v.id,visitRev:v.rev,invoiceId:bill.id,day,seq,reason:'Erreur',confirmed:true});
// Un avoir partiel. Chaque part est une somme, avec son taux de TVA s'il y en a un.
export const rebate=(v,bill,parts,more={})=>({action:'rebate',visitId:v.id,visitRev:v.rev,invoiceId:bill.id,day,seq:bill.seq+1,reason:'Geste commercial',confirmed:true,amounts:parts.map(([amount,rate=0])=>({rate,amount})),...more});

// Un autre appareil écrit juste entre la lecture et l'écriture du serveur. « skip » : combien d'écritures groupées passent d'abord.
export function interrupted(db,action,skip=0){
  let done=false,left=skip;const first=async()=>{if(left-->0||done)return;done=true;await action()};
  return {
    prepare:sql=>({bind:(...values)=>{const s=db.prepare(sql).bind(...values);return {...s,run:async()=>{await first();return s.run()}}}}),
    batch:async statements=>{await first();return db.batch(statements)}
  };
}
