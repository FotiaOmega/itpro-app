import type {Scene,ScreenHelp,Topic} from './help';
import {kindIds,kindOf,type KindId,type kinds} from './kinds';
import {cap} from './model';

// L'aide des fiches simples des modules. Chaque case a sa phrase ici, le reste se compose avec les mots de la fiche (« kinds.ts »).
// « page » : le bouton qui en ajoute une est sur la page du module. « says » : les mots avec lesquels l'artisan la cherche.
type Help<K extends KindId>={about:string;page?:true;says?:string[];fields:Partial<Record<keyof typeof kinds[K]['fields'],string>>};
export const kindHelp:{[K in KindId]:Help<K>}={
 deal:{about:'Une demande qui n’est pas encore signée. Tu notes ce que le client veut, combien cela peut rapporter et quand le relancer.',page:true,says:['prospect','opportunité','demande de travaux','nouveau contact'],fields:{
  label:'Dis en quelques mots ce que le client veut. Ce texte sera repris dans son devis.',
  amount:'Une estimation, pour savoir ce que tes demandes en cours peuvent rapporter. Laisse vide si tu ne sais pas encore.',
  next:'Le jour où tu veux rappeler ce client. L’accueil te le montre ce jour-là.',
  date:'Le jour où le client t’a contacté.',
  notes:'Ce qu’il faut savoir avant de le rappeler : son budget, ses contraintes, ce que tu as vu sur place.'}},
 exchange:{about:'Un appel, un message ou une visite, gardé sur la fiche du client. Tu retrouves ce qui s’est dit, même un an plus tard.',says:['noter un appel','conversation'],fields:{
  way:'Par quel moyen cet échange a eu lieu.',date:'Le jour de cet échange.',time:'L’heure, si elle compte. Tu peux laisser vide.',
  notes:'L’essentiel, avec ses mots. Écris seulement ce qui sert au travail : le client peut demander à lire ce que tu notes sur lui.'}}
};
const shownIn=(id:KindId)=>Object.entries(kindOf(id).fields).filter(([name,f])=>!f.silent&&name!=='clientId');
const fresh=(id:KindId)=>{const {one,e}=kindOf(id);return (e?'Nouvelle ':/^[aeéiouyh]/i.test(one)?'Nouvel ':'Nouveau ')+one};
const a=(id:KindId)=>{const {one,e}=kindOf(id);return (e?'une ':'un ')+one};
export const kindTopics:Record<string,Topic>=Object.fromEntries(kindIds.flatMap(id=>{
 const {module,of}=kindOf(id),{about,page,says,fields}=kindHelp[id] as Help<KindId>&{fields:Record<string,string>},own=module?{module}:{};
 return [
  [id+'.new',{title:fresh(id),ask:'Comment ajouter '+a(id)+' ?',short:about,...(says&&{says}),...own,...(page&&module?{at:{page:module}}:{target:''})}],
  ...shownIn(id).map(([name,{label,must}])=>[id+'.'+name,{title:label.replace(/ \(€\)$/,'')+' '+of,ask:'Que mettre dans « '+label+' », pour '+a(id)+' ?',short:fields[name]??'',...(must&&{lack:'Il manque « '+label+' ».'}),...own,target:id+'.'+name}])
 ] as [string,Topic][];
}));
export type KindScreen=`form.${KindId}`|`card.${KindId}`;
const edited=({panel}:Scene)=>panel?.type==='record'&&panel.row.rev>0;
export const kindScreens=Object.fromEntries(kindIds.flatMap(id=>{
 const {one,the}=kindOf(id),{about}=kindHelp[id],asks=shownIn(id).slice(0,3).map(([name])=>id+'.'+name);
 return [
  ['form.'+id,{title:scene=>edited(scene)?'Modifier '+the:fresh(id),about,asks:asks.length>1?asks:[...asks,'record.save'],acts:['record.save'],kind:'form',next:'Remplis ce que tu sais, puis touche « Enregistrer ». Tu pourras compléter plus tard.'}],
  ['card.'+id,{title:cap(one),about,asks:['record.edit','entry.remove'],kind:'record',next:({panel,work})=>panel?.type==='card'&&!(work?.rows.more[panel.kind] as {id:string}[]|undefined)?.some(r=>r.id===panel.id)?'Ferme cette fenêtre, puis actualise tes données.':kindOf(id).fixed?'Lis la fiche, puis ferme-la.':'Lis la fiche, ou touche « Modifier » pour la corriger.'}]
 ] as [KindScreen,ScreenHelp][];
})) as Record<KindScreen,ScreenHelp>;
