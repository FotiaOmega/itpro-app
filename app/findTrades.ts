import {normalized} from './model';
import {tradeIds,trades,type Trade} from './trades';

// Un mot composé se trouve entier ou en morceaux : « Wi-Fi » avec wifi, wi-fi ou wi fi.
const words=(...texts:string[])=>texts.join(' ').split(/[^\p{L}\p{N}-]+/u).flatMap(word=>[word,...word.split('-')]).map(normalized);
// Trois niveaux, du plus sûr au plus large : le nom du métier, ses autres mots, puis sa famille, ses prestations et son matériel.
const index=tradeIds.map(id=>{
 const {name,family,search,services,devices}=trades[id];
 return {id,levels:[words(name),words(name,search),words(name,search,family,...devices,...services.map(s=>s.label))]};
});
// Mots trop courants pour choisir : ils ne comptent que s'il n'y a rien d'autre.
const common=/^(de|du|des|d|le|la|les|l|un|une|et|a|au|aux|en|pour|domicile|artisan|installateur|poseur|monteur|reparateur|depanneur)$/;
const knows=(list:string[],word:string)=>{
 const single=word.length>3?word.replace(/[sx]$/,''):word;
 return list.some(known=>known.startsWith(single));
};
// Métiers dont un mot commence comme chaque mot tapé. Ceux trouvés par leur nom passent devant.
export function findTrades(query:string):Trade[]{
 const all=query.split(/[^\p{L}\p{N}]+/u).map(normalized).filter(Boolean),useful=all.filter(word=>!common.test(word)),typed=useful.length?useful:all;
 // Une ou deux lettres : les prestations feraient ressortir presque tous les métiers.
 const depth=typed.join('').length<3?2:3;
 const found=(matches:(list:string[])=>boolean)=>index.map(({id,levels})=>({id,level:levels.slice(0,depth).findIndex(matches)}))
  .filter(t=>t.level>=0).sort((a,b)=>a.level-b.level).map(t=>t.id);
 const exact=found(list=>typed.every(word=>knows(list,word)));
 // « plombier chauffagiste » : aucun métier n'a les deux mots, les deux métiers sont proposés.
 return exact.length?exact:found(list=>typed.some(word=>knows(list,word)));
}
