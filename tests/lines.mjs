import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lineSchema,amounts,sums,quantity,parseQty,measures} from '../app/lines.ts';
import * as invoicing from '../app/invoicing.ts';

const line=(more={})=>({label:'Pose de carrelage',qty:1,unit:4500,rate:0,...more});

test('Une ligne accepte une quantité à deux décimales et une unité connue',()=>{
  for(const qty of [1,3,9999,.25,1.5,1.15,2.07,12.34,999.99])assert.ok(lineSchema.safeParse(line({qty,unit:100})).success,String(qty));
  for(const qty of [0,-1,1.234,.001,10000,NaN,Infinity,'2'])assert.ok(!lineSchema.safeParse(line({qty})).success,String(qty));
  for(const measure of measures)assert.ok(lineSchema.safeParse(line({measure})).success,measure);
  for(const measure of ['','unité','tonne',null])assert.ok(!lineSchema.safeParse(line({measure})).success,String(measure));
  // Une ligne ne peut pas valoir zéro centime, ni dépasser le plafond d'avant.
  assert.ok(!lineSchema.safeParse(line({qty:.01,unit:1})).success);
  assert.ok(!lineSchema.safeParse(line({qty:9999,unit:999999})).success);
});

test('Le montant d’une ligne est juste au centime, quantité décimale comprise',()=>{
  for(const [qty,unit,gross] of [[1.5,4500,6750],[2.07,1999,4138],[.25,3333,833],[1.15,100,115],[12.34,4550,56147],[.5,1,1],[3,350,1050]])
    assert.equal(amounts(line({qty,unit})).gross,gross,qty+' × '+unit);
  const vat=amounts(line({qty:1.5,unit:4500,rate:2000}));
  assert.deepEqual([vat.net,vat.tax,vat.gross],[5625,1125,6750]);
  const all=sums([line({qty:1.5,rate:2000}),line({qty:2.5,unit:1055,rate:1000})]);
  assert.deepEqual([all.gross,all.net,all.tax],[9388,8023,1365]);
  assert.deepEqual([...all.byRate.keys()],[2000,1000]);
});

test('Une quantité tapée à la française est comprise, une faute de frappe est refusée',()=>{
  for(const [typed,qty] of [['1',1],['1,5',1.5],['1.5',1.5],[' 12,25 ',12.25],['0,5',.5],['3,',3]])assert.equal(parseQty(typed),qty,typed);
  for(const typed of ['','1,555','un','-2','12345','1 2','2h'])assert.ok(Number.isNaN(parseQty(typed)),typed);
});

test('Une quantité se lit avec son unité, au pluriel à partir de deux',()=>{
  const said=(qty,measure,plain)=>quantity(line({qty,...(measure?{measure}:{})}),plain).replace(/[\u00a0\u202f]/g,' ');
  assert.equal(said(2),'2');
  assert.equal(said(1,undefined,'unité'),'1 unité');
  assert.equal(said(3,undefined,'unité'),'3 unités');
  assert.equal(said(1.5,'heure'),'1,5 heure');
  assert.equal(said(2,'heure'),'2 heures');
  assert.equal(said(12.5,'m²'),'12,5 m²');
  assert.equal(said(40,'km'),'40 km');
  assert.equal(said(1500,'mot'),'1 500 mots');
  assert.equal(said(2,'jour'),'2 jours');
  assert.equal(said(-3,'jour'),'-3 jours');
  // Une ligne sans unité garde l'écriture des factures déjà émises.
  assert.equal(quantity(line({qty:1500})),'1500');
  assert.equal(quantity(line({qty:12.5})),'12,5');
});

test('Une facture déjà émise garde ses lignes telles quelles : aucune unité ajoutée',()=>{
  const old={label:'Contrôle du tableau',qty:3,unit:4000,rate:0};
  assert.equal(JSON.stringify(lineSchema.parse(old)),JSON.stringify(old));
  // Les factures et les devis partagent les mêmes règles de calcul.
  assert.equal(invoicing.sums,sums);
  assert.equal(invoicing.amounts,amounts);
});
