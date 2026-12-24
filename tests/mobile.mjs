import {test} from 'node:test';
import assert from 'node:assert/strict';
import {previewMobileImport} from '../app/importPlan.ts';
import {arrange,newPerson,newVisit} from '../app/model.ts';
const person={...newPerson(),name:'Client local'};
const job=newVisit('2026-12-19',person.id);
const data={format:1,source:'itpro68-ios',day:job.date,people:[person],visits:[job],expenses:[],changed:[job.id,person.id]};
test('L’import respecte les relations même si les changements sont désordonnés',()=>{
 const x=previewMobileImport(data,arrange([]));
 assert.deepEqual(x.items.map(row=>row.row.kind),['person','visit']);
 assert.ok(x.items.every(x=>!x.problem));
});
test('Un nouvel import identique ne crée aucun doublon',()=>{
 const x=previewMobileImport(data,arrange([{...person,rev:1},{...job,rev:2}]));
 assert.equal(x.identical,2);assert.equal(x.items.length,0);
});
test('Un conflit de contact bloque aussi son intervention',()=>{
 const x=previewMobileImport(data,arrange([{...person,rev:1,name:'Nom modifié'}]));
 assert.ok(x.items.every(x=>x.problem));
});
test('Une modification valide peut passer, un rapport signé est protégé',()=>{
 const signed={...job,rev:3,state:'fini',work:'Service livré',signer:'Client',signature:'M10,10L30,30'};
 const source={...data,visits:[{...signed,work:'Autre'}]};
 const local=arrange([{...person,rev:1},signed]);
 assert.ok(previewMobileImport(source,local).items[0].problem);
 assert.equal(previewMobileImport({...data,visits:[{...signed,paid:job.date}]},local).items[0].problem,'');
});
test('La prévisualisation bloque les paiements futurs sans bloquer les autres fiches',()=>{
 const incoming={...job,state:'fini',paid:'2026-12-20'};
 const result=previewMobileImport({...data,visits:[incoming]},arrange([]),'2026-12-19');
 assert.equal(result.items[0].problem,'');
 assert.match(result.items[1].problem,/futur/);
});
test('Rejet des dossiers incomplets et des exemples',()=>{
 assert.throws(()=>previewMobileImport({...data,demo:true},arrange([])));
 assert.throws(()=>previewMobileImport({...data,changed:['000']},arrange([])));
 assert.throws(()=>previewMobileImport({...data,people:[person,person]},arrange([])));
});

