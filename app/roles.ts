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
type Power={reads:readonly Kind[];writes:readonly Kind[];erases:readonly Kind[];rights:readonly Right[]};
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
export const mayRead=(role:string,kind:string)=>powerOf(role).reads.includes(kind as Kind);
export const mayWrite=(role:string,kind:Kind,remove=false)=>(remove?powerOf(role).erases:powerOf(role).writes).includes(kind);
