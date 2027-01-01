import {isKind,kindOf,type Access,type KindId} from './kinds';
import type {Entry} from './model';
import type {ModuleId} from './trades';

// Qui peut faire quoi dans une entreprise. Le serveur lit le rôle dans la base, jamais dans la demande.
export type Kind=Entry['kind'];
export type Right=
 'books'      // lire les prix, les factures et les règlements
 |'money'     // facturer, encaisser, rembourser
 |'profile'   // identité, logo, métier, tarifs
 |'backup'    // emporter toutes les fiches
 |'agree'     // accepter les conditions et le contrat
 |'plan'      // l'abonnement et ses extensions
 |'close'     // fermer ou rouvrir le compte
 |'team'      // inviter, retirer, changer un rôle
 |'everything'; // tous les travaux, pas seulement les siens
type Own=Exclude<Kind,KindId>;
type Power={reads:readonly Own[];writes:readonly Own[];erases:readonly Own[];rights:readonly Right[]};
const every=['person','quote','visit','expense','device','task'] as const;
export const roleNames={gerant:'Administrateur',responsable:'Responsable',bureau:'Secrétaire',terrain:'Technicien',comptable:'Comptable'} as const;
export type Role=keyof typeof roleNames;
export const roleIds=Object.keys(roleNames) as [Role,...Role[]];
export const roleTexts:Record<Role,string>={
 gerant:'Tout, y compris l’équipe, l’abonnement et la fermeture du compte.',
 responsable:'Tout le travail, l’argent, les tarifs et l’équipe. Ni l’abonnement, ni la fermeture du compte.',
 bureau:'Le planning, les clients, les devis, les factures et les règlements.',
 terrain:'Les travaux confiés et leurs clients, sans les prix.',
 comptable:'Les clients, les devis, les factures et les dépenses, à lire seulement.'
};
const powers:Record<Role,Power>={
 gerant:{reads:every,writes:every,erases:every,rights:['books','money','profile','backup','agree','plan','close','team','everything']},
 responsable:{reads:every,writes:every,erases:every,rights:['books','money','profile','team','everything']},
 bureau:{reads:every,writes:every,erases:['quote','expense','task'],rights:['books','money','everything']},
 terrain:{reads:['person','visit','device','task'],writes:['visit','device','task'],erases:[],rights:[]},
 comptable:{reads:['person','quote','visit','expense'],writes:[],erases:[],rights:['books','everything']}
};
// Un rôle inconnu n'ouvre rien : un oubli ferme la porte au lieu de l'ouvrir.
const none:Power={reads:[],writes:[],erases:[],rights:[]};
// Les permissions qui s'ajoutent ou s'enlèvent, personne par personne. Le compte lui-même n'en fait pas partie : il reste à l'administrateur.
export const options={books:'Voir les prix et l’argent',money:'Facturer et encaisser',everything:'Voir tous les travaux, pas seulement les siens',profile:'Changer l’entreprise et les tarifs',erase:'Supprimer des fiches'} as const;
export type Option=keyof typeof options;
const optionIds=Object.keys(options) as Option[];
export const isOption=(id:string):id is Option=>optionIds.some(o=>o===id);
const known=new Map<string,Power&{base:Role|''}>();
// Un rôle peut porter ses changements : « terrain+books », « bureau-money ». Tout autre mot s'ignore.
function powerOf(role:string):Power&{base:Role|''}{
 const found=known.get(role);
 if(found)return found;
 const [name,...marks]=role.split(/(?=[+-])/),base=roleIds.find(id=>id===name);
 if(!base)return {...none,base:''};
 const start=powers[base],rights=new Set<Right>(start.rights);let {erases}=start;
 // L'administrateur garde tout : personne ne pourrait lui rendre ce qu'il s'enlèverait.
 if(base!=='gerant')for(const mark of marks){
  const id=optionIds.find(o=>o===mark.slice(1)),on=mark[0]==='+';
  if(id==='erase')erases=on&&start.writes.length?start.reads:[];
  else if(id){if(on)rights.add(id);else rights.delete(id)}
  // Encaisser demande de voir : l'un ne va pas sans l'autre.
  if(id==='money'&&on)rights.add('books');
  if(id==='books'&&!on)rights.delete('money');
 }else if(marks.includes('-erase'))erases=[];
 // Un devis ou une dépense n'est fait que de prix : sans « voir l'argent », la fiche entière reste fermée.
 const shown=<T extends string>(list:readonly T[])=>rights.has('books')?list:list.filter(k=>k!=='quote'&&k!=='expense');
 const made={reads:shown(start.reads),writes:shown(start.writes),erases:shown(erases),rights:[...rights],base};
 if(known.size<200)known.set(role,made);
 return made;
}
export const baseOf=(role:string)=>powerOf(role).base;
export const may=(role:string,right:Right)=>powerOf(role).rights.includes(right);
// Ce que chaque permission vaut pour ce rôle, pour l'écran qui les montre.
export const optionsOf=(role:string)=>optionIds.map(id=>({id,name:options[id],on:id==='erase'?mayWrite(role,'person',true):may(role,id)}));
// Les changements à écrire à côté du rôle : seulement ce qui diffère de lui.
export const rightsText=(role:Role,chosen:Partial<Record<Option,boolean>>)=>role==='gerant'?'':optionsOf(role).filter(o=>chosen[o.id]!==undefined&&chosen[o.id]!==o.on).map(o=>(o.on?'-':'+')+o.id).join('');

