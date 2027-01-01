import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCompany} from '../app/company.ts';
import {newRow} from '../app/kinds.ts';
import {arrange,newPerson,newVisit,recordSchema,shift} from '../app/model.ts';
import {accept,newQuote} from '../app/quotes.ts';
import {askSupplier,average,counted,findCode,levels,loading,margin,placed,received,shortages,toOrder,transferred,worth} from '../app/stock.ts';
import {openSite} from './support/site.mjs';

const day='2027-03-10',client={...newPerson(),rev:1,name:'Léa'},shop={...newRow('supplier',{label:'Cedeo'}),rev:1},van={...newRow('spot',{label:'Camion'}),rev:1};
const item=(label,more={})=>({...newRow('item',{label,supplierId:shop.id}),rev:1,...more}),pipe=item('Tube cuivre',{ref:'TC-14',code:'3760001',unit:'m',buy:500,sell:900,low:10,target:30}),tap=item('Robinet',{ref:'RB-1',buy:2000,sell:3000,low:2,target:5});
const move=(it,why,qty,more={})=>({...newRow('move',{itemId:it.id,why,qty,date:day}),rev:1,...more}),visit=(more={})=>({...newVisit(day,client.id),rev:1,label:'Pose',...more}),kit=(v,lines,more={})=>({...newRow('kit',{visitId:v.id,lines}),rev:1,...more}),line=(it,qty)=>({item:it.id,label:it.label,qty,price:0});

