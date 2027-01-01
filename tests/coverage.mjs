import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {begin,fill,holes,moduleState,rootsOf,screenOf,settle,shut,startsHere,targetsOf,told,wordsOf} from '../app/help.ts';
import {moments,topics} from '../app/helpTexts.ts';
import {screens} from '../app/helpScreens.ts';
import {guides} from '../app/guides.ts';
import {menu} from '../app/ui.tsx';
import {apart,brokenLinks,readCode,readScreen,textsIn,unexplained,unmarked,writtenCode} from './support/coverage.mjs';
import {company,everything,paid,render,shown} from './support/everything.mjs';
import {screenName,summary} from './support/tableau.mjs';

// Une fonction nouvelle vient avec son aide : ces contrôles échouent sinon. La marche à suivre est dans « docs/aide.md ».
const kinds=['plombier','peintre','coiffeur','graphiste','toiletteur','mecanicien'];
const all=Object.fromEntries(kinds.map(trade=>[trade,everything(trade)])),code=writtenCode();
const placed=new Set([...code.marks,...Object.values(all).flat().flatMap(html=>[...readScreen(html).marks])]);

test('Chaque bouton, chaque lien et chaque case a son explication',()=>{
  for(const [trade,list] of Object.entries(all))assert.deepEqual(unexplained(list,topics),[],trade);
  // Même sur un écran qu'aucun test n'affiche.
  assert.deepEqual(unmarked(code.commands),[]);
  assert.deepEqual([...new Set(code.commands.filter(c=>!c.help.length).map(c=>c.where.split(':')[0]))].sort(),apart);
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
  assert.deepEqual(unmarked(readCode('Neuf.tsx','export const Neuf=()=><div data-help="nav.add"><button/></div>;\nexport const Autre=()=><button onClick={()=>show({type:"neuf"})}>Nouvelle commande</button>;').commands),['Neuf.tsx:2 button']);
  const wrong={topics:{...topics,neuf:{title:'Neuf',short:'Neuf.',target:'nulle.part',see:['absent'],guide:'perdu',trail:['aucun.geste']}},guides:{...guides,neuf:{title:'Neuf',start:{},steps:[{at:()=>true,target:['nav.add','bouton.disparu'],say:'Ici.'}],end:{say:'Fini.'}}},screens};
  assert.deepEqual(brokenLinks(wrong,placed),['neuf : la cible « nulle.part » n’est sur aucun écran','neuf : le guide « perdu » n’existe pas','neuf : la cible « aucun.geste » n’est sur aucun écran','neuf : le sujet « aucun.geste » n’existe pas','neuf : le sujet « absent » n’existe pas','guide neuf, étape 1 : la cible « bouton.disparu » n’est sur aucun écran']);
});

