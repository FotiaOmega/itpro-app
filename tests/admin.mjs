import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adminIds,isAdmin,requireAdmin} from '../lib/admin.ts';

const as=userId=>async()=>userId?{userId}:null;

test('Liste des propriétaires : espaces ignorés, entrées vides écartées',()=>{
  assert.deepEqual([...adminIds(' a , ,b,')],['a','b']);
  assert.equal(adminIds(undefined).size,0);
  assert.equal(isAdmin('a','a,b'),true);
  assert.equal(isAdmin('A','a,b'),false);
  assert.equal(isAdmin('','a,,b'),false);
});

test('Refus par défaut : liste absente ou vide, visiteur anonyme, compte hors liste',async()=>{
  const report=console.error;console.error=()=>{};
  try{
    for(const csv of [undefined,null,'',' , ']){
      const r=await requireAdmin(as('proprietaire'),csv);
      assert.ok(r instanceof Response);
      assert.equal(r.status,403);
    }
  }finally{console.error=report}
  const guest=await requireAdmin(as(''),'proprietaire');
  assert.equal(guest.status,401);
  assert.equal('account' in await guest.json(),false);
  const other=await requireAdmin(as('intrus'),'proprietaire');
  assert.equal(other.status,403);
  assert.equal(other.headers.get('cache-control'),'private, no-store, max-age=0');
  // Seul l'identifiant du visiteur lui-même est rappelé, jamais la liste.
  assert.deepEqual(await other.json(),{message:'Compte non autorisé.',account:'intrus'});
});

test('Compte autorisé : le compte est rendu tel quel',async()=>{
  assert.deepEqual(await requireAdmin(as('proprietaire'),'autre, proprietaire'),{userId:'proprietaire'});
});
