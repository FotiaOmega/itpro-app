// Le vrai code du serveur, une vraie base SQLite, et des milliers de gestes dans le désordre.
import {run,ok,eq,count} from './outils.mjs';

import {shop,seller,vat,client,work,day,take,cancel,refund,credit,rebate} from '../support/shop.mjs';
import {newQuote,accept,jobFrom,quoteTotal} from '../../app/quotes.ts';
import {recordSchema,newPerson,newTask,newDevice,newExpense,total,arrange} from '../../app/model.ts';
import {newDraft,currentBills,nextSeq,billTotal,bookSchema,sums} from '../../app/invoicing.ts';
import {balance,brokenAt,kept} from '../../app/payments.ts';
import {rest} from '../../app/rebate.ts';
import {newCompany} from '../../app/company.ts';

const S='Serveur : argent';
// Après chaque geste, toute la comptabilité est relue.
async function audit(me,doing){
  const all=await me.read(),{book,payments}=all;ok(Array.isArray(all.rows),doing+' : lecture impossible');
  for(const row of all.rows){const p=recordSchema.safeParse(row);ok(p.success,doing+' : fiche illisible '+JSON.stringify(p.error?.issues))}
  ok(bookSchema.safeParse(book).success,doing+' : registre illisible '+JSON.stringify(bookSchema.safeParse(book).error?.issues?.slice(0,2)));
  book.docs.forEach((b,i)=>eq(b.seq,book.docs.length-i,doing+' : numéro de facture'));eq(await brokenAt(payments),0,doing+' : journal');
  const rows=arrange(all.rows,payments);
  for(const v of rows.visits){
    const m=balance(rows,v,book.docs),bill=currentBills(book).get(v.id);
    for(const [k,n] of Object.entries(m))if(k!=='settled')ok(Number.isInteger(n)&&n>=0,doing+' : '+k+' = '+n);
    ok(m.owed<=m.due,doing+' : dû '+m.owed+' > '+m.due);
    if(bill&&v.state==='fini'){const less=book.docs.filter(c=>c.left&&c.original===bill.number).reduce((n,c)=>n+billTotal(c),0);eq(m.due,total(v)-less,doing+' : reste facturé')}
  }
  for(const q of rows.quotes)ok(kept(rows,q.id)>=0&&kept(rows,q.id)<=quoteTotal(q),doing+' : acomptes '+kept(rows,q.id));
  for(const b of book.docs)if(b.kind==='invoice'&&b.issuer.tax==='tva'){const t=sums(b.draft.lines),p=sums((b.deposits??[]).flatMap(d=>d.lines));ok(t.net-p.net>=0&&t.tax-p.tax>=0,doing+' : TVA ou HT négatif sur '+b.number)}
  return {...all,store:rows};
}
let gestures=0,accepted=0;const refusals=new Map();
await run(S,'suites de 40 gestes au hasard (devis, acomptes, travaux, factures, avoirs, remboursements), comptes relus après chaque geste',900,async r=>{
  const taxed=r.chance(.5),me=await shop(taxed?vat:seller),rate=()=>taxed?r.pick([550,1000,2000]):0;let all=await audit(me,'départ');
  for(let n=0;n<40;n++){
    const {store,book,payments}=all,visits=store.visits,quotes=store.quotes,v=r.pick(visits),q=r.pick(quotes),bill=v&&currentBills(book).get(v.id),seq=nextSeq(book);
    const act=r.pick(['quote','accept','job','visit','finish','draft','draft','issue','issue','credit','rebate','take','take','refund','cancel','advance','advance','undo','drop','edit','annul','archive','remove','sign']);
    let a={status:0};
    if(act==='quote'){a=await me.write({...newQuote({...newCompany(),trade:'plombier'},day,client.id,all.book.issuer),label:'Devis '+n,lines:Array.from({length:r.int(1,5)},()=>({label:'L',qty:r.pick([1,2,r.int(1,900)/100]),unit:r.int(1,90000),rate:rate()})),deposit:30})}
    else if(act==='accept'&&q)a=await me.write(accept(q,{accepted:day,signer:'Client',signature:r.chance(.5)?'M1 1L2 2':''},book.issuer,client));
    else if(act==='job'&&q)a=await me.write({...jobFrom(q,day),...(r.chance(.6)?{state:'fini'}:{})});
    else if(act==='visit')a=await me.write(work({id:r.guid(),price:r.int(0,90000),travel:r.pick([0,500]),state:r.pick(['plan','fini','actif'])}));
    else if(act==='finish'&&v)a=await me.write({...v,state:'fini'});
    else if(act==='annul'&&v)a=await me.write({...v,state:'annule'});
    else if(act==='edit'&&v)a=await me.write({...v,price:r.int(0,90000)});
    else if(act==='sign'&&v)a=await me.write({...v,state:'fini',signature:'M1 1L2 2',signer:'X',work:'Fait'});
    else if(act==='remove'&&(v||q))a=await me.write(r.pick([v,q].filter(Boolean)),true);
    else if(act==='drop'&&q)a=await me.write({...q,refused:day});
    else if(act==='draft'&&v)a=await me.bill({action:'draft',visitRev:v.rev,issuerRev:book.issuer.rev,value:{...newDraft(v,client,book.issuer,day,quotes.find(x=>x.id===v.quote)),rev:book.drafts.find(d=>d.visitId===v.id)?.rev??0}});
    else if(act==='issue'&&v){const d=book.drafts.find(d=>d.visitId===v.id);a=await me.bill({action:'issue',visitId:v.id,visitRev:v.rev,issuerRev:book.issuer.rev,draftRev:d?.rev??0,day,seq,confirmed:true,prepaid:v.quote?kept({payments},v.quote):0})}
    else if(act==='credit'&&bill)a=await me.bill(credit(v,bill,seq));
    else if(act==='rebate'&&bill){const free=rest(bill,book.docs);if(free.length)a=await me.bill({...rebate(v,bill,free.filter(()=>r.chance(.7)).map(s=>[r.int(1,s.amount+(r.chance(.1)?5:0)),s.rate])),seq})}
    else if(act==='take'&&v)a=await me.pay(take(v,{amount:r.int(1,Math.max(1,total(v)+(r.chance(.2)?500:0))),...(taxed?{rate:rate()}:{})}));
    else if(act==='refund'&&v)a=await me.pay(refund(v,r.int(1,Math.max(1,total(v)))));
    else if(act==='cancel'&&payments.length){const p=r.pick(payments);if(visits.some(x=>x.id===p.target))a=await me.pay(cancel(p))}
    else if(act==='advance'&&q)a=await me.advance({action:'take',quote:q.id,day,method:'Carte',amount:r.int(1,quoteTotal(q)),...(r.chance(.8)?{bill:{seq,buyer:client.name,address:client.street,business:false,buyerSiren:'',buyerVat:'',purchase:'',operation:'Prestations de services'}}:{})});
    else if(act==='undo'&&q){const p=r.pick(payments.filter(p=>p.target===q.id&&p.action==='take'));if(p){const b=book.docs.find(b=>b.deposit?.entry===p.seq);a=await me.advance({action:r.pick(['cancel','refund']),quote:q.id,original:p.seq,reason:'x',...(b?{credit:seq}:{})});if(a.status===422)a=await me.advance({action:'refund',day,method:'Virement',quote:q.id,original:p.seq,reason:'x',...(b?{credit:seq}:{})})}}
    else if(act==='archive'&&payments.length)a=await me.pay({action:'archive',period:'',last:payments.at(-1).seq});
    if(!a.status)continue;gestures++;if(a.status===200)accepted++;else{const k=act+' '+a.status+' '+(a.message??'').slice(0,60);refusals.set(k,(refusals.get(k)??0)+1)}
    ok(a.status<500,act+' : '+a.status+' '+a.message);all=await audit(me,act);
  }
});
count('Serveur : argent','gestes au hasard, chacun suivi d’une relecture complète des comptes',gestures);
console.log('        gestes joués : '+gestures+', acceptés : '+accepted+', motifs de refus différents : '+refusals.size);