// Ce qu'une commande ouvre, quand le code ne l'écrit pas sur le bouton même. Le reste se lit dans le code.
const also={'new.quote':['fenêtre estimate'],'quote.new':['fenêtre estimate'],'quote.agree':['fenêtre agreement'],'quote.collect':['fenêtre deposit'],'draft.save':['fenêtre issue'],'bill.prepare':['fenêtre draft']};
// Ce qui ne se dessine que dans le navigateur, et l'endroit où cela vient : le PDF une fois prêt, le motif de l'avoir une fois son lien touché, l'installation si le navigateur la propose.
const later={'pdf.download':'pdf.print','bill.reason':'bill.credit','install.button':'install.device'};
function marksOn(place){
  const marks=new Set((shown.get('plombier '+place)??[]).flatMap(({html})=>[...readScreen(html).marks]));
  for(const [id,near] of Object.entries(later))if(marks.has(near))marks.add(id);
  return marks;
}
// Suit « Montre-moi » : à chaque écran, la commande la plus proche du but, puis ce qu'elle ouvre.
function arrives(way,place,left=5){
  const marks=marksOn(place),near=way.findIndex(id=>marks.has(id));
  if(!near)return true;
  if(near<0||!left)return false;
  return [...code.opens.get(way[near])??[],...also[way[near]]??[]].some(next=>arrives(way.slice(0,near),next,left-1));
}
test('« Montre-moi » mène à la commande, un geste après l’autre',()=>{
  const lost=[];
  for(const [id,{target,trail=[],at}] of Object.entries(topics)){
    if(target===''||!at)continue;
    const way=[target??id,...trail],places=[at].flat().map(({page,panel})=>panel?'fenêtre '+panel:'page '+(page??'home'));
    for(const place of places)if(!arrives(way,place))lost.push(id+' depuis '+place+' : '+way.join(' ← '));
  }
  assert.deepEqual(lost,[]);
  assert.equal(arrives(['nulle.part','nav.add'],'page home'),false,'un chemin qui ne mène à rien se voit');
});
// Lance un guide depuis un écran déjà affiché, comme le bouton « Fais-le avec moi ».
const from=({html,scene})=>{
  const marks=new Set([...readScreen(html).marks,...(scene.panel?[]:['nav.add'])]),sight={touched:false,busy:()=>false,shown:id=>marks.has(id),filled:()=>false};
  return {marks,launch:id=>{const run=settle(guides[id],begin(id,guides[id],scene,sight),scene,sight),step=guides[id].steps[run.at];return {...run,here:startsHere(guides[id],run,sight,screens[screenOf(scene)].guide===id),on:step&&targetsOf(step).some(t=>marks.has(t)),target:step&&targetsOf(step)[0]}}};
};
test('« Fais-le avec moi » part du bon geste, depuis chaque écran qui le propose',()=>{
  // Une liste encore vide. Une fenêtre sans case dit elle-même quoi faire.
  const empty=['quote.line','bill.line','prices.line'],wrong=new Set();
  for(const [name,list] of shown){
    if(!name.startsWith('plombier '))continue;
    for(const one of list){
      const {marks,launch}=from(one),screen=screenOf(one.scene);
      // Un guide que ce rôle ne peut pas suivre ne se propose pas.
      for(const id of new Set([screens[screen]?.guide,...[...marks].map(m=>topics[m].guide)].filter(id=>id&&!shut(id,one.scene.work?.me?.role)))){
        const run=launch(id);
        // Le seul guide qui peut finir tout de suite dit que personne ne doit d'argent.
        if(run.over?id!=='due':!run.lost&&!run.on&&!topics[run.target].when&&!empty.includes(run.target)&&/<(input|select|textarea)/.test(one.html))wrong.add(name+' : '+id+(run.over?' est déjà fini':' cherche « '+run.target+' »'));
      }
    }
  }
  assert.deepEqual([...wrong],[]);
});
test('Un guide lancé d’ailleurs ouvre un écran où il peut commencer',()=>{
  for(const [id,{start}] of Object.entries(guides))for(const {page='home',panel} of [start].flat()){
    const runs=(shown.get('plombier '+(panel?'fenêtre '+panel:'page '+page))??[]).map(one=>from(one).launch(id));
    assert.ok(runs.some(run=>run.on&&!run.lost&&!run.over),id+' depuis '+(panel??page));
  }
  // La recherche lance un guide de n'importe où. Il montre son premier geste, ou il ouvre d'abord sa page. Il n'annonce jamais une fin sans geste.
  const wrong=new Set();
  for(const [name,list] of shown)if(name.startsWith('plombier '))for(const one of list){
    const {launch}=from(one);
    for(const id of Object.keys(guides)){
      const run=launch(id);
      if(run.over?id!=='due':run.here&&!run.on&&screens[screenOf(one.scene)].guide!==id)wrong.add(name+' : '+id+(run.over?' est déjà fini':' cherche « '+run.target+' »'));
    }
  }
  assert.deepEqual([...wrong],[]);
});
test('Chaque écran a un titre, une phrase, quelques questions et un genre',()=>{
  for(const {id} of menu)assert.ok(screens[id],id);
  for(const [id,s] of Object.entries(screens)){
    assert.ok(s.title&&s.about&&s.kind&&s.next,id);
    // Trois questions s'affichent. Une fiche en a plus, car elles dépendent de ses boutons.
    assert.ok(s.asks.length>=2&&s.asks.length<=7,id+' : '+s.asks.length+' questions');
    assert.ok(s.about.length<=190,id+' : '+s.about.length+' signes');
    // Ce que l'artisan se demande, pas le nom d'une case.
    assert.deepEqual(s.asks.filter(ask=>!/\?$|^(Je|J’)/.test(topics[ask].ask??'')),[],id+' : une question manque');
    if(typeof s.kind==='function'||s.kind==='final')assert.ok(s.fix||s.fixes?.length,id+' : aucune correction');
    // « Que va-t-il se passer ? » a une réponse pour chaque geste important.
    assert.deepEqual((s.acts??[]).filter(act=>!topics[act].then),[],id);
  }
});

