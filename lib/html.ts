import type {ReactElement,ReactNode} from 'react';

// Une page publique est du texte : aucun script à charger, donc rien à attendre sur un vieux téléphone. Les composants sont ceux de l'aperçu,
// sans état ni effet. Tout ce qui vient d'une entreprise passe par « safe » : un texte piégé reste du texte.
const marks:Record<string,string>={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#x27;'};
const safe=(text:string)=>text.replace(/[&<>"']/g,mark=>marks[mark]);
const alone=new Set(['br','hr','img','input','link','meta','source']);
const names:Record<string,string>={className:'class',htmlFor:'for',dateTime:'dateTime',charSet:'charSet',colSpan:'colSpan'};
export function toHtml(node:ReactNode):string{
  if(node===null||node===undefined||typeof node==='boolean')return '';
  if(typeof node==='string'||typeof node==='number'||typeof node==='bigint')return safe(String(node));
  if(Array.isArray(node))return node.map(toHtml).join('');
  const {type,props}=node as ReactElement<Record<string,unknown>>;
  if(typeof type==='function')return toHtml((type as unknown as (props:object)=>ReactNode)(props));
  // Un fragment n'a que des enfants.
  if(typeof type!=='string')return toHtml(props.children as ReactNode);
  let tag='<'+type;
  for(const [name,value] of Object.entries(props)){
    if(name==='children'||name==='dangerouslySetInnerHTML'||value===null||value===undefined||value===false&&!name.startsWith('aria-'))continue;
    tag+=' '+(names[name]??name)+'="'+(value===true&&!name.startsWith('aria-')?'':safe(String(value)))+'"';
  }
  if(alone.has(type))return tag+'/>';
  const raw=(props.dangerouslySetInnerHTML as {__html:string}|undefined)?.__html;
  return tag+'>'+(raw??toHtml(props.children as ReactNode))+'</'+type+'>';
}
