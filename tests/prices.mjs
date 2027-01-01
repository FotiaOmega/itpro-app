import assert from 'node:assert/strict';
import test from 'node:test';
import {newCompany} from '../app/company.ts';
import {newRow} from '../app/kinds.ts';
import {arrange,shift} from '../app/model.ts';
import {offers} from '../app/plans.ts';
import {dearer,departments,keyOf,paid,summary,zonesOf} from '../app/prices.ts';
import {refreshPrices} from '../lib/price-service.ts';
import {asD1} from './support/base.mjs';
import {openSite,post} from './support/site.mjs';
import {day} from './support/shop.mjs';

const mixer={code:'3245060000011',ref:'ROB-12',unit:'u'};
test('Un article se reconnaît à son code-barres, sinon à sa référence. Un code de magasin ou une référence trop courte ne compte pas',()=>{
  assert.equal(keyOf(mixer),'g:03245060000011');assert.equal(keyOf({...mixer,code:' 3245 0600 00011 '}),'g:03245060000011');assert.equal(keyOf({...mixer,code:'03245060000011'}),keyOf(mixer),'le même code, écrit avec un zéro devant');
  // Une clé de contrôle fausse, un code interne au magasin : la référence prend le relais, si elle dit quelque chose.
  assert.equal(keyOf({...mixer,code:'3245060000012',ref:'grohe 23-445/001'}),'r:GROHE23445001');assert.equal(keyOf({...mixer,code:'2000000000015',ref:''}),'');assert.equal(keyOf({code:'96385074',ref:'',unit:'u'}),'g:00000096385074');assert.equal(keyOf({code:'20000004',ref:'',unit:'u'}),'','un code court de magasin');for(const ref of ['','12','vis','TUBE','R-12'])assert.equal(keyOf({code:'',ref,unit:'u'}),'',ref);
});
test('Une entreprise compte dans son département, sa région et le pays. L’Alsace a sa propre zone',()=>{
  assert.deepEqual(zonesOf('12 rue du Test\n68000 Colmar').map(z=>z.id),['68','alsace','Grand Est','france']);assert.deepEqual(zonesOf('1 quai\n57000 Metz').map(z=>z.id),['57','Grand Est','france']);assert.deepEqual(zonesOf('1 rue\n20200 Bastia').map(z=>z.id),['20','Corse','france']);assert.deepEqual(zonesOf('1 rue\n97410 Saint-Pierre').map(z=>z.id),['974','La Réunion','france']);
  assert.deepEqual(zonesOf('Colmar'),[],'sans code postal, aucune zone');assert.match(zonesOf('68000 Colmar')[0].name,/ton département \(68\)/);
  // Les 96 départements de métropole, la Corse en un seul, et les cinq d'outre-mer.
  assert.equal(Object.keys(departments).length,100);assert.equal(new Set(Object.values(departments)).size,18);
});
const given=(prices,more={})=>prices.map((price,i)=>({firm:'e'+i,zones:['68','france'],key:'g:1',unit:'u',price,...more}));
test('Un prix ne se publie qu’à partir de cinq entreprises, et chacune compte une seule fois',()=>{
  assert.deepEqual(summary(given([1000,1000,1000,1000])),[]);assert.deepEqual(summary(given([1000,1010,1020,1030,1040])).map(({zone,price})=>[zone,price]),[['68',1000],['france',1000]]);
  // Cinq achats de la même entreprise ne font pas cinq entreprises.
  assert.deepEqual(summary([...given([1000,1010,1020,1030]),...Array.from({length:5},()=>given([1040]).map(g=>({...g,firm:'e0'}))).flat()]),[]);
  // Quatre ici, une ailleurs : rien pour le département, un prix pour le pays.
  const spread=given([1000,1010,1020,1030,1040]);spread[4].zones=['57','france'];assert.deepEqual(summary(spread).map(s=>s.zone),['france']);
});
test('Un prix publié est arrondi, et ne montre ni le plus bas, ni le plus haut, ni combien ils sont',()=>{
  const [one]=summary(given([1237,1180,1249,1311,1290],{zones:['68']}));assert.deepEqual(one,{zone:'68',key:'g:1',unit:'u',price:1250});
  for(const [prices,price] of [[[42,43,44,45,46],44],[[99900,100100,100200,100300,100400],100000],[[3,3,3,4,4],3]])assert.equal(summary(given(prices,{zones:['68']}))[0].price,price);
  // Une entreprise qui arrive ou qui part ne change pas le prix publié au point qu'on lise le sien.
  const five=[1180,1237,1249,1290,1311],before=summary(given(five,{zones:['68']}))[0].price;for(const sixth of [900,1250,1900])assert.equal(summary(given([...five,sixth],{zones:['68']}))[0].price,before,String(sixth));
});
test('Des prix trop éloignés parlent sans doute de deux articles : rien ne se publie',()=>{
  assert.deepEqual(summary(given([100,110,1000,1100,1200])),[]);assert.deepEqual(summary([...given([100,101,102]),...given([103,104,105],{unit:'boite'})]),[],'une pièce et une boîte ne se comparent pas');
});
test('Mon prix est la moyenne de mes achats de l’année, et l’écart se dit à partir de quinze pour cent',()=>{
  const item={...newRow('item',{label:'Mitigeur',...mixer}),rev:1},buy=(qty,cost,more={})=>({...newRow('move',{itemId:item.id,why:'achat',qty,cost,date:day,...more}),rev:1}),rows=arrange([item,buy(1,1000),buy(3,1400),buy(5,0),buy(1,9900,{date:shift(day,-400)}),buy(1,9900,{why:'plus'})],[]);
  assert.equal(paid(rows,item,day),1300);assert.equal(paid(arrange([item],[]),item,day),0);
  const index=price=>[{item:item.id,price,zone:'68'}];assert.deepEqual(dearer(rows,index(1100),day).map(d=>[d.item.id,d.mine,d.usual,d.percent,d.zone]),[[item.id,1300,1100,18,'68']]);assert.deepEqual(dearer(rows,index(1150),day),[]);assert.deepEqual(dearer(rows,index(2000),day),[]);assert.deepEqual(dearer(rows,[{item:'absent',price:1,zone:'68'}],day),[]);
});