const C='Accès simultanés';
const burst=(n,f)=>Promise.all(Array.from({length:n},(_,i)=>f(i)));
await run(C,'le même règlement envoyé 2 à 8 fois en même temps : une seule ligne',200,async r=>{const me=await shop(),v=work({id:r.guid()});v.rev=1;await me.write({...v,rev:0});const n=r.int(2,8),out=await burst(n,()=>me.send({payment:{seq:1,...take(v)}}));eq(out.filter(a=>a.status===200).length,1);eq((await me.log()).length,1)});
await run(C,'la même facture émise 2 à 8 fois en même temps : un seul numéro',150,async r=>{const me=await shop(),v=work({id:r.guid()});await me.write(v);v.rev=1;await me.bill({action:'draft',value:newDraft(v,client,seller,day),visitRev:1,issuerRev:1});const out=await burst(r.int(2,8),()=>me.bill({action:'issue',visitId:v.id,visitRev:1,issuerRev:1,draftRev:1,day,seq:1,confirmed:true,prepaid:0}));eq(out.filter(a=>a.status===200).length,1);eq((await me.read()).book.docs.length,1)});
await run(C,'devis créés en même temps : des numéros qui se suivent, sans doublon',150,async r=>{const me=await shop(),n=r.int(2,10);await burst(n,()=>me.write({...newQuote({...newCompany(),trade:'plombier'},day,client.id,seller),label:'x',lines:[{label:'L',qty:1,unit:100,rate:0}]}));eq((await me.read()).rows.filter(x=>x.kind==='quote').map(q=>q.seq).sort((a,b)=>a-b).join(),Array.from({length:n},(_,i)=>i+1).join())});
await run(C,'la même fiche modifiée depuis plusieurs appareils : une seule version gagne',200,async r=>{const me=await shop(),n=r.int(2,8),out=await burst(n,i=>me.write({...client,rev:1,name:'Appareil '+i}));eq(out.filter(a=>a.status===200).length,1);eq((await me.read()).rows.find(x=>x.id===client.id).rev,2)});
await run(C,'fermeture du compte pendant des écritures : rien n’entre après',100,async()=>{const me=await shop(),{space}=await me.read();const jobs=[me.user.closing(true,space),...Array.from({length:6},()=>me.write({...newExpense(day),label:'x',amount:100}))];await Promise.all(jobs);const n=me.site.count('records');eq((await me.write({...newExpense(day),label:'y',amount:100})).status,412);eq(me.site.count('records'),n)});
await run(C,'client effacé pendant qu’on lui ajoute un dossier : jamais de dossier orphelin',200,async r=>{const me=await shop(),v=work({id:r.guid()});await Promise.all(r.chance(.5)?[me.write(v),me.write({...client,rev:1},true)]:[me.write({...client,rev:1},true),me.write(v)]);const {rows}=await me.read();ok(!(rows.some(x=>x.id===v.id)&&!rows.some(x=>x.id===client.id)),'orphelin')});

