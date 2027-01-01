import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {PDFArray,PDFDict,PDFDocument,PDFName,PDFRawStream,decodePDFRawStream} from 'pdf-lib';
import {facturxXml,frame,items,postal} from '../app/facturx.ts';
import {makeFacturx,screenColors} from '../app/facturxPdf.ts';
import {billTotal} from '../app/invoicing.ts';
import {examples} from './facture/exemples.mjs';

// La facture lisible par une machine redit la facture émise, au centime près. Un outil indépendant relit les mêmes exemples : « npm run essai:facture ».
const all=(xml,name)=>[...xml.matchAll(new RegExp('<ram:'+name+'(?: [^>]*)?>([^<]*)</ram:'+name+'>','g'))].map(m=>m[1]),cents=s=>Math.round(Number(s)*100);
test('Le total, la TVA et chaque ligne sont ceux de la facture, pour chaque sorte de document',()=>{
  for(const [name,b] of Object.entries(examples)){
    const xml=facturxXml(b),lines=all(xml,'LineTotalAmount').map(cents),whole=lines.pop();
    assert.equal(cents(all(xml,'GrandTotalAmount')[0]),billTotal(b),name);assert.equal(lines.reduce((a,x)=>a+x,0),whole,name);
    assert.equal(all(xml,'BasisAmount').map(cents).reduce((a,x)=>a+x,0),whole,name);assert.equal(all(xml,'CalculatedAmount').map(cents).reduce((a,x)=>a+x,0)+whole,billTotal(b),name);
    assert.equal(cents(all(xml,'DuePayableAmount')[0]),b.deposit?0:billTotal(b),name);
    // Aucune balise vide, aucun signe qui casserait le fichier.
    assert.doesNotMatch(xml,/<([a-z]+:\w+)[^>]*><\/\1>/,name);assert.doesNotMatch(xml,/undefined|NaN|null/,name);
    // Les trois mentions sans lesquelles une plateforme refuse la facture, une seule fois chacune.
    for(const code of ['PMD','PMT','AAB'])assert.equal(all(xml,'SubjectCode').filter(c=>c===code).length,1,name+' '+code);
  }
});
test('Le cadre et le type disent ce qu’est la facture : biens ou services, acompte, finale, avoir',()=>{
  assert.deepEqual(Object.fromEntries(['franchise','taux','biens','acompte','finale','remise','avoir'].map(name=>[name,[frame(examples[name]),all(facturxXml(examples[name]),'TypeCode')[0]]])),
    {franchise:['S1','380'],taux:['M1','380'],biens:['B1','380'],acompte:['S2','386'],finale:['S4','380'],remise:['M1','381'],avoir:['M1','381']});
  // Un acompte déjà facturé s'enlève en ligne négative : sa TVA n'est pas demandée deux fois.
  const taken=items(examples.finale).filter(l=>l.qty<0);assert.ok(taken.length===3&&taken.every(l=>l.net<0&&l.price>0&&/F-000010/.test(l.label)));assert.match(facturxXml(examples.finale),/<ram:InvoiceReferencedDocument><ram:IssuerAssignedID>F-000010</);
  assert.match(facturxXml(examples.avoir),/<ram:InvoiceReferencedDocument><ram:IssuerAssignedID>F-000002</);
});
test('Les numéros vont à leur place : SIREN, SIRET, service, bon de commande et adresse de facturation',()=>{
  const xml=facturxXml(examples.mairie);assert.match(xml,/<ram:BuyerReference>TECHNIQUE</);assert.match(xml,/<ram:BuyerOrderReferencedDocument><ram:IssuerAssignedID>BC-2027-7</);
  assert.match(xml,/<ram:BuyerTradeParty><ram:GlobalID schemeID="0009">20000000800017<\/ram:GlobalID>/);assert.match(xml,/schemeID="0225">200000008_20000000800017_TECHNIQUE</);assert.match(xml,/<ram:ShipToTradeParty><ram:PostalTradeAddress><ram:PostcodeCode>68200<\/ram:PostcodeCode><ram:LineOne>Résidence Les Tilleuls</);
  // Sans TVA : l'exonération, son code européen, et le SIREN à la place du numéro de TVA.
  const free=facturxXml(examples.franchise);assert.match(free,/VATEX-FR-FRANCHISE/);assert.match(free,/<ram:ID schemeID="FC">123456782</);assert.match(free,/<ram:ExemptionReason>TVA non applicable/);assert.doesNotMatch(free,/DueDateTypeCode/);
  assert.match(facturxXml(examples.debits),/<ram:DueDateTypeCode>5</);assert.match(facturxXml(examples.taux),/Isolant &lt; 40 mm &amp; colle/);
  assert.deepEqual(postal('Résidence A\nBât. B\n4 rue des Lilas\n68100 Mulhouse'),{code:'68100',city:'Mulhouse',lines:['Résidence A','Bât. B','4 rue des Lilas']});assert.deepEqual(postal('quelque part'),{code:'',city:'',lines:['quelque part']});
  assert.deepEqual(postal('1 rue A\n2 rue B\nHall C\nPorte D\n68000 Colmar').lines,['1 rue A','2 rue B','Hall C, Porte D']);
});
test('La description des couleurs est complète : ses trois couleurs font le blanc du papier',()=>{
  const bytes=screenColors(),view=new DataView(bytes.buffer),ascii=(at,n=4)=>String.fromCharCode(...bytes.slice(at,at+n));assert.equal(view.getUint32(0),bytes.length);assert.equal(ascii(36),'acsp');assert.equal(ascii(12,12),'mntrRGB XYZ ');
  const tags=Object.fromEntries(Array.from({length:view.getUint32(128)},(_,i)=>[ascii(132+i*12),[view.getUint32(136+i*12),view.getUint32(140+i*12)]]));assert.deepEqual(Object.keys(tags).sort(),['bTRC','bXYZ','cprt','desc','gTRC','gXYZ','rTRC','rXYZ','wtpt']);
  for(const [name,[at,size]] of Object.entries(tags))assert.ok(at%4===0&&at+size<=bytes.length,name);
  const xyz=name=>[0,1,2].map(i=>view.getInt32(tags[name][0]+8+i*4)/65536),sum=[0,1,2].map(i=>xyz('rXYZ')[i]+xyz('gXYZ')[i]+xyz('bXYZ')[i]);sum.forEach((x,i)=>assert.ok(Math.abs(x-xyz('wtpt')[i])<.002,x+' '+xyz('wtpt')[i]));
});
test('Le PDF garde tout en lui : la facture structurée, ses polices, ses couleurs et sa fiche d’identité',async t=>{
  const real=globalThis.fetch;globalThis.fetch=async url=>new Response(readFileSync(join('public',String(url))));t.after(()=>{globalThis.fetch=real});
  const b=examples.taux,pdf=await PDFDocument.load(await makeFacturx(b,undefined,new Date('2027-01-15T10:00:00Z')),{updateMetadata:false}),{catalog,context}=pdf,text=stream=>new TextDecoder().decode(decodePDFRawStream(stream).decode());
  const files=catalog.lookup(PDFName.of('AF'),PDFArray),spec=files.lookup(0,PDFDict);assert.equal(files.size(),1);assert.equal(spec.lookup(PDFName.of('AFRelationship')).toString(),'/Alternative');assert.equal(spec.lookup(PDFName.of('UF')).decodeText(),'factur-x.xml');
  assert.equal(text(spec.lookup(PDFName.of('EF'),PDFDict).lookup(PDFName.of('F'),PDFRawStream)),facturxXml(b));
  const card=text(catalog.lookup(PDFName.of('Metadata'),PDFRawStream));assert.match(card,/<pdfaid:part>3<\/pdfaid:part><pdfaid:conformance>B</);assert.match(card,/<fx:ConformanceLevel>EN 16931</);assert.match(card,/<rdf:li xml:lang="x-default">Facture F-000002</);assert.equal(pdf.getTitle(),'Facture F-000002');assert.match(card,/2027-01-15T10:00:00\+00:00/);assert.equal(pdf.getCreationDate().toISOString(),'2027-01-15T10:00:00.000Z');
  const intent=catalog.lookup(PDFName.of('OutputIntents'),PDFArray).lookup(0,PDFDict);assert.equal(intent.lookup(PDFName.of('DestOutputProfile'),PDFRawStream).dict.lookup(PDFName.of('N')).asNumber(),3);assert.ok(context.trailerInfo.ID);
  // Une police restée chez le lecteur changerait la facture d'un appareil à l'autre.
  const fonts=context.enumerateIndirectObjects().map(([,o])=>o).filter(o=>o instanceof PDFDict&&o.get(PDFName.of('Type'))?.toString()==='/Font'),kinds=fonts.map(f=>f.get(PDFName.of('Subtype')).toString());assert.ok(kinds.length>=4&&!kinds.includes('/Type1'),kinds.join());
  assert.equal(context.enumerateIndirectObjects().filter(([,o])=>o instanceof PDFDict&&o.get(PDFName.of('Type'))?.toString()==='/FontDescriptor'&&!o.get(PDFName.of('FontFile2'))).length,0);
});
