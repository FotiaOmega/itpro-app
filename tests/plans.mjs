import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {newCompany} from '../app/company.ts';
import {newPerson} from '../app/model.ts';
import {extras,features,featuresOf,offers,offersFor,planNotice,plans,priceOf,rightsOf,shortage,soldWith} from '../app/plans.ts';
import {spend,usageOf} from '../lib/plan-service.ts';
import {simulated,stripeTill,tillFor} from '../lib/till.ts';
import {openSite,post} from './support/site.mjs';

const day=86_400_000,now=Date.parse('2027-03-10T09:00:00Z'),open={...offers,open:true};
const paid=(more={})=>({plan:'pro',cycle:'month',status:'active',until:now+10*day,ending:false,next:'',promo:'',extras:{},...more});

test('Les trois formules sont celles que Guillaume a fixées, chacune contient la précédente',()=>{
  assert.deepEqual(Object.values(plans).map(p=>[p.name,p.month,p.limits.users,p.limits.storage]),[['Essentiel',1999,1,5],['Pro',5999,3,50],['Entreprise',14999,10,200]]);
  const [small,middle,large]=Object.keys(plans).map(id=>featuresOf(id));
  assert.ok(small.size&&[...small].every(f=>middle.has(f))&&[...middle].every(f=>large.has(f))&&small.size<middle.size&&middle.size<large.size);
  assert.deepEqual([...large].sort(),Object.keys(features).sort(),'chaque fonction est dans une formule');
});
test('Le prix se calcule en centimes, au mois ou à l’année, avec les extensions et un code',()=>{
  assert.equal(priceOf({plan:'pro',cycle:'month',extras:{}}),5999);
  assert.equal(priceOf({plan:'pro',cycle:'year',extras:{}}),5999*12);
  assert.equal(priceOf({plan:'pro',cycle:'year',extras:{}},{...offers,freeMonths:2}),5999*10);
  assert.equal(priceOf({plan:'essentiel',cycle:'month',extras:{}},offers,20),1599);
  // Une extension sans prix ne se vend pas : son prix ne s'invente pas.
  assert.ok(Object.values(extras).every(one=>one.price===null));
  assert.equal(priceOf({plan:'pro',cycle:'month',extras:{user:2}}),null);
  assert.equal(priceOf({plan:'pro',cycle:'month',extras:{user:2}},{...offers,prices:{user:900}}),7799);
});
test('Pendant la bêta, tout est ouvert. Ensuite, la formule décide',()=>{
  const beta=rightsOf(null,now);
  assert.equal(offers.open,false);assert.equal(beta.state,'beta');assert.equal(beta.features.size,Object.keys(features).length);assert.ok(beta.writes);
  const none=rightsOf(null,now,open);
  assert.deepEqual([none.state,none.writes,none.features.size],['ended',false,0]);
  const pro=rightsOf(paid({extras:{user:2,storage:1}}),now,open);
  assert.ok(pro.features.has('stock')&&!pro.features.has('dispute'));
  assert.deepEqual([pro.limits.users,pro.limits.storage],[3+2*extras.user.adds.users,50+extras.storage.adds.storage]);
});
test('Un essai, un retard de paiement et une fin laissent toujours lire ses fiches',()=>{
  const state=(more,at=now)=>{const r=rightsOf(paid(more),at,open);return [r.state,r.writes]};
  assert.deepEqual(state({status:'trial',until:now+day}),['trial',true]);
  assert.deepEqual(state({status:'trial',until:now-1}),['ended',false]);
  assert.deepEqual(state({status:'active',until:now-day}),['active',true],'la banque répond parfois un jour plus tard');
  assert.deepEqual(state({status:'active',until:now-4*day}),['late',true]);
  assert.deepEqual(state({status:'active',until:now-(offers.lateDays+4)*day}),['ended',false]);
  assert.deepEqual(state({status:'active',ending:true,until:now-1}),['ended',false],'un abonnement arrêté finit à son dernier jour');
  assert.deepEqual(state({status:'late',until:now-day}),['late',true]);
  assert.deepEqual(state({status:'ended'}),['ended',false]);
});
test('L’accueil prévient avant la fin d’un essai, d’un paiement refusé ou d’un arrêt, et se tait le reste du temps',()=>{
  const date='2027-03-10',say=more=>planNotice(paid(more),rightsOf(paid(more),now,open),date),on=days=>({until:now+days*day});
  assert.equal(planNotice(null,rightsOf(null,now),date),null,'la version d’essai ne demande rien');assert.equal(say({}),null);assert.equal(say(on(2)),null,'un abonnement qui continue');assert.equal(say({status:'trial',...on(4)}),null);
  assert.deepEqual([3,1,0].map(days=>say({status:'trial',until:now+days*day+3600_000}).title),['Ton essai finit dans 3 jours','Ton essai finit demain','Ton essai finit aujourd’hui']);
  // 10 mars, moins quatre jours : la lecture seule commence dix jours après l'échéance, le 16.
  assert.match(say({until:now-4*day}).text,/avant le 16 mars 2027/);
  assert.match(say({ending:true,...on(7)}).title,/s’arrête le 17 mars 2027/);assert.equal(say({ending:true,...on(8)}),null);
  for(const gone of [{status:'ended'},{status:'trial',until:now-1}])assert.match(say(gone).title,/terminé/);assert.match(planNotice(null,rightsOf(null,now,open),date).text,/Choisis une formule/);
});
test('Une formule plus petite se refuse tant que l’équipe ou les fichiers n’y tiennent pas',()=>{
  const used={users:3,storage:6*1024**3};
  assert.match(shortage('essentiel',{},used),/3 personnes.*1/);
  assert.match(shortage('essentiel',{},{users:1,storage:6*1024**3}),/6.Go.*5.Go/);
  assert.equal(shortage('pro',{},used),'');assert.equal(shortage('essentiel',{},{users:1,storage:0}),'');
});

