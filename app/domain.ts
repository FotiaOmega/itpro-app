import {digest} from './seal';

// Le nom de domaine d'une entreprise, comme www.martin-plomberie.fr, relié au site qu'elle publie ici.
// Une seule ligne se pose chez son hébergeur : ce nom mène à une cible que nous lui donnons, différente pour chaque entreprise.
// Cette ligne prouve aussi que le nom est à elle : personne d'autre ne peut la faire pointer vers sa cible.
export type DomainState='attente'|'actif'|'erreur';
export type DomainSeen={name:string;target:string;state:DomainState|''};
export const codeOf=async(company:string)=>(await digest('domaine/v1/'+company)).slice(0,12);
// « ours » : la cible commune. Un nom de chez nous ne se relie pas. Un nom accentué prend sa forme technique, celle que l'annuaire connaît.
export function domainOf(typed:string,ours:string):{name:string;problem:string}{
 let name='';
 try{name=new URL((/^https?:\/\//i.test(typed.trim())?'':'http://')+typed.trim()).hostname.replace(/\.$/,'')}catch{/* Ce n'est pas une adresse. */}
 const zone=ours.split('.').slice(-2).join('.'),no=(problem:string)=>({name:'',problem});
 if(name.length>100||!/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(name))return no('Écris un nom de domaine, comme www.martin-plomberie.fr.');
 if(name===zone||name.endsWith('.'+zone))return no('Ce nom est le nôtre. Écris celui de ton entreprise.');
 return name.split('.').length<3?no('Ajoute «\u00a0www.\u00a0» devant\u00a0: www.'+name+'. Le nom seul ne peut pas se relier.'):{name,problem:''};
}