test('Le stock est la somme de ses mouvements, lieu par lieu',()=>{
  const rows=arrange([pipe,tap,van,move(pipe,'achat',20),move(pipe,'pose',3.5),move(pipe,'part',5),move(pipe,'arrive',5,{spotId:van.id}),move(pipe,'perte',1),move(pipe,'retour',.5),move(pipe,'plus',2),move(pipe,'moins',1)]),one=levels(rows).get(pipe.id);
  assert.equal(one.total,17);assert.deepEqual([one.at(''),one.at(van.id)],[12,5]);
  assert.equal(levels(rows).get(tap.id).total,0,'un article sans mouvement');
});
test('Une pièce prévue pour un travail est réservée, et se libère quand le travail est annulé ou fini',()=>{
  const plan=visit(),done=visit({state:'fini',work:'Fait'}),off=visit({state:'annule'}),rows=(...kits)=>levels(arrange([client,plan,done,off,pipe,move(pipe,'achat',20),...kits])).get(pipe.id);
  assert.deepEqual([rows(kit(plan,[line(pipe,4)])).held,rows(kit(plan,[line(pipe,4)])).free],[4,16]);
  assert.equal(rows(kit(off,[line(pipe,4)])).held,0);
  assert.equal(rows(kit(done,[line(pipe,4)])).held,4,'pas encore validé : les pièces sont sorties sans être comptées');
  assert.equal(rows(kit(done,[line(pipe,4)],{used:day})).held,0);
});
test('Le prix moyen suit les achats, et la valeur du stock aussi',()=>{
  const rows=arrange([pipe,tap,move(pipe,'achat',10,{cost:400}),move(pipe,'achat',30,{cost:600}),move(pipe,'pose',20),move(tap,'plus',3)]);
  assert.equal(average(rows,pipe),550);assert.equal(average(rows,tap),2000,'sans achat noté, le prix de la fiche');
  assert.equal(worth(rows),20*550+3*2000);assert.equal(worth(arrange([pipe,move(pipe,'pose',5)])),0,'un stock négatif ne vaut pas moins que rien');
  assert.equal(margin(pipe),44);assert.equal(margin({...pipe,sell:0}),null,'sans prix de vente, aucune marge ne s’invente');
});
test('Un article sous son seuil se commande, sans recommander ce qui arrive déjà',()=>{
  const sent={...newRow('order',{supplierId:shop.id,date:day,state:'envoyee',lines:[{item:tap.id,label:'Robinet',qty:2,price:2000}]}),rev:1},base=[shop,pipe,tap,move(pipe,'achat',4),move(tap,'achat',1)];
  assert.deepEqual(shortages(arrange(base)).map(({item,want})=>[item.label,want]),[['Robinet',4],['Tube cuivre',26]]);
  assert.deepEqual(shortages(arrange([...base,sent])).map(({item})=>item.label),['Tube cuivre']);
  assert.deepEqual(shortages(arrange([...base,{...sent,state:'brouillon'}])).map(({item})=>item.label),['Robinet','Tube cuivre'],'une commande pas encore envoyée n’arrive pas');
  assert.deepEqual(shortages(arrange([...base,{...sent,lines:[{...sent.lines[0],qty:4,got:4}]}])).map(({item,want})=>[item.label,want])[0],['Robinet',4],'ce qui est déjà arrivé n’est plus attendu');
  assert.deepEqual(shortages(arrange([{...pipe,low:0},move(pipe,'pose',3)])),[],'sans seuil, un article ne se réclame jamais');
  assert.deepEqual(shortages(arrange([pipe,move(pipe,'achat',10)])),[],'au seuil exact, rien ne presse');
  const [draft]=toOrder(arrange(base),day);
  assert.equal(draft.supplierId,shop.id);assert.equal(draft.state,'brouillon');assert.deepEqual(draft.lines.map(l=>[l.label,l.qty,l.price]),[['Robinet',4,2000],['Tube cuivre',26,500]]);
  assert.equal(recordSchema.safeParse(draft).success,true);
  assert.deepEqual(toOrder(arrange([{...pipe,supplierId:''}]),day).map(o=>o.supplierId),[''],'sans fournisseur, la commande attend son nom');
});
test('Recevoir une commande entre les pièces au prix payé, en une ou plusieurs fois',()=>{
  const order={...newRow('order',{supplierId:shop.id,date:day,state:'envoyee',lines:[{item:pipe.id,label:'Tube cuivre',qty:10,price:450},{item:tap.id,label:'Robinet',qty:2,price:2000},{item:'',label:'Livraison',qty:1,price:900}]}),rev:2};
  const [half,...first]=received(order,[4,0,1],day,van.id);
  assert.equal(half.state,'envoyee');assert.deepEqual(half.lines.map(l=>l.got),[4,0,1]);assert.deepEqual(first.map(m=>[m.why,m.itemId,m.qty,m.cost,m.spotId]),[['achat',pipe.id,4,450,van.id]]);
  const [full,...rest]=received({...half,rev:3},[6,2,0],day,'');
  assert.equal(full.state,'recue');assert.deepEqual(rest.map(m=>[m.itemId,m.qty]),[[pipe.id,6],[tap.id,2]]);
  assert.throws(()=>received({...half,rev:3},[7,0,0],day,''),/plus que/);
  for(const row of [half,full,...first,...rest])assert.ok(recordSchema.safeParse(row).success);
});
test('Valider les pièces posées les sort du stock une seule fois',()=>{
  const v=visit({state:'fini',work:'Fait'}),mine=kit(v,[line(pipe,4),{item:'',label:'Silicone',qty:1,price:0}]),rows=placed(mine,v,[3.5,1],day,'');
  assert.deepEqual([rows[0].used,rows[0].lines[0].qty],[day,3.5]);assert.deepEqual(rows.slice(1).map(m=>[m.why,m.qty,m.visitId]),[['pose',3.5,v.id]]);
  assert.throws(()=>placed({...mine,used:day},v,[1,1],day,''),/déjà/);
});
test('Un inventaire n’écrit que les écarts, et un transfert garde le total',()=>{
  const rows=arrange([pipe,tap,van,move(pipe,'achat',20),move(tap,'achat',3)]);
  assert.deepEqual(counted(rows,'',{[pipe.id]:18.5,[tap.id]:3},day).map(m=>[m.itemId,m.why,m.qty]),[[pipe.id,'moins',1.5]]);
  assert.deepEqual(counted(rows,van.id,{[tap.id]:1},day).map(m=>[m.why,m.qty,m.spotId]),[['plus',1,van.id]]);
  const both=transferred(pipe,'',van.id,5,day),after=levels(arrange([pipe,van,move(pipe,'achat',20),...both.map(m=>({...m,rev:1}))])).get(pipe.id);
  assert.deepEqual([after.total,after.at(''),after.at(van.id)],[20,15,5]);
});
test('Un code scanné retrouve son article, par code-barres ou par référence',()=>{
  const rows=arrange([pipe,tap]);
  assert.equal(findCode(rows,' 3760001 ')?.label,'Tube cuivre');assert.equal(findCode(rows,'rb-1')?.label,'Robinet');assert.equal(findCode(rows,'376'),undefined,'un code incomplet ne choisit rien');assert.equal(findCode(rows,''),undefined);
});
test('Le message au fournisseur donne références et quantités, sans parler de tes clients',()=>{
  const order=newRow('order',{supplierId:shop.id,date:day,notes:'Pour Mme Schmitt',lines:[{item:pipe.id,label:'Tube cuivre',qty:2.5,price:450}]}),text=askSupplier({...newCompany(),name:'Martin',contact:'Léa'},order,arrange([pipe]));
  assert.match(text,/TC-14/);assert.match(text,/2,5\sm/);assert.match(text,/^Bonjour/);assert.doesNotMatch(text,/Schmitt|4,50/);
});
test('Le chargement du matin réunit ce qui est prévu pour les travaux du jour, et ce qui est au devis',()=>{
  const seller={kind:'issuer',rev:1,legal:'Test',form:'EI',companyType:'',capital:'',siren:'123456782',address:'Ici',email:'',tax:'franchise',vatId:'',debits:false,instructions:'',mentions:'',prefix:'F-',initial:1,delay:30};
  const quote=accept({...newQuote(newCompany(),day,client.id,seller),rev:1,seq:1,label:'Salle de bains',lines:[{label:'Mitigeur',qty:2,unit:5000,rate:0}],withdrawal:''},{accepted:day,signer:'Léa',signature:''},seller,client);
  const a=visit({time:'14:00'}),b=visit({time:'08:00',quote:quote.id,label:'Bain'}),c=visit({date:shift(day,1)}),off=visit({state:'annule'});
  const list=loading(arrange([client,quote,a,b,c,off,pipe,kit(a,[line(pipe,3)]),kit(off,[line(pipe,9)])]),day);
  assert.deepEqual(list.map(({visit,things})=>[visit.label,things.map(t=>[t.label,t.qty,t.from])]),[['Bain',[['Mitigeur',2,'devis']]],['Pose',[['Tube cuivre',3,'prevu']]]]);
  assert.equal(new Set(list.flatMap(l=>l.things.map(t=>t.key))).size,2,'chaque case à cocher a son repère');
});

