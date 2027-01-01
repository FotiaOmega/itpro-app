import ts from 'typescript';
import {readFileSync,readdirSync} from 'node:fs';

// Ce que l'aide couvre. Ces contrôles lisent les écrans rendus et le code, jamais une liste tenue à la main.
const alone=new Set(['area','base','br','col','embed','hr','img','input','link','meta','source','track','wbr']);
const commands=new Set(['button','a','input','select','textarea','summary']);
const text=html=>html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
// Chaque commande et chaque case d'un écran rendu, avec la marque « data-help » la plus proche, ou un texte vide.
export function readScreen(html){
  const found=[],marks=new Set(),open=[];
  for(const {0:whole,1:end,2:tag,3:rest,index} of html.matchAll(/<(\/?)([a-z][a-z0-9-]*)([^>]*)>/gi)){
    if(end){while(open.length&&open.pop().tag!==tag);continue}
    const own=/ data-help="([^"]*)"/.exec(rest)?.[1],help=own??open.at(-1)?.help??'';
    if(own)marks.add(own);
    if(commands.has(tag)){
      const after=html.slice(index+whole.length),label=/ aria-label="([^"]*)"/.exec(rest)?.[1]??/ (?:name|placeholder|value|type)="([^"]+)"/.exec(rest)?.[1];
      found.push({tag,help,name:tag+' « '+(alone.has(tag)||tag==='select'||tag==='textarea'?label??text(html.slice(Math.max(0,index-120),index)).slice(-40):text(after.slice(0,after.indexOf('</'+tag+'>')))||label)+' »'});
    }
    if(!alone.has(tag)&&!rest.endsWith('/'))open.push({tag,help});
  }
  return {commands:found,marks};
}
export const unexplained=(screens,topics)=>[...new Set(screens.flatMap(html=>readScreen(html).commands).filter(c=>!Object.hasOwn(topics,c.help)).map(c=>c.name+(c.help?' : « '+c.help+' » n’a pas d’explication':' : aucune aide')))];