const P='Données personnelles';
await run(P,'un client effacé ne laisse son nom nulle part dans la base',60,async r=>{
  const me=await shop(),name='Zyx'+r.guid().slice(0,8),p={...newPerson(),name,street:'Rue '+name,city:'68100 M'};await me.write(p);
  const v=work({id:r.guid(),clientId:p.id}),d={...newDevice(p.id),label:'Chaudière'},t=newTask(day,p.id,'Rappeler'),q={...newQuote({...newCompany(),trade:'plombier'},day,p.id,seller),label:'x',lines:[{label:'L',qty:1,unit:100,rate:0}]};
  const kinds=[];for(const [k,row] of [['device',d],['task',t],['quote',q]])if(r.chance(.5)){await me.write(row);kinds.push(k)}
  const draft=r.chance(.5);await me.write(v);if(draft){eq((await me.bill({action:'draft',value:newDraft({...v,rev:1},p,seller,day),visitRev:1,issuerRev:1})).status,200);kinds.push('brouillon de facture')}
  const {rows}=await me.read();for(const row of rows.filter(x=>x.clientId===p.id))eq((await me.write(row,true)).status,200,'effacer '+row.kind);
  eq((await me.write({...p,rev:1},true)).status,200,'effacer client');
  const left=me.site.sqlite.prepare("SELECT id,kind FROM records WHERE payload LIKE ?").all('%'+name+'%');ok(!left.length,'reste dans : '+left.map(x=>x.kind)+' (fiches : '+kinds+')');
});
await run(P,'compte fermé depuis plus de 30 jours : plus rien dans aucune table ; un jour trop tôt : tout est là',60,async r=>{
  const me=await shop(),{space}=await me.read(),v=work({id:r.guid()});await me.write(v);const now=Date.now();await me.user.closing(true,space);const n=me.site.count('records');
  me.site.sqlite.prepare('UPDATE companies SET closed=?').run(now-r.int(1,29)*86400000);await me.site.night(now);eq(me.site.count('records'),n,'trop tôt');
  me.site.sqlite.prepare('UPDATE companies SET closed=?').run(now-r.int(32,60)*86400000);await me.site.night(now);for(const t of ['records','companies','members','accounts','agreements','sessions'])eq(me.site.count(t),0,t);
});