// Le site avec les abonnements ouverts, et un paiement simulé.
async function shop(more={}){
  const site=openSite('lea@exemple.fr');site.offers=open;site.till=simulated;site.now=()=>now;Object.assign(site,more);
  const user=await site.enter('lea@exemple.fr');await user.company({...newCompany(),name:'Martin',contact:'Léa'});
  const {space}=await user.read(),plan=async body=>{const r=await user.call('/api/plan',post(body,{'X-App-Space':space}));return {status:r.status,...await r.json()}};
  return {site,user,space,plan,row:()=>site.sqlite.prepare('SELECT * FROM subscriptions').get()};
}
test('Une entreprise neuve commence par un essai, puis choisit sa formule',async()=>{
  const {user,plan,row}=await shop();
  assert.deepEqual([row().plan,row().status,row().until],[offers.trialPlan,'trial',now+offers.trialDays*day]);
  assert.equal((await user.read()).plan.status,'trial');
  const chosen=await plan({action:'start',plan:'pro',cycle:'month'});
  assert.equal(chosen.status,200);assert.equal(chosen.plan.status,'active');
  assert.ok(chosen.plan.until>now+offers.trialDays*day+27*day,'les jours d’essai restants ne sont pas perdus');
  assert.equal((await user.read()).plan.plan,'pro');
});
test('La formule se vérifie au serveur, fiche par fiche, et la lecture reste ouverte',async()=>{
  const {site,user,space}=await shop(),write=async(row=newPerson())=>{const r=await user.write({...row,name:'Client'},space);return {status:r.status,...await r.json()}};
  assert.equal((await write()).status,200);
  site.sqlite.exec("UPDATE subscriptions SET status='ended'");
  const refused=await write();
  assert.equal(refused.status,402);assert.match(refused.message,/lire et emporter/);
  assert.equal((await user.records()).status,200);
  for(const body of [{backup:true},{taken:true}])assert.equal((await user.send(body,space)).status,200,'emporter ses fiches reste possible');
  const [kept]=(await user.read()).rows;
  assert.equal((await user.write(kept,space,true)).status,200,'effacer aussi');
});
test('Monter de formule est immédiat. Descendre attend la fin de la période payée',async()=>{
  const {plan,row,site}=await shop();
  await plan({action:'start',plan:'pro',cycle:'month'});const {until}=row();
  assert.equal((await plan({action:'change',plan:'entreprise',cycle:'month'})).plan.plan,'entreprise');
  const down=await plan({action:'change',plan:'essentiel',cycle:'month'});
  assert.deepEqual([down.plan.plan,down.plan.next],['entreprise','essentiel']);assert.equal(row().until,until);
  // Le renouvellement applique la formule demandée.
  site.now=()=>until+1000;
  await site.renew();
  assert.deepEqual([row().plan,row().next,row().until>until],['essentiel','',true]);
});
test('Arrêter garde l’accès jusqu’au dernier jour payé, et se reprend avant',async()=>{
  const {plan,row,site}=await shop();
  await plan({action:'start',plan:'pro',cycle:'month'});
  assert.equal((await plan({action:'stop'})).plan.ending,true);
  assert.equal((await plan({action:'resume'})).plan.ending,false);
  await plan({action:'stop'});site.now=()=>row().until+1000;await site.renew();
  assert.equal(row().status,'ended');
});
test('Un code promotionnel se vérifie, se compte et finit',async()=>{
  const {plan,site,row}=await shop(),add=(code,more={})=>site.sqlite.prepare('INSERT INTO promos (code,percent,months,until,most,used) VALUES (?,?,?,?,?,?)').run(code,...Object.values({percent:20,months:3,until:now+day,most:1,used:0,...more}));
  add('PRINTEMPS');add('VIEUX',{until:now-1});add('PLEIN',{used:1});
  for(const promo of ['VIEUX','PLEIN','INCONNU'])assert.match((await plan({action:'start',plan:'pro',cycle:'month',promo})).message,/code/i);
  const quote=await plan({action:'price',plan:'pro',cycle:'month',promo:'printemps'});
  assert.deepEqual([quote.price,quote.months],[4799,3]);assert.equal(site.sqlite.prepare("SELECT used FROM promos WHERE code='PRINTEMPS'").get().used,0,'demander le prix ne consomme rien');
  assert.equal((await plan({action:'start',plan:'pro',cycle:'month',promo:'Printemps'})).status,200);
  assert.equal(row().promo,'PRINTEMPS');assert.equal(site.sqlite.prepare("SELECT used FROM promos WHERE code='PRINTEMPS'").get().used,1);
});
// Les extensions. Aucun prix n'est décidé : ceux d'ici ne servent qu'à l'essai.
const priced={...open,prices:{user:900,storage:500,sms:700}};
test('Une extension se vend si elle a un prix, si sa fonction marche et si la formule la contient',()=>{
  assert.deepEqual(soldWith('pro',priced),{user:900,storage:500},'les SMS ne sont pas ouverts');
  assert.deepEqual(soldWith('essentiel',priced),{storage:500},'l’équipe commence à la formule Pro');
  assert.deepEqual(soldWith('entreprise',open),{},'sans prix, rien ne se vend');
  assert.deepEqual(offersFor({ABONNEMENTS:'ouverts',EXTENSIONS:'user=900, storage=500,ai=x,autre=3,sms=-1,phone=0'}).prices,{user:900,storage:500});
  assert.deepEqual([offersFor({EXTENSIONS:'user=900'}).open,offersFor({EXTENSIONS:'user=900'}).prices.user,offersFor({}).prices],[false,900,{}]);
});
test('Ajouter une extension ouvre tout de suite. En enlever une attend la fin de la période payée',async()=>{
  const {plan,row,site}=await shop({offers:priced}),change=extras=>plan({action:'change',plan:'pro',cycle:'month',extras});
  await plan({action:'start',plan:'pro',cycle:'month'});assert.deepEqual((await plan({action:'see'})).prices,priced.prices);
  assert.equal((await plan({action:'price',plan:'pro',cycle:'month',extras:{user:2,storage:1}})).price,5999+1800+500);
  const up=await change({storage:1,user:2});assert.deepEqual([up.status,up.plan.extras,up.plan.fewer],[200,{user:2,storage:1},null]);
  const {until}=row(),down=await change({user:1,storage:0});assert.deepEqual([down.plan.extras,down.plan.fewer,row().until],[{user:2,storage:1},{user:1},until]);
  assert.deepEqual((await change({user:2,storage:1})).plan.fewer,null,'changer d’avis avant cette date ne coûte rien');
  await change({});assert.deepEqual([JSON.parse(row().extras),row().fewer],[{user:2,storage:1},'{}']);
  site.now=()=>until+1000;await site.renew();assert.deepEqual([row().plan,JSON.parse(row().extras),row().fewer,row().until>until],['pro',{},'',true]);site.now=()=>now;
  // Une formule plus petite et une extension de moins partent ensemble, le même jour. Une extension gardée ne s'annonce pas.
  await change({storage:1});const same=await plan({action:'change',plan:'essentiel',cycle:'month',extras:{storage:1}});assert.deepEqual([same.plan.next,same.plan.fewer],['essentiel',null]);
  await change({user:2});await change({user:1});assert.deepEqual(JSON.parse(row().fewer),{user:1});await change({user:3});const both=await plan({action:'change',plan:'essentiel',cycle:'month',extras:{}});assert.deepEqual([both.plan.plan,both.plan.next,both.plan.extras,both.plan.fewer],['pro','essentiel',{user:3},{}]);
  const stop=await plan({action:'stop'});assert.deepEqual([stop.plan.next,stop.plan.fewer],['',null],'un abonnement arrêté n’a plus de suite');
});
test('Une extension hors de la formule, sans prix, ou dont l’équipe se sert encore se refuse',async()=>{
  const {plan,site}=await shop({offers:{...open,prices:{user:900}}}),company=site.sqlite.prepare('SELECT id FROM companies').get().id;await plan({action:'start',plan:'pro',cycle:'month'});
  for(const [id,extras] of [['pro',{storage:1}],['essentiel',{user:1}]]){const no=await plan({action:'change',plan:id,cycle:'month',extras});assert.equal(no.status,422);assert.match(no.message,/ne se vend pas avec la formule/)}
  assert.equal((await plan({action:'change',plan:'pro',cycle:'month',extras:{user:1}})).status,200);
  for(const id of ['b','c','d'])site.sqlite.exec(`INSERT INTO accounts (id,email,created) VALUES ('${id}','${id}@exemple.fr',0);INSERT INTO members (account,company,role) VALUES ('${id}','${company}','terrain')`);
  const no=await plan({action:'change',plan:'pro',cycle:'month',extras:{}});assert.equal(no.status,422);assert.match(no.message,/4 personnes/);
});
test('Sans moyen de paiement, rien ne se vend. Un autre rôle que le gérant ne touche pas à l’abonnement',async()=>{
  const closed=await shop({till:null});
  assert.match((await closed.plan({action:'start',plan:'pro',cycle:'month'})).message,/pas encore/);
  const {plan,site}=await shop();
  site.sqlite.exec("UPDATE members SET role='bureau'");
  assert.equal((await plan({action:'start',plan:'pro',cycle:'month'})).status,422);
  for(const body of [{action:'start',plan:'gratuit',cycle:'month'},{action:'start',plan:'pro',cycle:'jour'},{action:'offrir'},{action:'start',plan:'pro',cycle:'month',company:'autre'}])assert.equal((await (await shop()).plan(body)).status,422);
});
test('Les quotas du mois se comptent et ne se dépassent pas, même en deux demandes à la fois',async()=>{
  const {site}=await shop(),company=site.sqlite.prepare('SELECT id FROM companies').get().id,month='2027-03';
  const taken=await Promise.all(Array.from({length:6},()=>spend(site.db,company,'ai',1,4,month)));
  assert.equal(taken.filter(Boolean).length,4);
  assert.equal(await spend(site.db,company,'ai',1,4,'2027-04'),true,'le mois suivant repart de zéro');
  assert.equal(await spend(site.db,company,'sms',1,0,month),false,'sans quota, rien ne part');
  assert.deepEqual((await usageOf(site.db,company,month)).month,{ai:4});
});