const source=(file,code)=>ts.createSourceFile(file,code,ts.ScriptTarget.Latest,true,file.endsWith('x')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
const named=/['"]([a-z]+\.[a-zA-Z]+)['"]/g;
// Les commandes écrites dans un fichier, même celles qu'aucun test n'affiche. « marks » : ce que leurs marques peuvent valoir.
// « opens » : ce que chaque marque ouvre quand on la touche, une fenêtre ou une page.
export function readCode(file,code){
  const src=source(file,code),found=[],marks=new Set(),opens=new Map();
  const props=node=>(ts.isJsxElement(node)?node.openingElement:node).attributes.properties.filter(ts.isJsxAttribute);
  (function walk(node,help){
    if(ts.isJsxElement(node)||ts.isJsxSelfClosingElement(node)){
      const list=props(node),mark=list.find(a=>/^(data-help|help|topic)$/.test(a.name.getText(src))),tag=(ts.isJsxElement(node)?node.openingElement:node).tagName.getText(src);
      const ids=[...(mark?.initializer?.getText(src)??'').matchAll(named)].map(m=>m[1]);
      ids.forEach(id=>marks.add(id));
      if(mark)help=ids.length?ids:['?'];
      if(commands.has(tag))found.push({tag,help:help??[],where:file+':'+(src.getLineAndCharacterOfPosition(node.getStart()).line+1)});
      const act=list.find(a=>a.name.getText(src)==='onClick')?.initializer?.getText(src)??'';
      const to=[...act.matchAll(/type:(?:[^,}]*?\?)?'(\w+)'(?::'(\w+)')?|\bgo\('(\w+)'/g)].flatMap(([,a,b,page])=>[a&&'fenêtre '+a,b&&'fenêtre '+b,page&&'page '+page]).filter(Boolean);
      if(to.length)for(const id of help??[])opens.set(id,new Set([...opens.get(id)??[],...to]));
    }
    ts.forEachChild(node,child=>walk(child,help));
  })(src,null);
  return {commands:found,marks,opens};
}
// Les pages qui remplacent l'application : texte juridique, erreur, session en veille. Elles disent leur geste elles-mêmes et n'ont pas de bouton « Aide ».
// Ceux du client de l'artisan n'ont pas son aide : ils s'expliquent seuls, et le vouvoient.
export const apart=['AddonDoor.tsx','ArrivalDoor.tsx','AskDoor.tsx','CardPage.tsx','ClientDoor.tsx','ClientSpace.tsx','LegalPage.tsx','MissionDoor.tsx','PayDoor.tsx','RelayDoor.tsx','ReviewDoor.tsx','ReviewForm.tsx','SessionGuard.tsx','ShareDoor.tsx','SitePage.tsx','Spoken.tsx','TagDoor.tsx','VisioDoor.tsx','error.tsx','global-error.tsx','not-found.tsx'];
const screens=()=>readdirSync('app').filter(f=>f.endsWith('.tsx')&&f!=='HelpView.tsx');
export function writtenCode(){
  const all=screens().map(file=>readCode(file,readFileSync('app/'+file,'utf8'))),opens=new Map();
  for(const one of all)for(const [id,to] of one.opens)opens.set(id,new Set([...opens.get(id)??[],...to]));
  return {commands:all.flatMap(one=>one.commands),marks:new Set(all.flatMap(one=>[...one.marks])),opens};
}
export const unmarked=list=>list.filter(({help,where})=>!help.length&&!apart.includes(where.split(':')[0])).map(({tag,where})=>where+' '+tag);

// Tous les textes écrits dans un fichier, sans les mots de recherche : ce sont ceux de l'artisan, pas les nôtres.
export function textsIn(file,skip=['says']){
  const src=source(file,readFileSync(file,'utf8')),found=[];
  (function walk(node){
    if(ts.isPropertyAssignment(node)&&skip.includes(node.name.getText(src))||ts.isImportDeclaration(node))return;
    if(ts.isJsxText(node)&&node.text.trim())found.push(node.text.replaceAll('&nbsp;','\u00a0').replace(/\s*\n\s*/g,' '));
    else if((ts.isStringLiteral(node)||ts.isTemplateLiteralToken(node))&&node.text)found.push(node.text);
    ts.forEachChild(node,walk);
  })(src);
  return found;
}

// Tout ce qui se nomme dans l'aide doit exister : sujets, guides, cibles et écrans.
export function brokenLinks({topics,guides,screens},placed){
  const lost=[],topic=(from,id)=>{if(id&&!Object.hasOwn(topics,id))lost.push(from+' : le sujet « '+id+' » n’existe pas')};
  const guide=(from,id)=>{if(id&&!Object.hasOwn(guides,id))lost.push(from+' : le guide « '+id+' » n’existe pas')};
  const target=(from,id)=>{if(id&&!placed.has(id))lost.push(from+' : la cible « '+id+' » n’est sur aucun écran')};
  for(const [id,t] of Object.entries(topics)){
    target(id,t.target??id);guide(id,t.guide);
    for(const step of t.trail??[]){target(id,step);topic(id,step)}
    for(const other of [...t.see??[],...(t.choices??[]).map(c=>c.topic)])topic(id,other);
  }
  for(const [id,s] of Object.entries(screens)){
    guide('écran '+id,s.guide);
    for(const other of [...s.asks,...s.acts??[],...s.fixes??[]])topic('écran '+id,other);
  }
  for(const [id,g] of Object.entries(guides)){
    g.steps.forEach((step,i)=>{for(const one of [step.target].flat())target('guide '+id+', étape '+(i+1),one);topic('guide '+id,step.topic)});
    for(const next of g.end.next??[]){guide('fin du guide '+id,next.guide);topic('fin du guide '+id,next.topic)}
  }
  return lost;
}
