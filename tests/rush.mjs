import {test} from 'node:test';
import assert from 'node:assert/strict';
import {siteOf} from '../app/activity.ts';
import {newCompany,companySchema} from '../app/company.ts';
import {alsatian} from '../app/dates.ts';
import {newDraft} from '../app/invoicing.ts';
import {arrange,newPerson,recordSchema,today,total} from '../app/model.ts';
import {detail} from '../app/payments.ts';
import {offers} from '../app/plans.ts';
import {accept,extrasOf,quoteTerms,quoteTotal,quotedFor,repeatQuote,signedText} from '../app/quotes.ts';
import {callOut,rushMessage} from '../app/rush.ts';
import {faceOf,newSite,tariffs} from '../app/site.ts';
import {noRush,rushPrices,surchargeAt} from '../app/surcharge.ts';
import {openSite,post} from './support/site.mjs';
import {seller as issuer} from './support/shop.mjs';

// Un dépannage urgent : la majoration du moment, un prix accepté avant de partir, et aucune somme inventée.
const day=today(),rates={from:'19:00',to:'07:00',night:50,saturday:25,sunday:100,travel:false},firm={...newCompany(),name:'Martin Plomberie',contact:'Paul Martin',address:'12 rue du Test\n68000 Colmar',phone:'0600000000',email:'contact@martin.fr',trade:'plombier',travel:3500,rush:rates};
const said=(when,rush=rates,alsace=false)=>{const [date,time]=when.split(' '),s=surchargeAt(rush,{date,time},alsace);return s?[s.percent,s.reason]:null};
test('La majoration suit le moment : le soir, le samedi, le dimanche et les jours fériés, jamais en les ajoutant',()=>{
  // Le 6 janvier 2027 est un mercredi.
  assert.equal(said('2027-01-06 12:00'),null);assert.equal(said('2027-01-06 18:59'),null);assert.deepEqual(said('2027-01-06 19:00'),[50,'soir et nuit']);assert.deepEqual(said('2027-01-06 23:30'),[50,'soir et nuit']);
  assert.deepEqual(said('2027-01-06 06:59'),[50,'soir et nuit']);assert.equal(said('2027-01-06 07:00'),null);
  assert.deepEqual(said('2027-01-09 12:00'),[25,'samedi']);assert.deepEqual(said('2027-01-10 12:00'),[100,'dimanche']);assert.deepEqual(said('2027-01-01 12:00'),[100,'jour férié']);
  // Un samedi soir : la plus forte des deux, et une seule.
  assert.deepEqual(said('2027-01-09 22:00'),[50,'soir et nuit']);assert.deepEqual(said('2027-01-10 22:00'),[100,'dimanche']);assert.deepEqual(said('2027-01-10 22:00',{...rates,night:150}),[150,'soir et nuit']);
  // Une plage dans la même journée.
  assert.deepEqual(said('2027-01-06 13:00',{...rates,from:'12:00',to:'14:00'}),[50,'soir et nuit']);assert.equal(said('2027-01-06 15:00',{...rates,from:'12:00',to:'14:00'}),null);
});
test('Le Vendredi saint et le 26 décembre ne comptent qu’en Alsace et en Moselle',()=>{
  assert.equal(said('2027-03-26 10:00'),null);assert.deepEqual(said('2027-03-26 10:00',rates,true),[100,'jour férié']);assert.deepEqual(said('2028-12-26 10:00',rates,true),[100,'jour férié']);
  assert.deepEqual(['12 rue X\n68000 Colmar','57000 Metz','67100 Strasbourg','75011 Paris',''].map(alsatian),[true,true,true,false,false]);
});
test('Aucun taux n’est proposé : tant que l’entreprise n’écrit rien, rien ne se majore',()=>{
  assert.deepEqual(newCompany().rush,noRush());assert.equal(said('2027-01-10 22:00',noRush()),null);assert.deepEqual(rushPrices(noRush()),[]);
  assert.deepEqual(rushPrices(rates).map(l=>l.join('\u00a0: ').replace(/\u00a0/g,' ')),['Soir et nuit, de 19 h à 7 h : + 50 %','Samedi : + 25 %','Dimanche et jours fériés : + 100 %']);
  // Une majoration du soir sans ses heures ne veut rien dire.
  const kept=rush=>companySchema.safeParse({...firm,rush}).success;assert.ok(kept(rates));assert.ok(kept(noRush()));
  for(const wrong of [{...rates,from:''},{...rates,to:'19:00'},{...rates,night:-1},{...rates,sunday:301},{...rates,saturday:12.5},{...rates,more:1}])assert.ok(!kept(wrong),JSON.stringify(wrong));
});
test('Le devis sépare le travail, le déplacement et la majoration. Le travail attend à zéro : son prix vient de l’accord',()=>{
  const make=more=>callOut(firm,{...issuer,rev:1},{clientId:crypto.randomUUID(),label:'Fuite sous évier',price:12000,trip:3500,minutes:60,date:'2027-01-10',time:'20:30',address:'',rate:0,surcharge:surchargeAt(firm.rush,{date:'2027-01-10',time:'20:30'},true),day:'2027-01-10',...more}),{visit,quote}=make();
  assert.deepEqual(quote.lines.map(l=>[l.label.replace(/\u00a0/g,' '),l.unit]),[['Fuite sous évier',12000],['Déplacement',3500],['Majoration dimanche, 100 % du travail',12000]]);
  assert.deepEqual([visit.price,visit.travel,visit.parts,visit.state,visit.date,visit.time,visit.place],[0,0,0,'plan','2027-01-10','20:30','onsite']);
  assert.deepEqual([quote.job,quote.urgent,quote.withdrawal,quote.deposit,quote.date,quote.until],[visit.id,true,'',0,'2027-01-10','2027-01-11']);
  for(const row of [visit,quote])assert.ok(recordSchema.safeParse(row).success,JSON.stringify(recordSchema.safeParse(row).error?.issues));
  // Le déplacement se majore si l'entreprise l'a dit, sans déplacement il n'y a pas de ligne, et sans majoration non plus.
  const both=make({surcharge:{percent:100,reason:'dimanche',travel:true}}).quote.lines;assert.deepEqual([both.at(-1).unit,both.at(-1).label.replace(/\u00a0/g,' ')],[15500,'Majoration dimanche, 100 % du travail et du déplacement']);
  assert.equal(make({trip:0,surcharge:null}).quote.lines.length,1);assert.equal(make({price:9999,surcharge:{percent:33,reason:'samedi',travel:false}}).quote.lines.at(-1).unit,3300);
  // Une panne chez quelqu'un d'autre : l'itinéraire mène là où ça fuit, pas chez celui qui appelle.
  const away=make({address:'9 rue du Moulin\n68100 Mulhouse'}),owner={...newPerson(),street:'1 rue du Client',city:'68000 Colmar'};assert.deepEqual([siteOf(away.visit,[away.quote],owner),siteOf(visit,[quote],owner)],[['9 rue du Moulin','68100 Mulhouse'],['1 rue du Client','68000 Colmar']]);assert.equal(away.quote.address,'9 rue du Moulin\n68100 Mulhouse');assert.ok(!('site' in visit));
  // Une réparation à 10 % demande l'attestation du client.
  assert.deepEqual([make({rate:1000}).quote.housing,make({rate:2000}).quote.housing,make({rate:1000}).quote.lines.every(l=>l.rate===1000)],[true,false,true]);
  const lines=quoteTerms(quote,{...issuer,rev:1},'Alice').join('\n');assert.match(lines,/L221-28, 8°/);assert.match(lines,/strictement nécessaires/);assert.doesNotMatch(quoteTerms({...quote,urgent:undefined},{...issuer,rev:1},'Alice').join('\n'),/L221-28/);
  // Une somme bloquée sur sa carte se paie par carte : le moyen habituel de l'entreprise dirait autre chose.
  const pays=q=>quoteTerms(q,{...issuer,rev:1,instructions:'Virement'},'Alice').filter(t=>t.startsWith('Règlement')).map(t=>t.replace(/\u00a0/g,' '));assert.deepEqual([pays(quote),pays({...quote,hold:true})],[['Règlement : Virement'],['Règlement : par carte, une fois le travail terminé']]);
  const text=rushMessage(quote,visit,firm,'https://arwetowa.test/accord#abc').body.replace(/\u00a0/g,' ');assert.match(text,/275 €/);assert.match(text,/20 h 30/);assert.match(text,/accord#abc/);assert.match(text,/majoration/i);assert.doesNotMatch(text,/undefined/);
  // Un devis repris d'une urgence n'en est plus une : il retrouve ses règles habituelles.
  const again=repeatQuote({...quote,seq:4},'2027-02-01');assert.deepEqual([again.urgent,again.job],[undefined,undefined]);
});

async function shop(profile=firm){
  const site=openSite('patron@exemple.fr'),boss=await site.enter('patron@exemple.fr');await boss.company({...profile,modules:[...profile.modules,'team']});const {space}=await boss.read();
  assert.equal((await boss.send({billing:{action:'seller',value:issuer}},space)).status,200);const seller=(await boss.read()).book.issuer;
  const write=async(row,remove=false)=>{const r=await boss.write(row,space,remove);return {status:r.status,...await r.json()}},save=async(row,remove)=>{const r=await write(row,remove);assert.equal(r.status,200,r.message);return r.row};
  const alice=await save({...newPerson(),name:'Alice Muller',street:'2 rue du Port',city:'68300 Saint-Louis',phone:'0611111111',email:'alice@client.fr'});
  const call=(more={})=>callOut(profile,seller,{clientId:alice.id,label:'Fuite sous évier',price:12000,trip:3500,minutes:60,date:day,time:'20:30',address:'',rate:0,surcharge:{percent:50,reason:'soir et nuit',travel:false},day,...more});
  const ask=async(body,{from=boss.call,at=''}={})=>{const r=await from('/api/addon',post(body,at?{'X-App-Space':at}:{}));return {status:r.status,...await r.json()}},raw=id=>JSON.parse(site.sqlite.prepare('SELECT payload FROM records WHERE id=?').get(id).payload);
  return {site,boss,space,seller,write,save,alice,call,ask,raw,async start(more){const {visit,quote}=call(more),job=await save(visit),q=await save({...quote,shared:day}),made=await ask({action:'make',quote:q.id},{at:space});assert.equal(made.status,200,made.message);return {job,q,token:made.token}}};
}
test('Le client lit le prix et la majoration, accepte, et le travail prend ce prix. La facture reprend chaque ligne',async()=>{
  const me=await shop(),{job,q,token}=await me.start(),guest=me.site.browser(),seen=await me.ask({action:'open',token},{from:guest});
  assert.deepEqual([seen.status,seen.quote.urgent,seen.quote.total,seen.job.time,seen.quit,seen.state],[200,true,21500,'20:30','','waiting']);
  const yes=await me.ask({action:'accept',token,rev:q.rev,signer:'Alice Muller',early:false},{from:guest});assert.equal(yes.status,200,yes.message);assert.equal(me.raw(job.id).price,21500);
  assert.equal(yes.quit,'','aucun droit de renoncer à une réparation urgente');
  const rows=(await me.boss.read()).rows,signed=rows.find(r=>r.id===q.id),asked=rows.find(r=>r.kind==='ask');assert.ok(signed.accepted);assert.equal(signed.urgent,true);assert.match(asked.text,/Dépannage urgent accepté/);assert.match(signedText(signed),/"urgent":true/);
  const v=await me.save({...me.raw(job.id),state:'fini',work:'Joint changé.'}),store=arrange([me.alice,signed,v]);assert.deepEqual(quotedFor(store,v).lines.map(l=>l.unit),[12000,3500,6000]);
  const draft=newDraft(v,me.alice,me.seller,day,undefined,undefined,extrasOf(store,v.id));assert.deepEqual(draft.lines.map(l=>l.unit),[12000,3500,6000]);assert.equal(detail(v,me.seller,{quote:quotedFor(store,v),paid:[]}).length,3);assert.equal(total(v),quoteTotal(signed));
});
test('Un dépannage urgent s’attache toujours à un travail, sans formulaire de rétractation, et ne change plus une fois signé',async()=>{
  const me=await shop(),{visit,quote}=me.call(),free=({job,...rest})=>{void job;return rest};assert.equal((await me.write(free(quote))).status,422,'sans travail');assert.equal((await me.write({...quote,withdrawal:'services'})).status,422);
  await me.save(visit);const q=await me.save(quote),signed=await me.save(accept(q,{accepted:day,signer:'Alice Muller',signature:''},me.seller,me.alice));const calm={...signed};delete calm.urgent;assert.equal((await me.write(calm)).status,409,'signé, il reste urgent');
});
test('Un prix d’avant ou d’après se facture encore : le devis d’urgence n’efface pas ce que l’artisan a écrit',async()=>{
  const me=await shop(),{job,q}=await me.start(),signed=await me.save(accept(q,{accepted:day,signer:'Alice Muller',signature:''},me.seller,me.alice)),v={...me.raw(job.id),price:me.raw(job.id).price+4000},store=arrange([me.alice,signed,v]);
  assert.deepEqual(newDraft(v,me.alice,me.seller,day,undefined,undefined,extrasOf(store,v.id)).lines.map(l=>l.unit),[4000,12000,3500,6000]);
  assert.equal(detail(v,me.seller,{quote:quotedFor(store,v),paid:[]}).reduce((n,l)=>n+l.unit,0),25500);
});
test('Hors formule, un dépannage urgent ne s’écrit pas. Celui d’avant se lit encore',async()=>{
  const small=await shop(),old=small.call();await small.save(old.visit);const before=await small.save(old.quote);small.site.offers={...offers,open:true};small.site.sqlite.exec("INSERT INTO subscriptions (company,plan,cycle,status,since,until) SELECT id,'essentiel','month','active',0,9999999999999 FROM companies");
  const {visit,quote}=small.call();await small.save(visit);const no=await small.write(quote);assert.equal(no.status,402);assert.match(no.message,/formule Pro/);
  assert.equal((await small.write({...before,timing:'Dans l’heure'})).status,200);
});
test('Les majorations se règlent avec le droit « entreprise », et le site les affiche avec les prix',async()=>{
  const me=await shop({...firm,rush:noRush()}),before=(await me.boss.read()).company;assert.deepEqual(before.rush,noRush());
  assert.equal((await me.boss.company({...before,rush:rates},me.space)).status,200);assert.deepEqual((await me.boss.read()).company.rush,rates);
  const site={...newSite(),slug:'martin',rates:{...newSite().rates,hour:6000}},face=faceOf({company:{...firm,site},issuer:{...issuer,rev:1},logo:'',day});assert.deepEqual(face.rush.length,3);assert.match(tariffs(face).map(l=>l.join(' ')).join('\n').replace(/\u00a0/g,' '),/Dimanche et jours fériés \+ 100 %/);
  // Sans les prix, rien. Et une page publiée avant ce réglage s'affiche toujours.
  assert.deepEqual(faceOf({company:{...firm,site:{...site,shows:site.shows.filter(s=>s!=='prices')}},issuer:null,logo:'',day}).rush,[]);const {rush,...old}=face;void rush;assert.ok(tariffs(old).length);
});
