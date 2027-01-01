import {test} from 'node:test';
import assert from 'node:assert/strict';
import {flat,render,text} from './support/screen.mjs';
import {client,day,firm,shop} from './support/shop.mjs';
import {arrange,recordSchema} from '../app/model.ts';
import {newRow} from '../app/kinds.ts';
import {levels} from '../app/stock.ts';
import {FileError} from '../app/importing.ts';
import {articleLimit,parcels,readArticles} from '../app/stocklist.ts';
import {warm} from '../app/later.tsx';

await warm();

// Le tableau d'un artisan devient des articles : rien ne se devine, rien ne se perd en silence, et rien ne s'écrit avant « Ajouter ».
const bytes=(s,encoding='utf8')=>new Uint8Array(Buffer.from(s,encoding)),none=arrange([],[]);
const read=(s,rows=none)=>readArticles(bytes(s),rows);
const sheet='Référence;Désignation;Code-barres;Fournisseur;Unité;Prix d’achat HT;Prix de vente;Quantité;Stock mini;Emplacement\n'+
  'ROB-12;Robinet 1/2;3245060000011;Négoce du Rhin;pièce;12,50;25,00 €;4;2;Étagère A\n'+
  'TUB-22;Tube cuivre 22;;négoce du rhin;ml;1 234,5;;12,5;;\n'+
  ';"Joint ""plat""; lot de 10";;;lot;0.99;2,40;;;\n';