test('Deux réponses ne portent jamais le même nom, ni dans la recherche, ni sur un même écran',()=>{
  const twice=list=>{const names=list.map(name=>name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim());return names.filter((name,i)=>names.indexOf(name)!==i)};
  for(const trade of kinds){
    assert.deepEqual(twice([...Object.values(topics),...Object.values(moments)].map(t=>fill(t.ask??t.title,trade))),[],trade);
    for(const html of all[trade]){const marks=[...readScreen(html).marks];assert.deepEqual(twice(marks.map(id=>fill(topics[id].title,trade))),[],trade+' : '+marks.join(' '))}
  }
});

// Tous les textes de l'aide, tels qu'un métier les lit. Les mots que l'artisan tape peuvent être ceux d'un autre métier : ils ne s'affichent pas.
const files=[...readdirSync('app').filter(f=>/^help\w+\.ts$/.test(f)),'guides.ts','HelpView.tsx','assist.tsx','TrainingView.tsx','training.ts'];
test('Une explication n’est écrite qu’une fois : la seconde effacerait la première sans prévenir',()=>{
  const seen=new Map(),twice=[];
  for(const file of files.filter(f=>f.startsWith('help')))for(const [,id] of readFileSync('app/'+file,'utf8').matchAll(/^ '([a-zA-Z.-]+)':\{title:/gm)){if(seen.has(id))twice.push(id+' : '+seen.get(id)+' et '+file);seen.set(id,file)}
  assert.ok(seen.size>300,'les explications se lisent encore dans les fichiers');assert.deepEqual(twice,[]);
});
const written=files.flatMap(file=>textsIn('app/'+file).map(line=>[file,line]));
test('Les textes prennent les mots du métier, sans trou ni accord de travers',()=>{
  const names=new Set(Object.keys(wordsOf('plombier')));
  for(const [from,line] of written)for(const [,word] of line.matchAll(holes))assert.ok(names.has(word[0].toLowerCase()+word.slice(1)),from+' : {'+word+'}');
  const foreign={plombier:/(?<!\p{L})missions?(?!\p{L})/iu,coiffeur:/(?<!\p{L})(interventions?|missions?)(?!\p{L})/iu,graphiste:/(?<!\p{L})interventions?(?!\p{L})/iu,menage:/(?<!\p{L})missions?(?!\p{L})/iu};
  const wrong={
    coiffeur:/rendez-vous (terminée|passée|ouverte|prévue|commencée|enregistrée|signée|réglée|facturée)|(?<!\p{L})(une |aucune |nouvelle |la |cette |ta |l’|d’)rendez-vous|(?<!\p{L})(de|à) le rendez-vous/iu,
    graphiste:/(?<!\p{L})(missions? (terminés?|passés?|prévus?|commencés?|enregistrés?|signés?|réglés?|facturés?)(?!\p{L})|(un |aucun |nouveau |le |ce |du |ton |l’|d’)missions?(?!\p{L}))/iu,
    plombier:/(?<!\p{L})(interventions? (terminés?|passés?|prévus?|commencés?|enregistrés?|signés?|réglés?|facturés?)(?!\p{L})|(un|aucun|nouveau|le|ce|la|du|de|ta) interventions?)/iu
  };
  for(const [from,line] of written)for(const trade of ['plombier','coiffeur','graphiste','menage']){
    const text=fill(line,trade);
    assert.equal(text.match(foreign[trade])?.[0],undefined,trade+', '+from+' : '+text);
    // « la fiche de un appareil » : un mot du métier peut commencer par une voyelle.
    assert.equal(text.match(/(?<![\p{L}’-])(de|que|le|la|je|ne|se|te|me|jusque|lorsque|puisque) (?!on[zc]|oui)[aeiouyàâéèêîôû]\p{L}*/iu)?.[0],undefined,trade+', '+from+' : '+text);
    if(wrong[trade])assert.equal(text.match(wrong[trade])?.[0],undefined,trade+', '+from+' : '+text);
  }
});
// Deux exemples de ce que l'artisan écrit sur son site : ils parlent à ses clients, donc les vouvoient.
const toClients=new Set(['Votre salle de bains, du plan à la dernière vis.','20 € sur votre prochain entretien.']);
test('Les textes tutoient, restent courts et n’ont aucun signe seul à la ligne',()=>{
  for(const [from,line] of written){
    const text=fill(line,'plombier');
    assert.equal(text.match(/.{0,30}(?: [:;?!»%€]|« ).{0,20}/)?.[0],undefined,from);
    if(!toClients.has(line))assert.doesNotMatch(text,/(?<!\p{L}|rendez-)(vous|votre|vos)(?!\p{L})/iu,from+' : '+text);
    assert.doesNotMatch(text,/simplement|c’est (pourtant )?simple|évident|facile|il suffit|n’importe qui|→|•|ITPRO|cliquer?(?!\p{L})|clique |bouton droit|icône|interface|champ obligatoire/iu,from+' : '+text);
  }
  for(const [id,t] of Object.entries(topics)){
    assert.ok(t.title.length<=60,id+' : titre de '+t.title.length+' signes');
    assert.ok(t.short.length<=280,id+' : première réponse de '+t.short.length+' signes');
    for(const key of ['how','example','then','later','fix','when'])assert.ok((t[key]??'').length<=360,id+'.'+key+' : '+t[key]?.length+' signes');
    for(const key of ['short','how','example','then','later','fix','lack','when'])if(t[key]){
      assert.match(t[key],/[.!?…»)]$/,id+'.'+key+' : la phrase ne finit pas');
      assert.doesNotMatch(t[key],/ {2}|\.\.|'/,id+'.'+key);
    }
    assert.ok((t.point??'').length<=140,id+' : '+t.point?.length);
  }
  for(const line of textsIn('app/guides.ts'))assert.ok(line.length<=170,line);
});

// Le texte lu sur un écran, sans ses balises, avec les noms donnés aux boutons sans texte et les exemples des cases vides.
const flat=text=>text.replace(/[\u00a0\u202f]/g,' ').replaceAll('&#x27;','’').replace(/\s+/g,' ');
const reading=html=>flat([...html.matchAll(/ (?:aria-label|placeholder|title)="([^"]*)"/g)].map(m=>m[1]).join(' | ')+' | '+html.replace(/<[^>]*>/g,' | '));
// Ce que l'aide cite sans que ce soit un bouton d'Arwetowa : ce que l'artisan écrit, le bouton de son téléphone, un mot expliqué.
const cited=new Set(['Mul','Entrée par la cour','Coller','Enregistrer en PDF','Facturé']);
test('Un bouton cité entre guillemets existe, avec le même nom qu’à l’écran',()=>{
  const helped=new Set(files),other=flat(readdirSync('app').filter(f=>/\.tsx?$/.test(f)&&!helped.has(f)).flatMap(f=>textsIn('app/'+f)).concat(textsIn('lib/mail.ts')).join(' | ')),own=flat(textsIn('app/HelpView.tsx').join(' | ')+textsIn('app/assist.tsx').join(' | ')),absent=new Set();
  const lines=files.flatMap(file=>textsIn('app/'+file,['says','example']));
  for(const trade of ['plombier','coiffeur','graphiste']){
    const seen=all[trade].map(reading).join(' | ');
    for(const line of lines)for(const [,quoted] of flat(fill(line,trade)).matchAll(/« ([^»]*?) »/g)){
      const name=quoted.replace(/[…]$/,'');
      if(![seen,other,own].some(list=>list.includes(name))&&!cited.has(name))absent.add(trade+' : « '+quoted+' »');
    }
  }
  assert.deepEqual([...absent],[]);
});
// Un bouton cité qui n'est pas encore là : la phrase dit d'abord quoi ouvrir, elle nomme une page, ou le bouton vient en cours de route.
const elsewhere={detail:['Corriger'],journal:['Corriger'],import:['Clients'],document:['À facturer'],restore:['Restaurer'],agreement:['Effacer']};
test('Le geste proposé et la correction conseillée se font sur l’écran affiché, dans chaque état',()=>{
  const absent=new Set();
  for(const trade of ['plombier','coiffeur','graphiste'])for(const [name,list] of shown)if(name.startsWith(trade+' '))for(const {html,scene} of list){
    // « Ajouter » est dans le cadre de l'application, sur toutes les pages.
    const id=screenOf(scene),seen=reading(html)+(scene.panel?'':' | Ajouter');
    for(const key of ['next','fix'])if(screens[id][key])for(const [,quoted] of flat(fill(told(screens[id][key],scene),trade)).matchAll(/« ([^»]*?) »/g))
      if(!seen.includes(quoted.replace(/…$/,''))&&!elsewhere[id]?.includes(quoted))absent.add(name+', '+key+' : « '+quoted+' »');
  }
  assert.deepEqual([...absent],[]);
});
// Ces mots se comprennent seuls : l'explication n'a pas à les reprendre. Et une vieille estimation, d'avant les devis numérotés, s'enregistre avec la même fenêtre qu'un travail.
const plainWords=new Set('voir faire créer ajouter premier abord nouveau nouvelle tout avoir'.split(' ').flatMap(rootsOf)),former='visit.save : « Enregistrer le devis »';
test('Le nom écrit sur un bouton se retrouve dans son explication',()=>{
  const names=new Set(readdirSync('app').filter(f=>/\.tsx$/.test(f)&&!files.includes(f)).flatMap(f=>textsIn('app/'+f)).map(line=>flat(line).trim())),silent=new Set();
  for(const trade of ['plombier','coiffeur','graphiste']){
    const words=Object.values(wordsOf(trade));
    for(const html of all[trade])for(const [,,id,inner] of html.matchAll(/<(button|a)[^>]* data-help="([^"]*)"[^>]*>([\s\S]*?)<\/\1>/g)){
      // Sans la précision en petit, ni le numéro ou le mot du métier qui finit le nom.
      const label=flat(inner.replace(/<small[\s\S]*?<\/small>/g,' ').replace(/<[^>]*>/g,' ')).trim(),short=label.replace(/ (?:[A-Z]-)?\d+$/,''),last=words.find(w=>short.endsWith(' '+w));
      if(![label,short,last&&short.slice(0,-last.length-1)].some(name=>name&&names.has(name)))continue;
      const t=topics[id],text=fill(['title','ask','short','how','example','then','later','fix','when','point'].map(key=>t[key]??'').join(' | '),trade);
      // Le nom de l'application n'est pas un mot à chercher : il doit être écrit tel quel dans l'explication.
      const said=new Set([...rootsOf(text),...text.toLowerCase().split(/[^\p{L}]+/u)]);
      const lost=rootsOf(short).filter(root=>root.length>2&&!said.has(root)&&!plainWords.has(root));
      if(lost.length&&id+' : « '+label+' »'!==former)silent.add(id+' : « '+label+' », dans « '+fill(t.title,trade)+' »');
    }
  }
  assert.deepEqual([...silent],[]);
});
test('Après une coupure, le dernier règlement et la dernière facture sont en haut, là où l’aide envoie regarder',()=>{
  const numbers=(place,mark,rule)=>(shown.get('plombier '+place)??[]).map(({html})=>[...html.matchAll(new RegExp('data-help="'+mark+'"[\\s\\S]*?'+rule+'-(\\d{6})','g'))].map(m=>Number(m[1]))).filter(list=>list.length>1);
  for(const [place,mark,rule,doubt] of [['fenêtre journal','entry\\.line','R','doubt.journal'],['page billing','bill\\.line','F','doubt.ledger']]){
    const lists=numbers(place,mark,rule);
    assert.ok(lists.length,place);
    for(const list of lists)assert.deepEqual(list,[...list].sort((a,b)=>b-a),place);
    assert.match(topics[doubt].how+topics[doubt].point,/tout en haut.*tout en haut/);
  }
});
test('Un travail payé sans facture mène à la facture, sauf si la facturation est masquée',()=>{
  const firm=company('plombier'),quiet={...firm,modules:firm.modules.filter(id=>id!=='billing')},panel={type:'detail',id:paid.id};
  const next=one=>{render(one,{panel});const {scene,html}=shown.get('plombier fenêtre detail').at(-1);return [flat(fill(told(screens.detail.next,scene),'plombier')),readScreen(html).marks.has('bill.prepare')]};
  const [open,asked]=next(firm),[hidden,none]=next(quiet);
  assert.match(open,/n’a pas encore sa facture.*« Préparer la facture »/);
  assert.doesNotMatch(hidden,/facture/);
  assert.deepEqual([asked,none],[true,false]);
});
test('Sans le module Facturation, les informations légales se corrigent encore depuis les réglages',()=>{
  const firm=company('plombier'),quiet={...firm,modules:firm.modules.filter(id=>id!=='billing')};
  assert.ok(readScreen(render(quiet,{page:'settings'})).marks.has('issuer.open'),'le bouton est dans les réglages');
  assert.ok(code.opens.get('issuer.open')?.has('fenêtre issuer'),'il ouvre les informations légales');
  assert.equal(moduleState(topics['issuer.open'],quiet),'on','son explication ne dit pas que la facturation est masquée');
});

// Le tableau se refait après les essais du navigateur : la commande est au début de « tests/support/tableau.mjs ».
const stale=(text,all,guided)=>[!text.includes(summary())&&'les nombres du tableau',...all.filter(id=>!text.includes('\n| '+screenName(id)+' | ')).map(id=>'l’écran '+id),...guided.filter(id=>!text.includes('\n| `'+id+'` | ')).map(id=>'le guide '+id),
  ...[...text.matchAll(/`((?:app|tests|docs|lib|scripts)\/[^`\s*]+\.\w+)`/g)].map(m=>m[1]).filter(file=>!existsSync(file)).map(file=>'le fichier '+file)].filter(Boolean);
test('« docs/aide.md » décrit l’aide d’aujourd’hui',()=>{
  // L'exercice n'est pas dans le tableau des guides : il a sa propre scène.
  assert.deepEqual(stale(readFileSync('docs/aide.md','utf8'),Object.keys(screens),Object.keys(guides).filter(id=>id!=='training')),[]);
  assert.deepEqual(stale('Voir `app/absent.ts`.',['home'],['quote']),['les nombres du tableau','l’écran home','le guide quote','le fichier app/absent.ts']);
});
