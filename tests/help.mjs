import {test} from 'node:test';
import assert from 'node:assert/strict';
import {begin,fill,holes,mistakes,moduleState,previous,progress,rootsOf,screenOf,searcher,settle,wordsOf} from '../app/help.ts';
import {topics} from '../app/helpTexts.ts';
import {doubts,moduleOff,screens} from '../app/helpScreens.ts';
import {guides} from '../app/guides.ts';
import {localVoice,reader,sentences} from '../app/speech.ts';
import {menu} from '../app/ui.tsx';
import {tradeIds,trades} from '../app/trades.ts';
import {newCompany} from '../app/company.ts';
import {brokenLinks,readScreen,unexplained,writtenMarks} from './support/coverage.mjs';
import {company,everything} from './support/everything.mjs';

const kinds=['plombier','peintre','coiffeur','graphiste','toiletteur','mecanicien'];
const all=Object.fromEntries(kinds.map(trade=>[trade,everything(trade)]));
const placed=new Set([...writtenMarks(),...Object.values(all).flat().flatMap(html=>[...readScreen(html).marks])]);
const flat=text=>text.replace(/[\u00a0\u202f]/g,' ');

test('Chaque bouton, chaque lien et chaque case a son explication',()=>{
  for(const [trade,list] of Object.entries(all))assert.deepEqual(unexplained(list,topics),[],trade);
});
test('Tout ce que l’aide nomme existe : sujets, guides, cibles et écrans',()=>{
  assert.deepEqual(brokenLinks({topics,guides,screens},placed),[]);
  assert.deepEqual([...placed].filter(id=>!Object.hasOwn(topics,id)),[]);
});
test('Le contrôle attrape une cible inexistante, une commande sans aide et une explication effacée',()=>{
  const some=all.plombier[0]+'<div><button>Nouvelle commande</button></div><label>Nouvelle case<input name="neuve"/></label>';
  const found=unexplained([some],topics);
  assert.deepEqual(found.map(t=>t.replace(/ « .*» : /,' : ')),['button : aucune aide','input : aucune aide']);
  assert.match(found[0],/Nouvelle commande/);
  assert.match(unexplained(['<button data-help="rien.du.tout">Oubli</button>'],topics)[0],/« rien\.du\.tout » n’a pas d’explication/);
  const wrong={topics:{...topics,neuf:{title:'Neuf',short:'Neuf.',target:'nulle.part',see:['absent'],guide:'perdu'}},guides:{...guides,neuf:{title:'Neuf',start:{},steps:[{at:()=>true,target:['nav.add','bouton.disparu'],say:'Ici.'}],end:{say:'Fini.'}}},screens};
  assert.deepEqual(brokenLinks(wrong,placed),['neuf : la cible « nulle.part » n’est sur aucun écran','neuf : le guide « perdu » n’existe pas','neuf : le sujet « absent » n’existe pas','guide neuf, étape 1 : la cible « bouton.disparu » n’est sur aucun écran']);
});
test('Chaque écran a un titre, une phrase, deux ou trois questions et un genre',()=>{
  for(const {id} of menu)assert.ok(screens[id],id);
  for(const [id,s] of Object.entries(screens)){
    assert.ok(s.title&&s.about&&s.kind,id);
    assert.ok(s.asks.length>=2&&s.asks.length<=5,id+' : '+s.asks.length+' questions');
    assert.ok(s.about.length<=190,id+' : '+s.about.length+' signes');
    if(typeof s.kind==='function'||s.kind==='final')assert.ok(s.fix||s.fixes?.length,id+' : aucune correction');
  }
});

// Tous les textes de l'aide, tels qu'un métier les lit.
const written=[...Object.entries(topics).flatMap(([id,t])=>['title','ask','short','how','example','then','later','fix','point'].map(key=>[id+'.'+key,t[key]]).concat((t.says??[]).map(s=>[id+'.says',s]),(t.choices??[]).map(c=>[id+'.choices',c.label]))),
  ...Object.entries(screens).flatMap(([id,s])=>[['écran '+id,s.title],['écran '+id,s.about],['écran '+id,typeof s.fix==='string'?s.fix:''],['écran '+id,s.next]]),
  ...Object.entries(guides).flatMap(([id,g])=>[['guide '+id,g.title],...g.steps.flatMap(s=>[s.part,typeof s.say==='string'?s.say:'',s.missing].map(t=>['guide '+id,t])),['guide '+id,typeof g.end.say==='string'?g.end.say:''],...(g.end.next??[]).map(n=>['guide '+id,n.label])]),
  ...Object.entries(moduleOff).map(([id,t])=>['module '+id,t]),...Object.entries(doubts).flatMap(([id,d])=>[['doute '+id,d.text],['doute '+id,d.label]])].filter(([,t])=>t);
