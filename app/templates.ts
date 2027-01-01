import type {Row} from './kinds';
import type {Place,Visit} from './model';

// Les modèles de l'artisan : une ligne de texte devient une case à remplir. Ce fichier ne garde aucune réponse.
// Il ne prend rien de « model.ts » que ses types : « kinds.ts », dont « model.ts » dépend, se sert de lui.
export type Ask={is:'text'|'check'|'photo';label:string};
export type Template=Row<'template'>;
export type Precheck=Row<'precheck'>;
// Dix réponses de deux cents lettres tiennent dans le compte rendu d'un travail.
export const askMost=10,askWide=80,answerWide=200;
const opening=/^(?:noter|saisir|écrire|ajouter|lister|prendre|demander|relever)\s+/i,small=/^(?:l[’']|(?:le|la|les|un|une|des|du|son|sa|ses|mon|ma|mes|leurs?)\s+)/i,context=/^(?:quand|lorsque|dès que|chaque fois|à chaque)\s/i;
// Une ligne par case. Une seule ligne avec des virgules se lit comme une phrase, sans ses petits mots.
export function asksOf(text:string):Ask[]{
 const lines=text.split('\n').map(line=>line.trim()).filter(Boolean),phrase=lines.length===1&&(/[,;]/.test(lines[0])||opening.test(lines[0]));
 const parts=phrase?lines[0].replace(/[.\s]+$/,'').split(/\s*[,;]\s*|\s+(?:et|puis)\s+/i).filter(part=>!context.test(part)).map(part=>part.trim().replace(opening,'').replace(small,'')).filter(Boolean):lines;
 return parts.map(part=>{
  const [,way='',rest=part]=/^(photo|cocher)\s*:\s*(.+)$/i.exec(part)??[];
  return {is:/^photo/i.test(way||part)?'photo':way||/^(?:vérifier|contrôler|confirmer)\s/i.test(part)?'check':'text',label:rest[0].toLocaleUpperCase('fr-FR')+rest.slice(1)};
 });
}
// Ce qui empêche d'enregistrer un modèle, ou un texte vide.
export function asksProblem(text:string){
 const asks=asksOf(text);
 return asks.length>askMost?'Garde dix cases au plus\u00a0: tu en as '+asks.length+'.':asks.some(a=>a.label.length>askWide)?'Une ligne est trop longue\u00a0: quatre-vingts lettres au plus.':'';
}
// Le texte d'une fiche remplie. Une case vide ne dit rien, et une photo ne va pas dans un texte.
export const answersText=({label,asks}:Pick<Template,'label'|'asks'>,answers:(string|boolean|undefined)[])=>[label,...asksOf(asks).flatMap((ask,i)=>{
 const given=answers[i],value=given===true?'oui':given?given.trim():'';
 return ask.is==='photo'||!value?[]:[ask.label+'\u00a0: '+value];
})].join('\n');

// Un mot se reconnaît sans accent ni majuscule, au singulier comme au pluriel.
export const plainWords=(text:string)=>text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[^a-z0-9]+/).filter(Boolean).map(word=>word.length>3?word.replace(/[sx]$/,''):word).join(' ');
type Seen=Pick<Visit,'label'|'place'>;
// Sans mot ni lieu, une vérification vaut pour tous les travaux.
export const applies=({topic,place}:Pick<Precheck,'topic'|'place'>,v:Seen)=>(!place||place===v.place)&&(!topic||(' '+plainWords(v.label)+' ').includes(' '+plainWords(topic)+' '));
// Ce qu'une vérification aurait montré sur les travaux déjà faits.
export function pastOf(check:Pick<Precheck,'topic'|'place'>,visits:Visit[]){
 const done=visits.filter(v=>v.state==='fini');
 return {total:done.length,hits:done.filter(v=>applies(check,v))};
}

// Ce qui revient : trois travaux terminés au moins, avec le même intitulé, la même durée et le même lieu. Cinq propositions au plus.
// Rien n'est lu que l'intitulé et les mots écrits avant « : » dans les comptes rendus. Un intitulé avec une adresse, un téléphone ou un e-mail s'écarte.
export type Habit={label:string;minutes:number;place:Place;asks:string;count:number};
const keyOf=({label,minutes,place}:Pick<Visit,'label'|'minutes'|'place'>)=>[label.trim().toLowerCase(),minutes,place].join('|');
function headings(reports:string[]){
 const seen=new Map<string,{label:string;count:number}>();
 for(const report of reports)for(const [key,label] of new Map(report.split('\n').flatMap(line=>{const label=/^\s*([\p{L}][\p{L} ’'-]{1,29}?)\s*:/u.exec(line)?.[1];return label?[[plainWords(label),label] as const]:[]})))seen.set(key,{label:seen.get(key)?.label??label,count:(seen.get(key)?.count??0)+1});
 return [...seen.values()].filter(h=>h.count>=3&&h.count*2>=reports.length).slice(0,askMost).map(h=>h.label);
}
export function habits(visits:Visit[],templates:Pick<Template,'label'|'minutes'|'place'>[]):Habit[]{
 const known=new Set(templates.map(keyOf)),groups=new Map<string,Map<string,Visit>>();
 for(const v of visits){
  if(v.state!=='fini'||/[@\n]|\d{5}|(?:\d\D*){8}/.test(v.label)||known.has(keyOf(v)))continue;
  groups.set(keyOf(v),(groups.get(keyOf(v))??new Map<string,Visit>()).set(v.id,v));
 }
 return [...groups.values()].filter(group=>group.size>=3).sort((a,b)=>b.size-a.size).slice(0,5).map(group=>{
  const list=[...group.values()],{label,minutes,place}=list[0];
  return {label:label.trim().slice(0,60),minutes,place,asks:headings(list.map(v=>v.work)).join('\n')||'Observations',count:list.length};
 });
}
