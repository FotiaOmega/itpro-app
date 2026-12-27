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

// Les marques écrites dans le code. Un écran que la liste ne rend pas compte aussi.
export function writtenMarks(folder='app'){
  const code=readdirSync(folder).filter(f=>f.endsWith('.tsx')).map(f=>readFileSync(folder+'/'+f,'utf8')).join('\n');
  return new Set([...code.matchAll(/(?:data-help|help|topic)="([a-z]+\.[a-zA-Z]+)"/g)].map(m=>m[1]));
}
// Tout ce qui se nomme dans l'aide doit exister : sujets, guides, cibles et écrans.
export function brokenLinks({topics,guides,screens},placed){
  const lost=[],topic=(from,id)=>{if(id&&!Object.hasOwn(topics,id))lost.push(from+' : le sujet « '+id+' » n’existe pas')};
  const guide=(from,id)=>{if(id&&!Object.hasOwn(guides,id))lost.push(from+' : le guide « '+id+' » n’existe pas')};
  const target=(from,id)=>{if(id&&!placed.has(id))lost.push(from+' : la cible « '+id+' » n’est sur aucun écran')};
  for(const [id,t] of Object.entries(topics)){
    target(id,t.target??id);guide(id,t.guide);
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