test('Les textes prennent les mots du métier, sans trou ni accord de travers',()=>{
  const names=new Set(Object.keys(wordsOf('plombier')));
  for(const [from,line] of written)for(const [,word] of line.matchAll(holes))assert.ok(names.has(word[0].toLowerCase()+word.slice(1)),from+' : {'+word+'}');
  const foreign={plombier:/(?<!\p{L})missions?(?!\p{L})/iu,coiffeur:/(?<!\p{L})(interventions?|missions?)(?!\p{L})/iu,graphiste:/(?<!\p{L})interventions?(?!\p{L})/iu,menage:/(?<!\p{L})missions?(?!\p{L})/iu};
  const wrong={
    coiffeur:/rendez-vous (terminée|passée|ouverte|prévue|commencée|enregistrée|signée|réglée)|(?<!\p{L})(une |aucune |nouvelle |la |cette |ta |l’|d’)rendez-vous|(?<!\p{L})(de|à) le /iu,
    graphiste:/(?<!\p{L})(missions? (terminés?|passés?|prévus?|commencés?|enregistrés?|signés?|réglés?)(?!\p{L})|(un |aucun |nouveau |le |ce |du |ton |l’|d’)missions?(?!\p{L}))/iu,
    plombier:/(?<!\p{L})(interventions? (terminés?|passés?|prévus?|commencés?|enregistrés?|signés?|réglés?)(?!\p{L})|(un|aucun|nouveau|le|ce|la|du|de|ta) interventions?)/iu
  };
  for(const [from,line] of written)for(const trade of ['plombier','coiffeur','graphiste','menage']){
    // Les mots que l'artisan tape peuvent être ceux d'un autre métier. Ils ne s'affichent pas.
    if(from.endsWith('.says'))continue;
    const text=fill(line,trade);
    assert.equal(text.match(foreign[trade])?.[0],undefined,trade+', '+from+' : '+text);
    if(wrong[trade])assert.equal(text.match(wrong[trade])?.[0],undefined,trade+', '+from+' : '+text);
  }
});
test('Les textes tutoient, restent courts et n’ont aucun signe seul à la ligne',()=>{
  for(const [from,line] of written){
    const text=fill(line,'plombier');
    assert.equal(text.match(/.{0,30}(?: [:;?!»%€]|« ).{0,20}/)?.[0],undefined,from);
    assert.equal(text.match(/[^.!?…»)]$/)&&/\.(short|how|example|then|later|fix)$/.test(from)?text:undefined,undefined,from+' : la phrase ne finit pas');
    assert.doesNotMatch(text,/(?<!\p{L})(vous|votre|vos)(?!\p{L})|-vous(?!\p{L})(?<!rendez-vous)/iu,from);
    assert.doesNotMatch(text,/simplement|c’est (pourtant )?simple|évident|facile|il suffit|n’importe qui|→|•|ITPRO|cliquer?|clique |bouton droit|icône|interface|champ obligatoire/i,from+' : '+text);
    assert.doesNotMatch(text,/ {2}|\.\.|'/,from+' : '+text);
  }
  for(const [id,t] of Object.entries(topics)){
    assert.ok(t.title.length<=60,id+' : titre de '+t.title.length+' signes');
    assert.ok(t.short.length<=280,id+' : première réponse de '+t.short.length+' signes');
    for(const key of ['how','example','then','later','fix'])assert.ok((t[key]??'').length<=360,id+'.'+key+' : '+t[key]?.length+' signes');
    assert.ok((t.point??'').length<=140,id+' : '+t.point?.length);
  }
  for(const [id,g] of Object.entries(guides))for(const s of g.steps)if(typeof s.say==='string')assert.ok(s.say.length<=170,id+' : '+s.say);
});

// Un écran inventé, pour suivre un guide sans navigateur.
const scene=({panel=null,facts={},rows={},page='home',issuer=null}={})=>({access:'ready',asked:false,facts,panel,work:{page,day:'2026-12-24',company:company('plombier'),book:{issuer},rows:{quotes:[],...rows}}});
const eye=({touched=false,busy=false,shown=[],filled=[]}={})=>({touched,busy:()=>busy,shown:id=>shown.includes(id),filled:id=>filled.includes(id)});
const {training}=guides,paper={type:'estimate',row:{rev:0}},at=target=>training.steps.findIndex(s=>[s.target].flat().includes(target));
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
  const facts={client:'known',named:true,unit:25000,qty:4},run={id:'training',at:at('line.qty'),kept:[0,1,2,3,4,5]};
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
  assert.equal(settle(agree,{id:'agree',at:sign,kept:[]},inked,eye({touched:true})).at,sign);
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