// Au serveur : plusieurs fiches ensemble, ou aucune.
async function firm(){const site=openSite('a@exemple.fr'),me=await site.enter('a@exemple.fr');await me.company({...newCompany(),name:'Martin',contact:'Léa'});const {space}=await me.read();return {site,me,space,all:async rows=>{const r=await me.send({rows},space);return {status:r.status,...await r.json()}},count:kind=>site.sqlite.prepare('SELECT COUNT(*) AS n FROM records WHERE kind=?').get(kind).n}}
const fresh=row=>({...row,rev:0});
test('Une réception s’enregistre en entier, ou pas du tout',async()=>{
  const {me,space,all,count}=await firm();for(const row of [shop,pipe,tap])assert.equal((await me.write(fresh(row),space)).status,200);
  const order=newRow('order',{supplierId:shop.id,date:day,state:'envoyee',lines:[{item:pipe.id,label:'Tube cuivre',qty:10,price:450}]});await me.write(order,space);
  const good=received({...order,rev:1},[10],day,'');
  // Une ligne vise un article qui n'existe pas : rien ne s'écrit, pas même la commande.
  assert.equal((await all([...good,{...good[1],id:crypto.randomUUID(),itemId:crypto.randomUUID()}])).status,409);assert.equal(count('move'),0);
  assert.equal((await me.read()).rows.find(r=>r.kind==='order').state,'envoyee');
  const done=await all(good);assert.equal(done.status,200);assert.deepEqual(done.rows.map(r=>[r.kind,r.rev]),[['order',2],['move',1]]);assert.equal(count('move'),1);
  assert.equal((await all(good)).status,409,'la même réception envoyée deux fois');assert.equal(count('move'),1);
});
test('Un envoi groupé suit les mêmes règles que les autres',async()=>{
  const {me,space,all,site}=await firm();await me.write(fresh(pipe),space);
  assert.equal((await all([])).status,422);await me.write(fresh(client),space);
  assert.equal((await all([{...newQuote(newCompany(),day,client.id),label:'Pose',lines:[{label:'Pose',qty:1,unit:100,rate:0}],withdrawal:''}])).status,422,'un devis reçoit son numéro un par un');
  assert.equal((await all(Array.from({length:81},()=>newRow('move',{itemId:pipe.id,why:'plus',qty:1,date:day})))).status,422);
  const made=await all([newRow('move',{itemId:pipe.id,why:'plus',qty:1,date:day})]);assert.equal(made.status,200);
  assert.equal((await me.write({...made.rows[0],qty:99},space)).status,422,'un mouvement ne se corrige pas');
  assert.equal((await me.write({...pipe,rev:1},space,true)).status,409,'un article qui a un historique ne s’efface pas');
  site.sqlite.exec("UPDATE members SET role='terrain'");
  const by=await all([newRow('move',{itemId:pipe.id,why:'achat',qty:1,date:day,cost:999})]);assert.deepEqual([by.status,by.rows[0].cost],[200,0],'le terrain ne fixe pas un prix d’achat');
  assert.equal(JSON.parse(site.sqlite.prepare('SELECT payload FROM records WHERE id=?').get(by.rows[0].id).payload).cost,0);
  assert.equal((await all([newRow('item',{label:'Autre'})])).status,422);
  const seen=(await me.read()).rows.find(r=>r.kind==='item');assert.deepEqual([seen.label,seen.buy,seen.sell],['Tube cuivre',0,0],'le terrain voit l’article, pas ses prix');
});
test('Le matériel prévu part avec son travail, et l’historique du stock reste',async()=>{
  const {me,space,all,count}=await firm(),v=fresh(visit());for(const row of [client,pipe])await me.write(fresh(row),space);await me.write(v,space);
  assert.equal((await me.write(newRow('kit',{visitId:v.id,lines:[line(pipe,2)]}),space)).status,200);
  assert.equal((await all([newRow('move',{itemId:pipe.id,why:'pose',qty:2,date:day,visitId:v.id})])).status,200);
  assert.equal((await me.write({...v,rev:1},space,true)).status,200);assert.deepEqual([count('kit'),count('move'),count('visit')],[0,1,0]);
});
