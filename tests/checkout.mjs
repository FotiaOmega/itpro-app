import {createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {duesFor,holdDays,payDays,payMessage} from '../app/checkout.ts';
import {newCompany} from '../app/company.ts';
import {french} from '../app/clientWords.ts';
import {newDraft,nextSeq} from '../app/invoicing.ts';
import {arrange,newPerson,newVisit,shift,today,total} from '../app/model.ts';
import {balance,brokenAt} from '../app/payments.ts';
import {offers} from '../app/plans.ts';
import {accept,jobFrom,newQuote,quoteTerms} from '../app/quotes.ts';
import {callOut} from '../app/rush.ts';
import {cashierFor,simulatedCashier,stripeCashier} from '../lib/cashier.ts';
import {checkoutNews} from '../lib/checkout-service.ts';
import {tillFor} from '../lib/till.ts';
import {openSite,post} from './support/site.mjs';
import {interrupted,seller as issuer} from './support/shop.mjs';

// Payer en ligne. Tout est faux ici : la caisse simulée répond ce qu'on lui demande, et Stripe est joué par une fonction du test.
const wrangler=ts.parseConfigFileTextToJson('wrangler.jsonc',readFileSync('wrangler.jsonc','utf8')).config;
const day=today(),ink='M10,10L60,40L120,20L180,60L220,30',firm={...newCompany(),name:'Martin Plomberie',contact:'Paul Martin',address:'12 rue du Test\n68000 Colmar',phone:'0600000000',email:'contact@martin.fr',trade:'plombier'};
async function shop({cashier=simulatedCashier,profile=firm}={}){
  const site=openSite('patron@exemple.fr voisin@exemple.fr lea@exemple.fr'),boss=await site.enter('patron@exemple.fr');site.cashier=cashier;await boss.company({...profile,modules:[...profile.modules,'team']});const {space}=await boss.read();
  assert.equal((await boss.send({billing:{action:'seller',value:issuer}},space)).status,200);const seller=(await boss.read()).book.issuer;
  const write=async(row,remove=false)=>{const r=await boss.write(row,space,remove);return {status:r.status,...await r.json()}},save=async(row,remove)=>{const r=await write(row,remove);assert.equal(r.status,200,r.message);return r.row};
  const alice=await save({...newPerson(),name:'Alice SECRET',street:'2 rue du Port',city:'68300 Saint-Louis',phone:'0611111111',email:'alice@client.fr'}),line=(label,unit)=>({label,qty:1,unit,rate:0});
  const guest=site.browser(),ask=async(body,{from=boss.call,at=space}={})=>{const r=await from('/api/checkout',post(body,at?{'X-App-Space':at}:{}));return {status:r.status,...await r.json()}},pay=body=>ask(body,{from:guest,at:''});
  const signed=async(more={},person=alice)=>{const q=await save({...newQuote(profile,day,person.id,seller),label:'Salle de bain',place:'workshop',lines:[line('Pose',100000)],deposit:30,...more});return save(accept(q,{accepted:day,signer:'Alice SECRET',signature:ink},seller,person))};
  const billed=async(price=21500)=>{
    const job=await save({...newVisit(day,alice.id),label:'Fuite',price,state:'fini',work:'Joint changé.'}),{book}=await boss.read(),facts={visitRev:job.rev,issuerRev:book.issuer.rev},send=async billing=>{const r=await boss.send({billing},space),out=await r.json();assert.equal(r.status,200,out.message);return out};
    await send({action:'draft',value:newDraft(job,alice,book.issuer,day),...facts});const {item}=await send({action:'issue',visitId:job.id,draftRev:1,day,seq:nextSeq(book),confirmed:true,prepaid:0,...facts});return {job,bill:item};
  };
  const link=async target=>{const r=await ask({action:'link',target});assert.equal(r.status,200,r.message);return r.token},raw=id=>JSON.parse(site.sqlite.prepare('SELECT payload FROM records WHERE id=?').get(id).payload);
  const online=()=>site.sqlite.prepare("SELECT payload FROM records WHERE kind='online' ORDER BY rowid").all().map(r=>JSON.parse(r.payload)),journal=async()=>(await boss.read()).payments;
  // Tout le chemin du client, avec la caisse simulée.
  const through=async(token,about,{times=1,ok=true}={})=>{const started=await pay({action:'start',token,about,times});assert.equal(started.status,200,started.message);return pay({action:'test',token,id:started.last.id,ok})};
  return {site,boss,space,seller,write,save,alice,ask,pay,signed,billed,link,raw,online,journal,through,guest};
}
test('Sans caisse, rien ne se propose et rien ne s’ouvre',async()=>{
  const me=await shop({cashier:null}),q=await me.signed();assert.equal((await me.boss.read()).cashier,undefined);
  const no=await me.ask({action:'link',target:q.id});assert.deepEqual([no.status,me.site.sqlite.prepare("SELECT COUNT(*) AS n FROM passes WHERE kind='pay'").get().n],[422,0]);
  const other=await shop();assert.deepEqual((await other.boss.read()).cashier,{test:true,times:true,hold:true});const token=await other.link((await other.signed()).id);other.site.cashier=null;assert.equal((await other.pay({action:'open',token})).status,404);
});
test('Une clé de production n’ouvre rien, et la caisse simulée ne s’allume que par un réglage absent du projet',()=>{
  const home='http://localhost:5173/api/checkout';assert.equal(cashierFor({},home),null);assert.equal(cashierFor({CAISSE:'simulation'},home).name,'simulation');assert.equal(cashierFor({CAISSE_STRIPE_CLE:'sk_live_abc',CAISSE_STRIPE_SIGNATURE:'whsec_x'},home),null);assert.equal(cashierFor({CAISSE_STRIPE_CLE:'sk_test_abc'},home),null);assert.equal(cashierFor({CAISSE_STRIPE_CLE:'sk_test_abc',CAISSE_STRIPE_SIGNATURE:'whsec_x'},home).name,'stripe');
  // Même allumée par erreur, elle ne répond pas à une vraie adresse. La version d'essai, faite pour de fausses fiches, l'accepte.
  const at=url=>cashierFor({CAISSE:'simulation'},url)?.name??null,till=url=>tillFor({PAIEMENT:'simulation'},url)?.name??null,trial='https://'+wrangler.env.essai.routes[0].pattern+'/api/checkout';
  for(const ask of [at,till])assert.deepEqual([home,'http://127.0.0.1:4000/',trial,'https://arwetowa.fr/','https://localhost.arwetowa.fr/',trial.replace('.com/','.com.pirate.fr/')].map(ask),['simulation','simulation','simulation',null,null,null]);
  // Une fausse caisse en ligne écrirait de faux règlements dans un vrai journal.
  assert.doesNotMatch(readFileSync('wrangler.jsonc','utf8'),/CAISSE|PAIEMENT/);
  // Aucune page d'Arwetowa ne demande un numéro de carte.
  for(const file of ['app/PayDoor.tsx','app/CheckoutView.tsx'])assert.doesNotMatch(readFileSync(file,'utf8'),/cc-number|cc-csc|cardnumber|cryptogramme/i,file);
});
test('Un client paie l’acompte ou tout son devis, jamais avant le huitième jour, et une facture seulement tant qu’elle est due',()=>{
  const person={...newPerson(),rev:1,name:'Alice'},seller={...issuer,rev:1},q={...accept({...newQuote(firm,day,person.id,seller),rev:1,seq:4,label:'Salle de bain',lines:[{label:'Pose',qty:1,unit:100000,rate:0}],deposit:30,withdrawal:'services'},{accepted:day,signer:'Alice',signature:ink},seller,person),rev:2},book={issuer:seller,drafts:[],docs:[]};
  const of=(one,who=person,more=[])=>duesFor(arrange([who,one,...more]),book,one.id,day)?.dues.map(d=>[d.about,d.amount,d.from]);
  assert.deepEqual(of(q),[['acompte',30000,shift(day,8)],['devis',100000,shift(day,8)]]);assert.deepEqual(of({...q,withdrawal:'',deposit:0}),[['devis',100000,day]]);
  // Un professionnel veut une facture d'acompte à son SIREN : elle ne se fabrique pas toute seule.
  assert.deepEqual(of(q,{...person,plan:'Professionnel'}),[]);assert.deepEqual(of({...q,refused:day}),[]);
  // Un ajout se paie avec la facture du travail.
  const job={...jobFrom(q,day),rev:1};assert.deepEqual(of({...q,job:job.id,deposit:0},person,[job]),[]);assert.deepEqual(of(q,person,[{...job,state:'fini',work:'Fait.'}]),[]);
  assert.equal(duesFor(arrange([person]),book,crypto.randomUUID(),day),null);
  // Une urgence abandonnée ne bloque plus rien.
  const trip={...newVisit(day,person.id),rev:1},rush={...q,job:trip.id,urgent:true,hold:true,withdrawal:'',deposit:0};assert.deepEqual(of(rush,person,[trip]),[['urgence',100000,day]]);assert.deepEqual(of({...rush,refused:day},person,[trip]),[]);assert.deepEqual(of(rush,person,[{...trip,state:'annule'}]),[]);
});
test('La page dit quand payer, et le serveur refuse avant',async()=>{
  const me=await shop(),q=await me.signed({withdrawal:'services'}),token=await me.link(q.id);assert.deepEqual((await me.pay({action:'open',token})).dues.map(d=>d.from),[shift(day,8),shift(day,8)]);const early=await me.pay({action:'start',token,about:'acompte',times:1});assert.equal(early.status,422);assert.match(early.message,/à partir du/);assert.equal(me.online().length,0);
});
test('Un acompte payé en ligne entre au journal avec sa facture, une seule fois',async()=>{
  const me=await shop(),q=await me.signed(),token=await me.link(q.id),seen=await me.pay({action:'open',token});assert.equal(seen.status,200,seen.message);
  assert.deepEqual([seen.dues.map(d=>[d.about,d.amount,d.shares]),seen.test,seen.last,seen.from.name],[[['acompte',30000,[1,3,4]],['devis',100000,[1,3,4]]],true,null,'Martin Plomberie']);assert.doesNotMatch(JSON.stringify(seen),/SECRET|0611111111|rue du Port/);
  const started=await me.pay({action:'start',token,about:'acompte',times:1});assert.deepEqual([started.last.state,started.last.amount,started.url??''],['ouvert',30000,'']);assert.equal((await me.journal()).length,0,'une page ouverte ne paie rien');
  const done=await me.pay({action:'test',token,id:started.last.id,ok:true});assert.equal(done.status,200,done.message);assert.deepEqual([done.last.state,done.last.amount],['paye',30000]);
  const [entry]=await me.journal(),{book}=await me.boss.read(),[bill]=book.docs;assert.deepEqual([entry.action,entry.target,entry.amount,entry.method,entry.doc],['take',q.id,30000,'Carte',bill.number]);assert.equal(bill.deposit.entry,1);assert.deepEqual([me.online()[0].state,me.online()[0].entry,me.online()[0].got,me.online()[0].rev],['paye',1,30000,2]);
  // Le même essai rejoué, et une seconde page : il reste le solde, rien de plus.
  assert.equal((await me.pay({action:'test',token,id:started.last.id,ok:true})).status,409);assert.equal((await me.journal()).length,1);
  const next=await me.pay({action:'open',token});assert.deepEqual(next.dues.map(d=>[d.about,d.amount]),[['devis',70000]]);assert.equal(await brokenAt(await me.journal()),0);assert.ok(!/\d\.0[,}]/.test(JSON.stringify(me.site.sqlite.prepare("SELECT payload FROM records WHERE kind='online'").all())));
  // L'artisan est prévenu, sans ce que le client a payé ailleurs.
  assert.ok(me.site.letters.some(l=>l.to==='patron@exemple.fr'&&/300/.test(l.text)&&/Acompte/i.test(l.subject+l.text)));
});
test('En trois ou quatre fois, l’artisan reçoit tout, et la page porte la phrase de la loi sur le crédit',async()=>{
  const me=await shop(),q=await me.signed(),token=await me.link(q.id),done=await me.through(token,'devis',{times:4});assert.equal(done.status,200,done.message);assert.deepEqual([done.last.state,done.last.times],['paye',4]);
  assert.deepEqual((await me.journal()).map(p=>p.amount),[100000]);assert.deepEqual((await me.pay({action:'open',token})).dues,[]);
  assert.equal(french.pay.credit.replace(/\u00a0/g,' '),'Attention ! Un crédit coûte de l’argent et doit être remboursé.');
  // Un prestataire qui ne sait pas le faire ne le propose pas.
  const plain=await shop({cashier:{...simulatedCashier,times:false}}),one=await plain.link((await plain.signed()).id);assert.deepEqual((await plain.pay({action:'open',token:one})).dues[0].shares,[1]);assert.equal((await plain.pay({action:'start',token:one,about:'acompte',times:3})).status,422);
});
test('Une facture se paie en ligne, et son règlement s’arrête à ce qui reste dû',async()=>{
  const me=await shop(),{job,bill}=await me.billed(),token=await me.link(job.id),seen=await me.pay({action:'open',token});assert.deepEqual([seen.dues.map(d=>[d.about,d.amount]),seen.doc],[[['facture',21500]],bill.number]);
  const done=await me.through(token,'facture');assert.equal(done.status,200,done.message);const {payments,book,rows}=await me.boss.read();assert.deepEqual(payments.map(p=>[p.target,p.amount,p.doc]),[[job.id,21500,bill.number]]);assert.equal(balance({payments},rows.find(r=>r.id===job.id),book.docs).owed,0);
  assert.equal((await me.pay({action:'start',token,about:'facture',times:1})).status,409,'plus rien à payer');
});
test('Un refus ne change rien, et le client recommence',async()=>{
  const me=await shop(),q=await me.signed(),token=await me.link(q.id),no=await me.through(token,'acompte',{ok:false});assert.deepEqual([no.status,no.last.state],[200,'refuse']);assert.equal((await me.journal()).length,0);
  const yes=await me.through(token,'acompte');assert.equal(yes.last.state,'paye');assert.deepEqual(me.online().map(o=>o.state),['refuse','paye']);
  // Une seconde page remplace la première.
  const other=await shop(),again=await other.link((await other.signed()).id);await other.pay({action:'start',token:again,about:'acompte',times:1});await other.pay({action:'start',token:again,about:'devis',times:1});assert.deepEqual(other.online().map(o=>o.state),['perime','ouvert']);
});
test('De l’argent arrivé en trop se met à part : le journal ne ment pas, et l’artisan le voit',async()=>{
  const me=await shop(),{job}=await me.billed(),token=await me.link(job.id),started=await me.pay({action:'start',token,about:'facture',times:1});
  // Le client paie en espèces pendant que sa page est ouverte.
  const cash=await me.boss.send({payment:{action:'take',seq:1,target:job.id,rev:job.rev,day,method:'Espèces',amount:21500}},me.space);assert.equal(cash.status,200,await cash.text());
  const late=await me.pay({action:'test',token,id:started.last.id,ok:true});assert.deepEqual([late.status,late.last.state],[200,'apart']);assert.equal((await me.journal()).length,1);assert.equal(me.online()[0].got,21500);
});
async function rushed(me,more={}){
  const {visit,quote}=callOut(firm,me.seller,{clientId:me.alice.id,label:'Fuite sous évier',price:12000,trip:3500,minutes:60,date:day,time:'20:30',address:'',rate:0,surcharge:{percent:50,reason:'soir et nuit',travel:false},day,hold:true,...more}),job=await me.save(visit),q=await me.save(accept(await me.save(quote),{accepted:day,signer:'Alice SECRET',signature:''},me.seller,me.alice));return {job:me.raw(job.id),q};
}
test('Une urgence bloque la somme sur la carte : rien n’est encaissé avant la fin du travail',async()=>{
  const me=await shop(),{job,q}=await rushed(me);assert.match(quoteTerms(q,me.seller,'Alice').join('\n'),/bloquée/);const token=await me.link(q.id),seen=await me.pay({action:'open',token});assert.deepEqual(seen.dues.map(d=>[d.about,d.amount,d.shares]),[['urgence',21500,[1]]]);assert.equal((await me.pay({action:'start',token,about:'urgence',times:3})).status,422);
  const held=await me.through(token,'urgence');assert.deepEqual([held.last.state,held.last.until],['bloque',shift(day,holdDays)]);assert.equal((await me.journal()).length,0);assert.deepEqual((await me.pay({action:'open',token})).dues,[],'une seule empreinte');
  const [o]=me.online(),early=await me.ask({action:'capture',id:o.id,amount:21500});assert.equal(early.status,422,'le travail n’est pas terminé');assert.match(early.message,/Termine d’abord/);
  const done=await me.save({...me.raw(job.id),state:'fini',work:'Joint changé.'});assert.equal(total(done),21500);assert.equal((await me.ask({action:'capture',id:o.id,amount:21501})).status,422);
  const caught=await me.ask({action:'capture',id:o.id,amount:21500});assert.equal(caught.status,200,caught.message);assert.deepEqual([caught.row.state,caught.row.got,caught.row.entry],['paye',21500,1]);assert.deepEqual((await me.journal()).map(p=>[p.target,p.amount,p.method]),[[job.id,21500,'Carte']]);
  assert.equal((await me.ask({action:'capture',id:o.id,amount:21500})).status,409);assert.equal((await me.journal()).length,1);
});
test('Une somme bloquée se libère, ou s’encaisse en partie. Libérée, elle ne s’encaisse plus',async()=>{
  const me=await shop(),{q}=await rushed(me),token=await me.link(q.id);await me.through(token,'urgence');const [o]=me.online(),free=await me.ask({action:'release',id:o.id});assert.equal(free.status,200,free.message);assert.equal(free.row.state,'libere');assert.equal((await me.ask({action:'capture',id:o.id,amount:100})).status,409);assert.equal((await me.ask({action:'release',id:o.id})).status,409);
  // Des travaux en plus acceptés sur place : la somme bloquée, elle, n'a pas grandi.
  const more=await shop(),three=await rushed(more);await more.through(await more.link(three.q.id),'urgence');const extra=await more.save({...newQuote(firm,day,more.alice.id,more.seller),job:three.job.id,label:'Vanne',place:'onsite',lines:[{label:'Vanne',qty:1,unit:8500,rate:0}]});await more.save(accept(extra,{accepted:day,signer:'Alice SECRET',signature:ink},more.seller,more.alice));
  await more.save({...more.raw(three.job.id),state:'fini',work:'Fait.'});assert.equal(total(more.raw(three.job.id)),30000);assert.equal((await more.ask({action:'capture',id:more.online()[0].id,amount:25000})).status,422);assert.equal((await more.ask({action:'capture',id:more.online()[0].id,amount:21500})).status,200);
  const part=await shop(),two=await rushed(part);await part.through(await part.link(two.q.id),'urgence');await part.save({...part.raw(two.job.id),state:'fini',work:'Fait.'});const some=await part.ask({action:'capture',id:part.online()[0].id,amount:15500});assert.equal(some.status,200,some.message);assert.deepEqual((await part.journal()).map(p=>p.amount),[15500]);
});
test('Le client d’un dépannage passe de l’accord à la carte, et celui d’un espace client de sa facture au paiement',async()=>{
  const me=await shop(),{visit,quote}=callOut(firm,me.seller,{clientId:me.alice.id,label:'Fuite',price:12000,trip:0,minutes:60,date:day,time:'20:30',address:'',rate:0,surcharge:null,day,hold:true}),addon=async(body,from=me.guest,at='')=>{const r=await from('/api/addon',post(body,at?{'X-App-Space':at}:{}));return {status:r.status,...await r.json()}};
  await me.save(visit);const q=await me.save({...quote,shared:day}),{token}=await addon({action:'make',quote:q.id},me.boss.call,me.space),before=await addon({action:'open',token});assert.equal(before.pay,false,'d’abord l’accord');assert.equal((await addon({action:'pay',token})).status,422);
  const yes=await addon({action:'accept',token,rev:q.rev,signer:'Alice',early:false});assert.equal(yes.pay,true);const card=await addon({action:'pay',token});assert.equal(card.status,200,card.message);assert.equal((await me.through(card.token,'urgence')).last.state,'bloque');assert.equal((await addon({action:'open',token})).pay,false);
});
test('Un lien ne donne que son propre paiement : ni celui d’un autre client, ni celui d’une autre entreprise, ni sans le droit d’encaisser',async()=>{
  const me=await shop(),q=await me.signed(),token=await me.link(q.id),started=await me.pay({action:'start',token,about:'acompte',times:1}),other=await me.link((await me.billed()).job.id);assert.equal((await me.pay({action:'test',token:other,id:started.last.id,ok:true})).status,404,'le paiement d’une autre fiche');
  const foe=await me.site.enter('voisin@exemple.fr');await foe.company({...firm,name:'Voisin'});const there=(await foe.read()).space;assert.equal((await me.ask({action:'link',target:q.id},{from:foe.call,at:there})).status,404);assert.equal((await me.ask({action:'capture',id:me.online()[0].id,amount:100},{from:foe.call,at:there})).status,404);assert.equal((await me.ask({action:'link',target:q.id},{from:foe.call,at:me.space})).status,412);
  assert.equal((await me.pay({action:'open',token:'x'.repeat(32)})).status,404);assert.equal((await me.ask({action:'link',target:q.id},{from:me.guest})).status,401);
  // Une fiche de paiement ne s'écrit pas depuis un navigateur.
  const [o]=me.online();assert.notEqual((await me.write({...o,state:'paye',got:30000})).status,200);assert.notEqual((await me.write(o,true)).status,200,'ni ne s’efface');
  // Reprise d'une sauvegarde, elle se lit encore, et rien ne s'encaisse avec elle.
  const old=await me.write({...o,id:crypto.randomUUID(),rev:0,state:'bloque',about:'urgence'});assert.equal(old.status,200,old.message);assert.ok(old.row.restored);assert.equal((await me.ask({action:'capture',id:old.row.id,amount:100})).status,409);assert.equal((await me.journal()).length,0);
  me.site.sqlite.exec("UPDATE companies SET closed='"+new Date().toISOString()+"'");assert.equal((await me.pay({action:'open',token})).status,404);
});
test('Hors formule, un lien de paiement ne se prépare pas et ne s’ouvre plus. Un technicien n’encaisse pas',async()=>{
  const me=await shop(),q=await me.signed(),token=await me.link(q.id);me.site.offers={...offers,open:true};me.site.sqlite.exec("INSERT INTO subscriptions (company,plan,cycle,status,since,until) SELECT id,'essentiel','month','active',0,9999999999999 FROM companies");
  const no=await me.ask({action:'link',target:q.id});assert.equal(no.status,402);assert.equal((await me.pay({action:'open',token})).status,404);
  me.site.offers=undefined;const team=(who,body,at=me.space)=>who('/api/team',post(body,at?{'X-App-Space':at}:{})).then(async r=>({status:r.status,...await r.json()}));assert.equal((await team(me.boss.call,{action:'invite',name:'Léa',email:'lea@exemple.fr',role:'terrain',rights:''})).status,200);
  const lea=await me.site.enter('lea@exemple.fr'),{invites}=await lea.read();assert.equal((await team(lea.call,{action:'join',id:invites[0].id},'')).status,200);assert.equal((await me.ask({action:'link',target:q.id},{from:lea.call})).status,422);
});