// Stripe, en test seulement. Le vrai réseau n'est jamais appelé ici.
const secret='whsec_essai',signed=(body,at=now,key=secret)=>({'Stripe-Signature':`t=${Math.floor(at/1000)},v1=${createHmac('sha256',key).update(Math.floor(at/1000)+'.'+body).digest('hex')}`});
test('Une clé de production est refusée : aucun vrai paiement ne peut partir',()=>{
  assert.equal(stripeTill('sk_live_abc',secret),null);assert.equal(stripeTill('',secret),null);assert.ok(stripeTill('sk_test_abc',secret));
  const home='http://localhost:5173/api/plan';assert.equal(tillFor({},home),null);assert.equal(tillFor({PAIEMENT:'simulation'},home).name,'simulation');
  assert.equal(tillFor({STRIPE_CLE:'sk_live_abc',STRIPE_SIGNATURE:secret},home),null);
});
test('La page de paiement est celle de Stripe : aucun numéro de carte ne passe par Arwetowa',async()=>{
  const calls=[],till=stripeTill('sk_test_abc',secret,async(url,init)=>{calls.push([url,Object.fromEntries(new URLSearchParams(init.body)),init.headers]);return Response.json(url.includes('coupons')?{id:'x'}:{id:'cs_1',url:'https://checkout.stripe.com/c/1'})});
  const {url}=await till.checkout({company:'e1',email:'lea@exemple.fr',plan:'pro',cycle:'year',extras:{},price:71988,trial:now+day,promo:{code:'PRINTEMPS',percent:20,months:3},back:'https://arwetowa.test'});
  assert.equal(url,'https://checkout.stripe.com/c/1');
  const [,[to,form,headers]]=calls;
  assert.equal(to,'https://api.stripe.com/v1/checkout/sessions');assert.equal(headers.Authorization,'Bearer sk_test_abc');assert.ok(headers['Stripe-Version']);
  assert.deepEqual([form.mode,form['line_items[0][price_data][unit_amount]'],form['line_items[0][price_data][recurring][interval]'],form['line_items[0][price_data][currency]'],form['subscription_data[metadata][company]'],form['discounts[0][coupon]']],['subscription','71988','year','eur','e1','arwetowa-PRINTEMPS']);
  assert.equal(form['subscription_data[trial_end]'],String(Math.floor((now+day)/1000)));
});
const news=(more={},object={})=>JSON.stringify({id:'evt_1',type:'customer.subscription.updated',livemode:false,...more,data:{object:{id:'sub_1',customer:'cus_1',status:'active',cancel_at:null,metadata:{company:'COMPANY',plan:'pro',cycle:'month',extras:'{}',promo:''},items:{data:[{id:'si_1',current_period_end:Math.floor((now+30*day)/1000)}]},...object}}});
test('Seul un message signé par Stripe change un abonnement, une seule fois',async()=>{
  const site=openSite('lea@exemple.fr');site.offers=open;site.till=stripeTill('sk_test_abc',secret);site.now=()=>now;
  const user=await site.enter('lea@exemple.fr');await user.company({...newCompany(),name:'Martin',contact:'Léa'});
  const id=site.sqlite.prepare('SELECT id FROM companies').get().id,hook=async(body,headers=signed(body))=>(await user.call('/api/plan/hook',{method:'POST',body,headers})).status,row=()=>site.sqlite.prepare('SELECT plan,status,reference,until FROM subscriptions').get();
  const good=news().replace('COMPANY',id);
  assert.equal(await hook(good,{}),400);assert.equal(await hook(good,signed(good,now,'autre')),400);assert.equal(await hook(good,signed(good,now-20*60_000)),400,'un vieux message rejoué');
  assert.equal(row().status,'trial');
  assert.equal(await hook(good),200);
  assert.deepEqual({...row()},{plan:'pro',status:'active',reference:'sub_1',until:Math.floor((now+30*day)/1000)*1000});
  // Rejoué, il ne fait rien. En vrai (« livemode »), il est ignoré : cette version n'encaisse rien.
  site.sqlite.exec("UPDATE subscriptions SET status='late'");assert.equal(await hook(good),200);assert.equal(row().status,'late');
  const real=news({id:'evt_2',livemode:true}).replace('COMPANY',id);assert.equal(await hook(real),200);assert.equal(row().status,'late');
  const end=news({id:'evt_3',type:'customer.subscription.deleted'},{status:'canceled'}).replace('COMPANY',id);assert.equal(await hook(end),200);assert.equal(row().status,'ended');
  const lost=news({id:'evt_4'}).replace('COMPANY',crypto.randomUUID());assert.equal(await hook(lost),200,'une entreprise inconnue ne fait pas recommencer Stripe sans fin');
});
test('Un message en retard ne revient pas en arrière, et une formule plus petite attend son jour',async()=>{
  const site=openSite('lea@exemple.fr');site.offers=open;site.till=stripeTill('sk_test_abc',secret,async()=>Response.json({items:{data:[{id:'si_1',price:{product:'prod_1'}}]}}));site.now=()=>now;
  const user=await site.enter('lea@exemple.fr');await user.company({...newCompany(),name:'Martin',contact:'Léa'});const {space}=await user.read();
  const id=site.sqlite.prepare('SELECT id FROM companies').get().id,row=()=>({...site.sqlite.prepare('SELECT plan,status,next FROM subscriptions').get()});
  const hook=async(more,object)=>{const body=news(more,object).replace('COMPANY',id);return (await user.call('/api/plan/hook',{method:'POST',body,headers:signed(body)})).status};
  await hook({id:'evt_a',created:200});assert.equal(row().status,'active');
  await hook({id:'evt_b',created:100},{status:'canceled'});assert.equal(row().status,'active','un message plus vieux que le dernier appliqué');
  const small=await (await user.call('/api/plan',post({action:'change',plan:'essentiel',cycle:'month'},{'X-App-Space':space}))).json();
  assert.deepEqual([small.plan.plan,small.plan.next],['pro','essentiel']);
  const notes={company:id,plan:'essentiel',cycle:'month',extras:'{}',promo:''},end=days=>({metadata:notes,items:{data:[{id:'si_1',current_period_end:Math.floor((now+days*day)/1000)}]}});
  await hook({id:'evt_c',created:300},end(30));assert.deepEqual(row(),{plan:'pro',status:'active',next:'essentiel'},'Stripe connaît déjà le prochain prix, mais la période payée n’est pas finie');
  await hook({id:'evt_d',created:400},end(60));assert.deepEqual(row(),{plan:'essentiel',status:'active',next:''});
});
test('Chez Stripe aussi, une extension enlevée reste jusqu’au dernier jour payé',async()=>{
  const site=openSite('lea@exemple.fr');site.offers=priced;site.till=stripeTill('sk_test_abc',secret,async()=>Response.json({items:{data:[{id:'si_1',price:{product:'prod_1'}}]}}));site.now=()=>now;
  const user=await site.enter('lea@exemple.fr');await user.company({...newCompany(),name:'Martin',contact:'Léa'});const {space}=await user.read(),id=site.sqlite.prepare('SELECT id FROM companies').get().id,row=()=>{const {extras,fewer}=site.sqlite.prepare('SELECT extras,fewer FROM subscriptions').get();return [extras,fewer]};
  const notes=extras=>({company:id,plan:'pro',cycle:'month',extras,promo:''}),hook=async(at,extras,days)=>{const body=news({id:'evt_'+at,created:at},{metadata:notes(extras),items:{data:[{id:'si_1',current_period_end:Math.floor((now+days*day)/1000)}]}});return (await user.call('/api/plan/hook',{method:'POST',body,headers:signed(body)})).status};
  await hook(1,'{"user":2}',30);assert.deepEqual(row(),['{"user":2}','']);
  const less=await (await user.call('/api/plan',post({action:'change',plan:'pro',cycle:'month',extras:{user:1}},{'X-App-Space':space}))).json();assert.deepEqual([less.plan.extras,less.plan.fewer],[{user:2},{user:1}]);
  await hook(2,'{"user":1}',30);assert.deepEqual(row(),['{"user":2}','{"user":1}'],'le prix de la prochaine échéance est déjà chez Stripe');
  await hook(3,'{"user":1}',60);assert.deepEqual(row(),['{"user":1}','']);
});
test('Une équipe trop nombreuse ne commence pas une formule trop petite',async()=>{
  const {plan,site}=await shop(),company=site.sqlite.prepare('SELECT id FROM companies').get().id;
  for(const id of ['b','c'])site.sqlite.exec(`INSERT INTO accounts (id,email,created) VALUES ('${id}','${id}@exemple.fr',0);INSERT INTO members (account,company,role) VALUES ('${id}','${company}','terrain')`);
  assert.match((await plan({action:'start',plan:'essentiel',cycle:'month'})).message,/3 personnes/);
  assert.equal((await plan({action:'see'})).used.users,3);
  assert.equal((await plan({action:'start',plan:'pro',cycle:'month'})).status,200);
});
test('Fermer un compte efface aussi son abonnement et ses compteurs',async()=>{
  const {site,user,space}=await shop(),company=site.sqlite.prepare('SELECT id FROM companies').get().id;await spend(site.db,company,'ai',1,4,'2027-03');
  await user.closing(true,space);await site.night(Date.now()+40*day);
  assert.deepEqual(['subscriptions','usage'].map(site.count),[0,0]);
});
