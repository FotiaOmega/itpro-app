import {test} from 'node:test';
import assert from 'node:assert/strict';
import {begin,mistakes,moduleState,previous,progress,rootsOf,screenOf,searcher,settle} from '../app/help.ts';
import {topics} from '../app/helpTexts.ts';
import {guides} from '../app/guides.ts';
import {localVoice,reader,sentences} from '../app/speech.ts';
import {tradeIds,trades} from '../app/trades.ts';
import {newCompany} from '../app/company.ts';
import {company} from './support/everything.mjs';

// Un écran inventé, pour suivre un guide sans navigateur.
const scene=({panel=null,facts={},rows={},page='home',issuer=null,confirmed=null}={})=>({access:'ready',asked:false,facts,panel,work:{page,day:'2026-12-24',company:company('plombier'),book:{issuer},rows:{quotes:[],...rows},confirmed}});
const eye=({touched=false,busy=false,shown=[],filled=[]}={})=>({touched,busy:()=>busy,shown:id=>shown.includes(id),filled:id=>filled.includes(id)});
const {training}=guides,paper={type:'estimate',row:{rev:0}},stepOf=(guide,target)=>guide.steps.findIndex(s=>[s.target].flat().includes(target)),at=target=>stepOf(training,target);
// Un guide en cours, posé à une étape.
const running=(id,target,from=scene())=>({...begin(id,guides[id],from,eye()),panel:from.panel,seen:from.work.confirmed,at:typeof target==='number'?target:stepOf(guides[id],target)});
test('Le guide avance quand le geste a réussi, jamais sur un simple appui ou une erreur',()=>{
  let run=begin('training',training,scene(),eye());
  assert.deepEqual(progress(training,run),{step:1,total:7,part:'Retrouver la création d’un devis'});
  assert.equal(settle(training,run,scene(),eye({touched:true})).at,0,'un appui sans effet');
  run=settle(training,run,scene({panel:{type:'new'}}),eye());
  assert.equal(run.at,at('new.quote'));
  run=settle(training,run,scene({panel:paper}),eye());
  assert.equal(run.at,at('client.list'));
  assert.equal(settle(training,run,scene({panel:paper,facts:{client:'new'}}),eye({touched:true})).at,run.at,'un autre nom écrit');
  run=settle(training,run,scene({panel:paper,facts:{client:'known'}}),eye());
  assert.equal(run.at,at('line.label'));
  const named={client:'known',named:true};
  assert.equal(settle(training,run,scene({panel:paper,facts:named}),eye({touched:true,busy:true})).at,run.at,'encore dans la case');
  run=settle(training,run,scene({panel:paper,facts:named}),eye({touched:true}));
  assert.equal(run.at,at('line.price'));
  assert.equal(settle(training,run,scene({panel:paper,facts:{...named,unit:2500}}),eye({touched:true})).at,run.at,'un autre prix');
  // L'enregistrement échoue : la fenêtre reste ouverte, le guide aussi.
  const save=at('quote.save'),ready={...named,unit:25000,qty:4,deposit:30};
  assert.equal(settle(training,{...run,at:save},scene({panel:paper,facts:ready}),eye({touched:true})).at,save);
  const kept={panel:{type:'quote',id:'q1'},rows:{quotes:[{id:'q1'}]}};
  run=settle(training,{...run,at:save},scene(kept),eye());
  assert.equal(run.at,at('quote.paper'));
  assert.equal(settle(training,{...run,at:training.steps.length-1},scene(kept),eye()).over,true);
});
test('« Retour » attend un nouveau geste, et une fenêtre fermée se rouvre là où l’exercice en était',()=>{
  const facts={client:'known',named:true,unit:25000,qty:4},run=running('training','line.qty',scene({panel:paper}));
  const back=previous(training,run,scene({panel:paper,facts}),eye());
  assert.equal(back,at('line.price'));
  const held={...run,at:back,held:true};
  assert.equal(settle(training,held,scene({panel:paper,facts}),eye()).at,back,'il reste sur l’étape relue');
  assert.equal(settle(training,held,scene({panel:paper,facts}),eye({touched:true})).at>back,true);
  assert.equal(previous(training,{...run,at:0},scene(),eye()),-1);
  // La fiche est fermée au milieu : le guide attend, il ne montre pas un bouton absent.
  const lost=settle(training,run,scene(),eye());
  assert.deepEqual([lost.lost,lost.at],[true,run.at]);
  // Après l'enregistrement, « Reprendre » rouvre le devis d'essai, puis demande de nouveau « Modifier ».
  const five=training.steps.findLastIndex(s=>s.target==='line.total'),quotes=[{id:'q1'}],step=training.steps[five];
  assert.equal(settle(training,{...run,at:five},scene({rows:{quotes}}),eye()).lost,true);
  assert.deepEqual(step.open(scene({rows:{quotes}})),{type:'quote',id:'q1'});
  const again=settle(training,{...run,at:five},scene({panel:{type:'quote',id:'q1'},rows:{quotes}}),eye());
  assert.deepEqual([again.lost,training.steps[again.at].target],[false,'quote.edit']);
});
test('Un guide commence là où en est l’artisan et saute ce qui est déjà rempli',()=>{
  const {quote}=guides,seller={legal:'Léa Martin'},first=begin('quote',quote,scene({issuer:seller}),eye());
  assert.equal(progress(quote,first).total,5,'sans les informations légales');
  assert.equal(progress(quote,begin('quote',quote,scene(),eye())).total,6);
  const half=settle(quote,first,scene({issuer:seller,panel:paper,facts:{client:'known',named:true,priced:true}}),eye());
  assert.equal(quote.steps[half.at].target,'line.total');
  // Une case facultative vide se propose, puis se passe avec le bouton.
  assert.equal(quote.steps[half.at+1].optional,true);
  // Une signature se finit quand l'artisan le dit, pas au premier trait.
  const {agree}=guides,sign=agree.steps.findIndex(s=>s.wait),inked=scene({panel:{type:'agreement',id:'q1'},facts:{signed:true},rows:{quotes:[{id:'q1'}]}});
  assert.equal(settle(agree,running('agree',sign,inked),inked,eye({touched:true})).at,sign);
});
test('Un guide ne se dit fini que si l’application confirme l’enregistrement',()=>{
  const seller={legal:'Léa Martin'},open=scene({issuer:seller,panel:paper,facts:{client:'new'}}),sheet={type:'quote',id:'q1'},quote={kind:'quote',id:'q1'},rows={quotes:[quote]};
  const late=running('quote','quote.timing',open);
  // Il enregistre sans attendre la consigne : le client d'abord, le devis ensuite, puis la fenêtre change.
  const person=settle(guides.quote,late,{...open,work:{...open.work,confirmed:{kind:'person'}}},eye());
  assert.deepEqual([person.at,!!person.over],[late.at,false],'la fiche du client ne termine pas le devis');
  assert.equal(settle(guides.quote,person,scene({issuer:seller,panel:sheet,rows,confirmed:quote}),eye()).over,true);
  // Il ferme la fiche sans enregistrer, ou il regarde un ancien devis : rien n'est fini.
  assert.notEqual(settle(guides.quote,late,scene({issuer:seller}),eye()).over,true);
  const away=settle(guides.quote,late,scene({issuer:seller,panel:sheet,rows}),eye());
  assert.deepEqual([away.lost,!!away.over],[true,false]);
  // Ce qui s'enregistre pendant que le guide attend ailleurs n'est pas le sien.
  assert.notEqual(settle(guides.quote,away,scene({issuer:seller,panel:{...sheet},rows,confirmed:quote}),eye()).over,true);
});
test('Un guide suit celui qui va plus vite, et finit quand il ferme la dernière fenêtre',()=>{
  const {send}=guides,rows={quotes:[{id:'q1'}]},sheet=scene({rows,panel:{type:'quote',id:'q1'}}),letter=scene({rows,panel:{type:'message',id:'q1'}});
  const next=settle(send,running('send','pdf.share',sheet),letter,eye());
  assert.deepEqual([!!next.lost,send.steps[next.at].at(letter)],[false,true],'il a touché « Envoyer » avant « Suite »');
  assert.equal(settle(send,next,scene({rows}),eye()).over,true,'le message est parti, la fenêtre est fermée');
  const back=settle(send,running('send','pdf.share',sheet),scene({rows}),eye());
  assert.deepEqual([!!back.over,back.at],[false,0],'une fenêtre fermée trop tôt ramène au bon geste');
});
test('Clavier ouvert, la première phrase d’une consigne à écrire dit déjà le geste',()=>{
  for(const [id,g] of Object.entries(guides))for(const s of g.steps)if(s.write&&typeof s.say==='string')
    assert.match(s.say,/^(Écris|Choisis|Ajoute|Remplace|Remets|Vérifie|Dis|Change|Colle|Note)(?!\p{L})/u,id+' : '+s.say);
});