// Sur le vrai serveur : sept entreprises, et la tâche de nuit.
async function market(prices,{join=()=>true,address=()=>'1 rue du Test\n68000 Colmar'}={}){
  const mails=prices.map((_,i)=>'a'+i+'@exemple.fr'),site=openSite(mails.join(' ')),firms=[];Object.assign(site,{services:{prix:{by:'essai'}},offers});
  for(const [i,price] of prices.entries()){
    const user=await site.enter(mails[i]);assert.equal((await user.company({...newCompany(),name:'Entreprise '+i,contact:'Test',trade:'plombier',address:address(i),compare:join(i)})).status,200);const {space}=await user.read();
    const item=newRow('item',{label:'Mitigeur secret '+i,...mixer}),moves=[newRow('move',{itemId:item.id,why:'achat',qty:2,cost:price,date:day})];for(const row of [item,...moves])assert.equal((await user.write(row,space)).status,200);
    firms.push({user,space,item,ask:body=>user.call('/api/outside',post(body,{'X-App-Space':space})).then(async r=>({status:r.status,...await r.json()}))});
  }
  return {site,firms,night:(now=Date.now())=>refreshPrices(asD1(site.sqlite),now),index:()=>site.sqlite.prepare('SELECT * FROM prices ORDER BY zone').all().map(r=>({...r}))};
}
test('L’indice se calcule avec ceux qui ont dit oui, et la base ne garde aucune trace de qui a donné quoi',async()=>{
  const {site,firms,night,index}=await market([1000,1010,1020,1030,1040,9000],{join:i=>i<5});await night();const rows=index();assert.deepEqual(rows.map(r=>[r.zone,r.price]),[['68',1000],['Grand Est',1000],['alsace',1000],['france',1000]]);
  const columns=Object.keys(rows[0]).sort();assert.deepEqual(columns,['key','month','price','unit','zone']);const text=JSON.stringify(rows);for(const {space,item} of firms){assert.ok(!text.includes(item.id));assert.ok(!text.includes(space))}assert.doesNotMatch(text,/secret|Entreprise/);
  // Il lit son propre article, dans la zone la plus proche.
  const seen=await firms[4].ask({do:'prix'});assert.deepEqual(seen.list,[{item:firms[4].item.id,price:1000,zone:'68'}]);assert.equal(seen.joined,true);
  // Qui ne participe pas ne voit rien, et l'apprend.
  const out=await firms[5].ask({do:'prix'});assert.deepEqual([out.status,out.joined,out.list],[200,false,[]]);assert.ok(site);
});
test('L’indice se refait une fois par mois. Une entreprise qui part, ou qui ferme son compte, n’y est plus',async()=>{
  const {site,firms,night,index}=await market([1000,1010,1020,1030,1040]),now=Date.parse('2027-03-10T02:17:00Z');site.sqlite.exec("UPDATE records SET payload=json_set(payload,'$.date','2027-03-01') WHERE kind='move'");await night(now);assert.equal(index().length,4);
  site.sqlite.exec("UPDATE records SET payload=json_set(payload,'$.cost',1400) WHERE kind='move'");await night(now+864e5);assert.deepEqual(index().map(r=>r.price),[1000,1000,1000,1000],'le même mois, rien ne se recalcule');
  const {company}=await firms[0].user.read();assert.equal((await firms[0].user.company({...company,compare:false},firms[0].space)).status,200);await night(now+5*864e5);assert.equal(index().length,4,'le même mois, rien ne s’efface');
  await night(Date.parse('2027-04-02T02:17:00Z'));assert.equal(index().length,0,'quatre entreprises ne suffisent plus, et l’ancien mois est effacé');
  assert.equal((await firms[0].user.company({...company,compare:true,rev:company.rev+1},firms[0].space)).status,200);site.sqlite.exec("UPDATE companies SET closed=1 WHERE id=(SELECT id FROM companies LIMIT 1)");await night(Date.parse('2027-05-02T02:17:00Z'));assert.equal(index().length,0,'un compte fermé ne participe pas');
});
test('Un achat de plus d’un an ne compte plus, et l’indice fermé ne répond pas',async()=>{
  const {site,firms,night,index}=await market([1000,1010,1020,1030,1040]);await night(Date.now()+400*864e5);assert.equal(index().length,0);site.services={};assert.equal((await firms[0].ask({do:'prix'})).status,404);
});