// Les fiches des modules disent elles-mêmes qui les lit (« access », dans « kinds.ts »).
const all=['gerant','responsable','bureau','terrain','comptable'],office=['gerant','responsable','bureau'],crew=[...office,'terrain'];
const access:Record<Access,{reads:string[];writes:string[];erases:string[]}>={
 all:{reads:all,writes:crew,erases:office},
 // Chacun ne lit et n'écrit que les siennes. Le bureau les voit toutes (« scope.ts »).
 mine:{reads:all,writes:crew,erases:office},
 shown:{reads:all,writes:office,erases:office},
 office:{reads:[...office,'comptable'],writes:office,erases:office},
 owner:{reads:['gerant'],writes:['gerant'],erases:['gerant']}
};
// Une affaire, une commande, un contrat ou une charge porte des prix qui ne se cachent pas case par case.
const priced=(id:KindId)=>['office','owner'].includes(kindOf(id).access)&&Object.values(kindOf(id).fields).some(f=>!f.secret&&(f.is==='money'||f.is==='lines'));
const opens=(role:string,id:KindId,way:'reads'|'writes'|'erases')=>access[kindOf(id).access][way].includes(baseOf(role))&&(!priced(id)||may(role,'books'))&&!(kindOf(id).apart&&baseOf(role)==='comptable');
export const mayRead=(role:string,kind:string)=>isKind(kind)?opens(role,kind,'reads'):powerOf(role).reads.includes(kind as Own);
export const mayWrite=(role:string,kind:Kind,remove=false)=>isKind(kind)?opens(role,kind,remove?'erases':'writes'):powerOf(role)[remove?'erases':'writes'].includes(kind);

// Personne ne donne plus que ce qu'il a : un responsable à qui l'on a enlevé l'argent ne se le rend pas, ni à lui, ni à un collègue.
export const mayGive=(role:string,given:string)=>powerOf(given).rights.every(right=>may(role,right))&&powerOf(given).erases.every(kind=>mayWrite(role,kind,true));

// Les modules qu'un rôle peut ouvrir. Un module absent de cette liste se montre à toute l'équipe.
const doors:Partial<Record<ModuleId,(role:string)=>boolean>>={estimates:r=>mayRead(r,'quote'),rates:r=>may(r,'books'),tasks:r=>mayRead(r,'task'),devices:r=>mayRead(r,'device'),finance:r=>may(r,'books'),billing:r=>may(r,'books'),
 pipeline:r=>mayRead(r,'deal'),loading:r=>mayWrite(r,'load'),templates:r=>mayRead(r,'template'),profit:r=>may(r,'books'),contracts:r=>mayRead(r,'contract'),support:r=>mayRead(r,'ticket'),portal:r=>mayRead(r,'ask')};
export const mayOpen=(role:string,id:ModuleId)=>doors[id]?.(role)??baseOf(role)!=='';