test('Une explication se lit avec une voix française de l’appareil, phrase par phrase',()=>{
  const local={lang:'fr-CA',localService:true,name:'a'},best={lang:'fr-FR',localService:true,name:'b'},far={lang:'fr-FR',localService:false,name:'c'},english={lang:'en-US',localService:true,name:'d'};
  assert.equal(localVoice([english,far,local,best]),best);
  assert.equal(localVoice([english,far]),undefined,'une voix distante enverrait le texte ailleurs');
  assert.deepEqual(sentences('Écris 30 si tu veux 300\u00a0€. « Merci\u00a0! » Quand\u00a0? Bientôt'),['Écris 30 si tu veux 300 €.','« Merci ! »','Quand ?','Bientôt']);
  const said=[],states=[],synth={voices:[best],now:null,getVoices(){return this.voices},speak(u){said.push(u.text);this.now=u},cancel(){this.now=null},addEventListener(){},removeEventListener(){}};
  const voice=reader(synth,text=>({text}),state=>states.push(state));
  voice.read('Un. Deux. Trois.');synth.now.onend();
  voice.pause();assert.equal(states.at(-1),'paused');assert.equal(synth.now,null);
  voice.resume();
  assert.deepEqual(said,['Un.','Deux.','Deux.'],'la pause reprend au début de la phrase');
  voice.stop();assert.deepEqual([states.at(-1),synth.now],['idle',null]);
  synth.voices=[far];voice.read('Un.');
  assert.deepEqual([states.at(-1),said.length],['mute',3],'aucune voix locale : rien ne se lit');
  const none=[];reader(undefined,text=>({text}),state=>none.push(state)).read('Un.');
  assert.deepEqual(none,['mute']);
});
test('Une liste de voix en retard est attendue, et une lecture arrêtée ne reprend pas toute seule',()=>{
  const voices=[],said=[],heard={};let ready;
  const synth={getVoices:()=>voices,speak:u=>{said.push(u);},cancel(){},addEventListener:(_,run)=>{ready=run},removeEventListener(){}};
  const voice=reader(synth,text=>({text}),state=>{heard.state=state});
  voice.read('Un. Deux.');assert.equal(said.length,0);
  voices.push({lang:'fr-FR',localService:true});ready();
  assert.deepEqual([said.length,heard.state],[1,'reading']);
  voice.stop();said[0].onend();said[0].onerror?.();
  assert.deepEqual([said.length,heard.state],[1,'idle']);
});

test('Un module masqué, ou que le métier n’a pas, se reconnaît',()=>{
  const firm=company('plombier');
  assert.equal(moduleState({module:'estimates'},firm),'on');
  assert.equal(moduleState({module:'estimates'},{...firm,modules:[]}),'off');
  assert.equal(moduleState({module:'devices'},{...firm,trade:'graphiste'}),'gone');
  assert.equal(moduleState({},firm),'on');
  assert.equal(moduleState({module:'estimates'}),'on','hors de l’espace, rien n’est masqué');
  assert.deepEqual(['email','code','company','unavailable'].map(access=>screenOf({access,panel:null,work:null,asked:false})),['login','code','welcome','offline']);
});