test('Un tableau français se lit : références, unités, prix et quantités à leur place',()=>{
  const {found,unnamed,ignored}=read(sheet);assert.equal(found.length,3);assert.equal(unnamed,0);assert.deepEqual(ignored,[]);
  const [tap,tube,seal]=found;
  assert.deepEqual([tap.item.label,tap.item.ref,tap.item.code,tap.supplier,tap.item.unit,tap.item.buy,tap.item.sell,tap.qty,tap.item.low],['Robinet 1/2','ROB-12','3245060000011','Négoce du Rhin','u',1250,2500,4,2]);
  // Une colonne sans case va dans les notes, avec son titre.
  assert.equal(flat(tap.item.notes),'Emplacement : Étagère A');
  assert.deepEqual([tube.item.unit,tube.item.buy,tube.qty],['m',123450,12.5]);assert.deepEqual([seal.item.label,seal.item.unit,seal.item.buy,seal.item.sell,seal.qty],['Joint "plat"; lot de 10','lot',99,240,0]);
  for(const {item} of found)assert.ok(recordSchema.safeParse(item).success,item.label);
});
test('Le fichier d’Excel, d’un autre séparateur ou d’un autre alphabet se lit aussi',()=>{
  const win=readArticles(bytes('D\xe9signation;Qt\xe9\r\nV\xe9rin;3\r\n','latin1'),none);assert.deepEqual([win.found[0].item.label,win.found[0].qty],['Vérin',3]);
  assert.equal(read('Stock de la camionnette\nArticle,Stock\n"Vis, 4 mm",100\n').found[0].item.label,'Vis, 4 mm','un titre peut précéder les colonnes');
  assert.equal(read('Nom\tPA\nClou\t0,05\n').found[0].item.buy,5);
});
test('Ce qui ne se lit pas reste vide et se dit : jamais un chiffre au hasard',()=>{
  const [a,b,c,d]=read('Nom;Prix achat;Quantité;Unité;Prix\nA;douze;beaucoup;palette;9,90\nB;-4;-2;kg;\nC;0,001;1,234;m2;\nD;1.234,56;3;;\n').found;
  assert.deepEqual([a.item.buy,a.qty,a.item.unit],[0,0,'u']);assert.match(flat(a.item.notes),/Prix achat : douze/);assert.match(flat(a.item.notes),/Quantité : beaucoup/);assert.match(flat(a.item.notes),/Unité : palette/);
  // « Prix » tout court : achat ou vente, le fichier ne le dit pas.
  assert.match(flat(a.item.notes),/Prix : 9,90/);assert.equal(a.item.sell,0);assert.equal(a.odd,true);
  assert.deepEqual([b.item.buy,b.qty,b.item.unit],[0,0,'kg']);assert.match(flat(b.item.notes),/Quantité : -2/);
  const [lost]=read('Nom;EAN\nRobinet;3,24506E+12\n').found;assert.deepEqual([lost.item.code,lost.odd],['',true],'un code abîmé par le tableur ne se garde pas comme un vrai');assert.match(lost.item.notes,/E\+12/);
  assert.deepEqual([c.item.buy,c.qty,c.item.unit],[0,0,'m2']);assert.match(flat(c.item.notes),/0,001/);assert.deepEqual([d.item.buy,d.qty,d.odd],[123456,3,false]);
});
test('Une valeur que la fiche refuserait, ou écrite deux fois, reste à relire dans les notes',()=>{
  const one=s=>read(s).found[0],[double,large,upside]=[one('Nom;Prix achat;Prix achat\nA;1;2\n'),one('Nom;PA;Qté\nA;1000000;100000\n'),one('Nom;Stock mini;Stock maxi\nA;10;5\n')];
  assert.equal(double.item.buy,100);assert.equal(flat(double.item.notes),'Prix achat : 2');
  assert.deepEqual([large.item.buy,large.qty,large.odd],[0,0,true]);assert.match(flat(large.item.notes),/PA : 1000000\b/);assert.match(flat(large.item.notes),/Qté : 100000\b/);
  assert.deepEqual([upside.item.low,upside.item.target,upside.odd],[10,0,true]);assert.match(flat(upside.item.notes),/Stock maxi : 5/);
  for(const {item} of [double,large,upside])assert.ok(recordSchema.safeParse(item).success);
});
test('Un article déjà là n’est pas repris deux fois, ni une ligne répétée dans le fichier',()=>{
  const rows=arrange([newRow('item',{label:'Robinet ancien nom',ref:'rob-12'}),newRow('item',{label:'Coude',code:'0036000291452'}),newRow('item',{label:'Té  égal'})],[]);
  const twins=read('Nom;Réf;EAN\nRobinet;ROB-12;\nCoude 90;;36000291452\nté égal;;\nManchon;M1;\nManchon bis;m1;\nVanne;;\n',rows).found.map(f=>flat(f.twin));
  assert.match(twins[0],/Déjà sur la fiche « Robinet ancien nom »/);assert.match(twins[1],/« Coude »/);assert.match(twins[2],/« Té\s+égal »/);assert.equal(twins[3],'');assert.match(twins[4],/« Manchon », plus haut dans ce fichier/);assert.equal(twins[5],'');
  // Le même code que la ligne du dessus, elle-même déjà connue ; puis le même nom, avec deux références : deux articles.
  const more=read('Nom;Réf;EAN\nRobinet;ROB-12;3245060000011\nRobinet bis;;3245060000011\nVis;V1;\nVis;V2;\n',rows).found.map(f=>flat(f.twin));assert.match(more[1],/Robinet ancien nom/);assert.deepEqual(more.slice(2),['','']);
});
test('Un fichier qui n’est pas un tableau d’articles le dit avec des mots simples',()=>{
  const refused=(s,words)=>assert.throws(()=>read(s),e=>e instanceof FileError&&words.test(flat(e.message)));
  refused('PK\u0003\u0004\0\0',/format CSV/);refused('Nom;Quantité\n\0;4\n',/tableau CSV/);refused('Bonjour\nmonde\n',/Nom|Désignation/);refused('Nom;Quantité\n;4\n',/Aucun article/);refused('Référence;Quantité\nX;4\n',/Aucune colonne « Nom »/);refused('Nom\n'+'Vis\n'.repeat(articleLimit+1),/2 000/);refused('Nom;Quantité\n"Vis;4\n',/guillemet/);
});
test('Les envois restent entiers : un article part avec sa quantité, et un fournisseur ne se crée qu’une fois',()=>{
  const {found}=read('Nom;Fournisseur;Qté;PA\n'+Array.from({length:95},(_,i)=>'Vis '+i+';'+(i%2?'Négoce':'Boulonnerie')+';'+(i+1)+';1,10').join('\n')),spot=newRow('spot',{label:'Camion'}),rows=arrange([newRow('supplier',{label:'NEGOCE'}),spot],[]);
  const sent=parcels(rows,found,{day,spotId:spot.id});assert.ok(sent.every(p=>p.length<=80));
  const all=sent.flat(),items=all.filter(r=>r.kind==='item'),moves=all.filter(r=>r.kind==='move'),firms=all.filter(r=>r.kind==='supplier');
  assert.deepEqual([items.length,moves.length,firms.map(f=>f.label)],[95,95,['Boulonnerie']]);assert.equal(items[1].supplierId,rows.more.supplier[0].id);assert.equal(items[0].supplierId,firms[0].id);
  for(const p of sent)for(const m of p.filter(r=>r.kind==='move'))assert.ok(p.some(r=>r.id===m.itemId),'l’article et sa quantité dans le même envoi');
  // La quantité de départ n'est pas un achat : elle ne change ni les dépenses, ni le prix moyen payé.
  assert.ok(moves.every(m=>m.why==='plus'&&m.spotId===spot.id&&m.date===day&&!m.cost));
  // Un fournisseur part avant l'article qui le cite.
  assert.ok(all.findIndex(r=>r.kind==='supplier')<all.findIndex(r=>r.supplierId===firms[0].id));
});
test('Le serveur range tout, et reprendre après une coupure n’ajoute rien deux fois',async()=>{
  const me=await shop(),{found}=read(sheet),sent=parcels(none,found,{day,spotId:''});
  for(const rows of [...sent,...sent]){const r=await me.send({rows});assert.ok(r.status===200||r.status===409,r.message)}
  const {rows,payments}=await me.read(),store=arrange(rows,payments);assert.deepEqual([store.more.item.length,store.more.supplier.length,store.more.move.length],[3,1,2]);
  const tap=store.more.item.find(i=>i.ref==='ROB-12');assert.equal(levels(store).get(tap.id).total,4);assert.ok(client);
});
test('L’aperçu montre ce qui sera rangé, sépare les doublons et laisse choisir le lieu',()=>{
  const rows=[newRow('item',{label:'Robinet',ref:'ROB-12'})],panel={type:'stocklist'},company={...firm,modules:[...firm.modules,'stock']};
  const empty=text(render({entries:rows,panel,company}));assert.match(empty,/Importer des articles/);assert.match(empty,/Rien ne s’enregistre avant ta validation/);
  const page=text(render({entries:rows,page:'stock',company}));assert.match(page,/Importer un tableau/);
});