// Stripe, joué par le test : ce qui lui est demandé, et ce qu'il annonce.
const secret='whsec_test',signedBy=(body,at=Date.now(),key=secret)=>'t='+Math.floor(at/1000)+',v1='+createHmac('sha256',key).update(Math.floor(at/1000)+'.'+body).digest('hex');
function stripe(){
  const calls=[],call=async(url,{method,headers,body})=>{const form=Object.fromEntries(new URLSearchParams(body));calls.push({path:url.replace('https://api.stripe.com/v1/',''),method,headers,form});return Response.json(url.endsWith('/sessions')?{id:'cs_test_1',url:'https://checkout.stripe.com/c/pay/cs_test_1'}:{id:'pi_1'})};
  return {calls,cashier:stripeCashier('sk_test_abc',secret,call)};
}
test('Stripe reçoit le montant, la fiche et rien du client. Une urgence se bloque, sans s’encaisser',async()=>{
  const {calls,cashier}=stripe(),order={company:'c1',account:'acct_1',id:'o1',label:'Acompte, devis D-000004',amount:30000,times:1,hold:false,back:'https://arwetowa.test'},opened=await cashier.open(order);
  assert.deepEqual(opened,{url:'https://checkout.stripe.com/c/pay/cs_test_1',key:'cs_test_1'});const {form,headers,path}=calls[0];assert.equal(path,'checkout/sessions');assert.equal(headers['Stripe-Account'],'acct_1');assert.equal(headers['Idempotency-Key'],'open:o1');
  assert.deepEqual([form.mode,form['line_items[0][price_data][unit_amount]'],form['line_items[0][price_data][currency]'],form['payment_intent_data[metadata][id]'],form['payment_intent_data[metadata][company]'],form['payment_method_types[0]'],form['payment_intent_data[capture_method]']],['payment','30000','eur','o1','c1','card',undefined]);assert.doesNotMatch(JSON.stringify(form),/Alice|client\.fr/);
  await cashier.open({...order,hold:true,account:''});assert.equal(calls[1].form['payment_intent_data[capture_method]'],'manual');assert.ok(!('Stripe-Account' in calls[1].headers));
  await cashier.capture({key:'pi_1',account:'acct_1',id:'o1',amount:15500});assert.deepEqual([calls[2].path,calls[2].form.amount_to_capture,calls[2].headers['Idempotency-Key']],['payment_intents/pi_1/capture','15500','capture:o1']);await cashier.release({key:'pi_1',account:'',id:'o1'});assert.equal(calls[3].path,'payment_intents/pi_1/cancel');
  await assert.rejects(stripeCashier('sk_test_abc',secret,async()=>Response.json({id:'cs_1',url:'https://faux.example/'})).open(order),/stripe_page/);await assert.rejects(stripeCashier('sk_test_abc',secret,async()=>Response.json({error:{message:'Alice'}},{status:402})).open(order),/^Error: stripe_402$/);
});
test('Un message de Stripe ne compte que signé, récent, et de l’argent d’essai',async()=>{
  const {cashier}=stripe(),event=(type,object,more={})=>JSON.stringify({id:'evt_1',type,created:1,livemode:false,data:{object:{id:'pi_1',metadata:{company:'c1',id:'o1'},...object}},...more}),read=(body,signature=signedBy(body))=>cashier.news(body,signature,Date.now());
  const paid=event('payment_intent.succeeded',{amount_received:30000});assert.deepEqual(await read(paid),{company:'c1',id:'o1',account:'',what:'paye',amount:30000,key:'pi_1'});
  assert.equal((await read(event('payment_intent.amount_capturable_updated',{amount_capturable:21500}))).what,'bloque');assert.equal((await read(event('payment_intent.canceled',{}))).what,'libere');assert.equal((await read(event('payment_intent.payment_failed',{}))).what,'refuse');assert.equal((await read(event('checkout.session.expired',{}))).what,'perime');
  assert.equal(await read(paid,signedBy(paid,Date.now(),'autre')),'refused');assert.equal(await read(paid,signedBy(paid,Date.now()-3600_000)),'refused');assert.equal(await read(paid,null),'refused');
  assert.equal(await read(event('payment_intent.succeeded',{amount_received:30000},{livemode:true})),null,'de l’argent vrai');assert.equal(await read(event('charge.refunded',{})),null);assert.equal(await read(event('payment_intent.succeeded',{metadata:{}})),null);
});
test('L’annonce de Stripe écrit la ligne du journal, une fois, même reçue deux fois ou dans le désordre',async()=>{
  const {cashier}=stripe(),me=await shop({cashier}),q=await me.signed(),token=await me.link(q.id),started=await me.pay({action:'start',token,about:'acompte',times:1});assert.equal(started.url,'https://checkout.stripe.com/c/pay/cs_test_1');assert.equal(started.test,false);
  assert.equal((await me.pay({action:'test',token,id:started.last.id,ok:true})).status,404,'aucun faux paiement avec un vrai prestataire');
  // Une page ouverte par la caisse simulée ne se valide plus une fois le vrai prestataire branché.
  const mixed=await shop(),there=await mixed.link((await mixed.signed()).id),fake=await mixed.pay({action:'start',token:there,about:'acompte',times:1});mixed.site.cashier=cashier;assert.equal((await mixed.pay({action:'test',token:there,id:fake.last.id,ok:true})).status,404);assert.equal((await mixed.journal()).length,0);
  const company=me.site.sqlite.prepare('SELECT id FROM companies').get().id,hook=async(type,object,{sign=signedBy,at=company,...more}={})=>{const body=JSON.stringify({id:'evt_'+type,type,created:1,livemode:false,data:{object:{id:'pi_1',metadata:{company:at,id:started.last.id},...object}},...more});return (await me.guest('/api/checkout/hook',{method:'POST',body,headers:{'Stripe-Signature':sign(body)}})).status};
  assert.equal(await hook('payment_intent.succeeded',{amount_received:30000},{sign:()=>'t=1,v1=00'}),400);assert.equal((await me.journal()).length,0);
  assert.equal(await hook('payment_intent.succeeded',{amount_received:30000},{account:'acct_autre'}),200);assert.equal((await me.journal()).length,0,'le compte d’un autre artisan');
  assert.equal(await hook('payment_intent.succeeded',{amount_received:30000}),200);assert.equal(await hook('payment_intent.succeeded',{amount_received:30000}),200);assert.equal(await hook('checkout.session.expired',{}),200);assert.equal(await hook('payment_intent.payment_failed',{}),200);
  assert.deepEqual([(await me.journal()).map(p=>p.amount),me.online()[0].state,me.online()[0].key],[[30000],'paye','pi_1']);assert.equal(await hook('payment_intent.succeeded',{amount_received:1},{at:'inconnue'}),200);assert.equal((await me.pay({action:'open',token})).last.state,'paye');
  // Un autre montant que celui de la page : rien n'entre au journal tout seul.
  const odd=await shop({cashier:stripe().cashier}),t=await odd.link((await odd.signed()).id),s=await odd.pay({action:'start',token:t,about:'acompte',times:1}),where=odd.site.sqlite.prepare('SELECT id FROM companies').get().id,body=JSON.stringify({id:'evt_9',type:'payment_intent.succeeded',created:1,livemode:false,data:{object:{id:'pi_9',amount_received:12345,metadata:{company:where,id:s.last.id}}}});
  await odd.guest('/api/checkout/hook',{method:'POST',body,headers:{'Stripe-Signature':signedBy(body)}});assert.equal(odd.online()[0].state,'apart');assert.equal((await odd.journal()).length,0);
});
test('Deux annonces au même instant, ou un règlement tapé pendant l’annonce : chaque somme entre une fois',async()=>{
  const {cashier}=stripe(),news=(me,o,amount,db=me.site.db)=>{const body=JSON.stringify({id:'evt_1',type:'payment_intent.succeeded',created:1,livemode:false,data:{object:{id:'pi_1',amount_received:amount,metadata:{company:me.site.sqlite.prepare('SELECT id FROM companies').get().id,id:o.id}}}});
    return checkoutNews(new Request('https://arwetowa.test/api/checkout/hook',{method:'POST',body,headers:{'Stripe-Signature':signedBy(body)}}),db,{cashier,post:null,background(){}})};
  // Le même message, traité deux fois en même temps : un seul acompte, même s'il reste de quoi en payer un second.
  const me=await shop({cashier}),token=await me.link((await me.signed()).id),{last}=await me.pay({action:'start',token,about:'acompte',times:1});let twin;
  await news(me,last,30000,interrupted(me.site.db,async()=>{twin=await news(me,last,30000)}));assert.equal(twin.status,200);assert.deepEqual([(await me.journal()).map(p=>p.amount),me.online()[0].state],[[30000],'paye']);
  const billed=await shop({cashier}),{job}=await billed.billed(),paper=await billed.link(job.id),open=await billed.pay({action:'start',token:paper,about:'facture',times:1});await news(billed,open.last,21500,interrupted(billed.site.db,async()=>{await news(billed,open.last,21500)}));assert.deepEqual((await billed.journal()).map(p=>p.amount),[21500]);assert.equal(billed.online()[0].state,'paye');
  // Un règlement en espèces pour un autre travail prend le numéro attendu : l'annonce prend le suivant.
  const busy=await shop({cashier}),other=await busy.save({...newVisit(day,busy.alice.id),label:'Autre',price:5000,state:'fini',work:'Fait.'}),t=await busy.link((await busy.signed()).id),s=await busy.pay({action:'start',token:t,about:'acompte',times:1});
  await news(busy,s.last,30000,interrupted(busy.site.db,async()=>{const r=await busy.boss.send({payment:{action:'take',seq:1,target:other.id,rev:other.rev,day,method:'Espèces',amount:5000}},busy.space);assert.equal(r.status,200,await r.text())},1));
  assert.deepEqual([(await busy.journal()).map(p=>[p.seq,p.amount]),busy.online()[0].state,busy.online()[0].entry],[[[1,5000],[2,30000]],'paye',2]);assert.equal(await brokenAt(await busy.journal()),0);
});
test('Le message dit ce qu’il y a à payer, sans menace, avec le lien',()=>{
  const text=payMessage({about:'facture',amount:21500,doc:'F-2027-0001',label:'Fuite'},firm,'https://arwetowa.test/payer#abc').body.replace(/\u00a0/g,' ');assert.match(text,/F-2027-0001/);assert.match(text,/215 €/);assert.match(text,/payer#abc/);assert.doesNotMatch(text,/undefined/);assert.equal(payDays,30);
});
