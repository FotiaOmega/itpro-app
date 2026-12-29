import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {Assist} from '../app/assist.tsx';
import {Workspace} from '../app/ui.tsx';
import {keep,opened,practice} from '../app/training.ts';
import {holdSending,send} from '../app/session.ts';
import {tradeIds} from '../app/trades.ts';
import {newPerson,newTask,quoteNumber,recordSchema} from '../app/model.ts';
import {visitFor} from '../app/company.ts';
import {emptyBook} from '../app/invoicing.ts';
import {render} from './support/everything.mjs';
import {depositOf,newQuote,quoteTotal,repeatQuote} from '../app/quotes.ts';

const day='2026-12-24';
const exercise=trade=>{
  const {company,client,issuer}=practice(trade),quote={...newQuote(company,day,client.id,issuer),label:'Essai',deposit:30,lines:[{label:company.services[0].label,qty:4,unit:25000,rate:0}]};
  return {company,client,issuer,quote};
};
test('Chaque métier a son entraînement : 1 000 € et 300 € demandés, avec les calculs de l’application',()=>{
  for(const trade of tradeIds){
    const {company,client,quote}=exercise(trade),kept=keep([client],quote);
    assert.ok(kept&&'row' in kept,trade+' : '+JSON.stringify(kept));
    assert.equal(quoteTotal(kept.row),100000,trade);
    assert.equal(depositOf(kept.row),30000,trade);
    assert.equal(client.name,'Mme Muller');
    assert.ok(recordSchema.safeParse(client).success,trade);
    // Aucun prix de marché n'est inventé : l'artisan écrit celui de l'exercice.
    assert.ok(company.services.length&&company.services.every(s=>s.price===null),trade);
  }
});
test('Un devis d’essai reste en mémoire et ne prend aucun numéro',()=>{
  const {client,quote}=exercise('plombier'),before=[client],first=keep(before,quote);
  assert.deepEqual([first.entries.length,before.length,first.row.rev,first.row.seq,quoteNumber(first.row)],[2,1,1,0,'']);
  const second=keep(first.entries,{...first.row,lines:[{...first.row.lines[0],qty:5}]});
  assert.deepEqual([second.entries.length,quoteTotal(second.row),second.row.rev],[2,125000,2],'la correction remplace le devis');
  assert.ok('row' in keep(second.entries,repeatQuote(second.row,day)));
});
test('L’entraînement ne signe, n’efface et ne planifie rien',()=>{
  const {company,client,quote}=exercise('plombier'),{row,entries}=keep([client],quote);
  assert.equal(keep(entries,row,true),null,'une suppression');
  assert.equal('row' in (keep(entries,{...row,accepted:day,signer:'Mme Muller',signature:'M10,10L30,30'})??{}),false,'une signature');
  assert.equal(keep(entries,{...row,refused:day}),null,'un refus');
  assert.equal(keep(entries,{...row,seq:4}),null,'un numéro');
  assert.equal(keep(entries,newTask(day,client.id,'Rappel')),null,'une autre fiche');
  const visit=visitFor(company,day);
  assert.equal(keep(entries,{...visit,label:'Essai',clientId:client.id}),null);
  assert.match(keep(entries,{...row,label:''}).issue,/\p{L}/u,'une fiche incomplète garde le même message qu’en vrai');
  assert.deepEqual([...opened].sort(),['estimate','estimates','home','new','quote']);
});
test('Aucun envoi ne part tant que l’entraînement est ouvert',async()=>{
  const real=globalThis.fetch;let calls=0;
  globalThis.fetch=async()=>{calls++;return new Response('{}')};
  try{
    const release=holdSending();
    await assert.rejects(send('/api/records',{row:newPerson()},'0'.repeat(64)),/entraînement/);
    assert.equal(calls,0);
    release();await send('/api/records',{});
    assert.equal(calls,1,'l’envoi reprend à la sortie');
  }finally{globalThis.fetch=real}
});
test('L’espace d’essai est écrit de zéro : rien du vrai espace n’y entre',()=>{
  const code=readFileSync('app/TrainingView.tsx','utf8');
  // Du vrai espace, l'exercice ne reçoit que le métier et la date.
  assert.deepEqual(code.match(/.*=useWork\(\).*/g).map(line=>/const (\{.*?\})=useWork\(\)/.exec(line)[1]),['{company:{trade},day}']);
  assert.equal(code.match(/useWork\(/g).length,1,'le vrai espace n’est lu qu’à un seul endroit');
  assert.doesNotMatch(code,/fetch\(|send\(|readSpace|\.\.\.work/);
  // La porte du réseau se ferme avec l'exercice, et se rouvre quand il disparaît.
  assert.match(code,/useEffect\(\(\)=>holdSending\(\),\[\]\)/);
});
test('Le navigateur ne parle au réseau que par quatre portes connues',()=>{
  // « send » se ferme pendant l'exercice, « readSpace » ne fait que lire, et la vérification anti-robot vient avant la connexion.
  // « keepShell » demande la page d'ouverture, la même pour tous, sans la session : « tests/install.mjs » le vérifie.
  const doors=readdirSync('app').filter(f=>/\.tsx?$/.test(f)).filter(f=>/fetch\(|sendBeacon|XMLHttpRequest|WebSocket|EventSource/.test(readFileSync('app/'+f,'utf8')));
  assert.deepEqual(doors.sort(),['device.ts','human.ts','session.ts']);
  assert.equal(readFileSync('app/device.ts','utf8').match(/fetch\(|sendBeacon|XMLHttpRequest|WebSocket|EventSource/g).length,1);
});
test('Les écrans de l’entraînement n’appellent, n’écrivent et n’impriment rien',()=>{
  for(const trade of ['plombier','coiffeur','graphiste']){
    const {company,client,issuer,quote}=exercise(trade),{row}=keep([client],quote),shared={entries:[client,row],payments:[],book:{...emptyBook(),issuer},training:{quit(){},note:''}};
    const screens=[{page:'home'},{page:'estimates'},{panel:{type:'new'}},{panel:{type:'estimate',row}},{panel:{type:'quote',id:row.id}}].map(what=>render(company,{...shared,...what}));
    for(const html of screens)assert.doesNotMatch(html,/href="(tel|mailto|https?|sms):|data-help="pdf\./,trade);
    // Le devis est marqué, sans numéro qui pourrait passer pour un vrai.
    assert.match(screens[4],/class="sample">EXEMPLE</);
    assert.doesNotMatch(screens[4],/D-\d/);
    // Le même devis, hors de l'entraînement, a bien ses boutons.
    assert.match(render(company,{...shared,training:undefined,panel:{type:'quote',id:row.id}}),/data-help="pdf\./);
  }
});
test('Un autre espace repart d’une aide vide : ni question, ni guide, ni message ne passe d’un dossier à l’autre',()=>{
  const aidOf=space=>{
    let made;const Probe=()=>made=Assist({scene:{access:'ready',panel:null,asked:false},children:null});
    html(el(Workspace.Provider,{value:{space,page:'home',company:practice('plombier').company,rows:{}}},el(Probe)));
    return made.key;
  };
  assert.equal(aidOf('atelier-1'),aidOf('atelier-1'));
  assert.notEqual(aidOf('atelier-1'),aidOf('atelier-2'));
});
