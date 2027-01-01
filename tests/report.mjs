import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument} from 'pdf-lib';
import {makeReportPDF} from '../app/reportPdf.ts';
import {newVisit} from '../app/model.ts';
import {jobFor} from '../app/words.ts';
import {jpeg} from './support/image.mjs';
import {pdfOverlaps,pdfWords} from './support/pdf.mjs';

// Le compte rendu d'un travail terminé, en PDF : ce qui a été fait, les photos et la signature du client. Aucun prix : ce n'est ni un devis, ni une facture.
const v=(more={})=>({...newVisit('2026-12-28',crypto.randomUUID()),rev:3,state:'fini',time:'08:30',minutes:90,label:'Fuite sous l’évier',work:'Joint remplacé, essai sous pression pendant dix minutes.',signature:'M10,10L60,40L120,20L180,60L220,30',signer:'Alice Muller',price:12345,...more});
const owner={name:'Martin Plomberie',lines:['12 rue du Test\n68000 Colmar','SIREN 123 456 782']},client={name:'Alice Muller',lines:['2 rue du Port','68300 Saint-Louis']},shot=(when,at)=>({id:at,visit:'x',when,at,bytes:new Uint8Array(jpeg)});
const draw=(more={},job=jobFor('plombier'))=>makeReportPDF({v:v(),owner,client,job,place:'Sur place',cover:'2027-12-28',shots:[],...more}),flat=bytes=>pdfWords(bytes).replace(/[\s\u00a0\u202f]+/g,' ');
test('Le compte rendu dit ce qui a été fait, quand, où, pour qui, et porte la signature',async()=>{
  const {bytes,lost}=await draw({shots:[shot('before','2026-12-28T07:35:00.000Z'),shot('after','2026-12-28T09:05:00.000Z')]}),words=flat(bytes);assert.deepEqual(lost,[]);
  for(const text of ['RAPPORT D’INTERVENTION','Martin Plomberie','Alice Muller','2 rue du Port','Fuite sous l’évier','28 décembre 2026 à 08:30','1 h 30','Joint remplacé, essai sous pression','Signé par Alice Muller','Garantie sur ce travail jusqu’au 28 décembre 2027','Avant, 28 décembre 2026 à 08:35','Après, 28 décembre 2026 à 10:05'])assert.ok(words.includes(text),text);
  assert.doesNotMatch(words,/123,45|€|undefined|NaN/,'aucun prix');assert.deepEqual(await pdfOverlaps(bytes),[]);assert.equal((await PDFDocument.load(bytes)).getTitle(),'RAPPORT D’INTERVENTION');
});
test('Sans signature, sans photo ni garantie, il le dit simplement, avec les mots du métier',async()=>{
  const {bytes}=await draw({v:v({signature:'',signer:'',work:''}),cover:'',place:''},jobFor('coiffeur')),words=flat(bytes);assert.match(words,/COMPTE RENDU/);assert.match(words,/Sans signature du client/);assert.doesNotMatch(words,/Garantie|Photos|INTERVENTION/);assert.deepEqual(await pdfOverlaps(bytes),[]);
  // Un long récit et douze photos tiennent sur plusieurs pages, et une image abîmée se nomme.
  const long=await draw({v:v({work:'Une étape de plus. '.repeat(250)}),shots:[...Array.from({length:11},(_,i)=>shot(['before','during','after'][i%3],'2026-12-28T07:'+(10+i)+':00.000Z')),{...shot('after','2026-12-28T09:59:00.000Z'),bytes:new Uint8Array([1])}]});
  assert.deepEqual(await pdfOverlaps(long.bytes),[]);assert.deepEqual(long.lost,['photo du 28 décembre 2026 à 10:59']);
});
