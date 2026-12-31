import {isKind,kindOf,type Access,type KindId} from './kinds';
import type {Entry} from './model';

// Qui peut faire quoi dans une entreprise. Le serveur lit le rôle dans la base, jamais dans la demande.
// Aujourd'hui, chaque artisan est seul, donc « gérant ». Les deux autres rôles sont prêts, mais rien ne les donne encore (D-080).
export type Kind=Entry['kind'];
export type Right=
 'money'     // factures, règlements, acomptes et leur lecture
 |'profile'  // identité, logo, métier, tarifs
 |'backup'   // emporter toutes les fiches
 |'agree'    // accepter les conditions et le contrat
 |'plan'     // l'abonnement et ses extensions
 |'close';   // fermer ou rouvrir le compte
type Own=Exclude<Kind,KindId>;
type Power={reads:readonly Own[];writes:readonly Own[];erases:readonly Own[];rights:readonly Right[]};
const every=['person','quote','visit','expense','device','task'] as const;
const powers:Record<string,Power>={
 gerant:{reads:every,writes:every,erases:every,rights:['money','profile','backup','agree','plan','close']},
 bureau:{reads:every,writes:every,erases:['quote','expense','task'],rights:['money']},
 terrain:{reads:['person','visit','device','task'],writes:['visit','device','task'],erases:[],rights:[]}
};
// Un rôle inconnu n'ouvre rien : un oubli ferme la porte au lieu de l'ouvrir.
const none:Power={reads:[],writes:[],erases:[],rights:[]};
const powerOf=(role:string)=>Object.hasOwn(powers,role)?powers[role]:none;

export const may=(role:string,right:Right)=>powerOf(role).rights.includes(right);
// Les fiches des modules disent elles-mêmes qui les lit (« access », dans « kinds.ts »).
const access:Record<Access,{reads:string[];writes:string[];erases:string[]}>={
 all:{reads:['gerant','bureau','terrain'],writes:['gerant','bureau','terrain'],erases:['gerant','bureau']},
 shown:{reads:['gerant','bureau','terrain'],writes:['gerant','bureau'],erases:['gerant','bureau']},
 office:{reads:['gerant','bureau'],writes:['gerant','bureau'],erases:['gerant','bureau']},
 owner:{reads:['gerant'],writes:['gerant'],erases:['gerant']}
};
export const mayRead=(role:string,kind:string)=>isKind(kind)?access[kindOf(kind).access].reads.includes(role):powerOf(role).reads.includes(kind as Own);
export const mayWrite=(role:string,kind:Kind,remove=false)=>isKind(kind)?access[kindOf(kind).access][remove?'erases':'writes'].includes(role):(remove?powerOf(role).erases:powerOf(role).writes).includes(kind);
