import {workingDays} from './dates';
import type {Row} from './kinds';
import {shift,type Store} from './model';

// L'outillage : ce que l'artisan possède, et le dossier à donner après un vol.
export type Tool=Row<'tool'>;
export type Theft=Row<'theft'>;
export const held=(rows:Store)=>rows.more.tool.filter(t=>t.state!=='vole'&&t.state!=='vendu');
// Un harnais, une échelle ou un appareil électrique se font vérifier : l'outil s'annonce trente jours avant la date notée.
export const toCheck=(rows:Store,day:string)=>held(rows).filter(t=>t.revision&&t.revision<=shift(day,30)).sort((a,b)=>a.revision.localeCompare(b.revision));
export const worthOf=(list:Tool[])=>list.reduce((n,t)=>n+t.price,0);
export const stolen=(rows:Store,theft:Pick<Theft,'tools'>)=>theft.tools.flatMap(id=>rows.more.tool.find(t=>t.id===id)??[]);
export const stolenWorth=(rows:Store,theft:Pick<Theft,'tools'>)=>worthOf(stolen(rows,theft));
// Ce qui peut entrer dans cette déclaration : rien de vendu, ni de déjà déclaré dans une autre.
export function pickable(rows:Store,theft:Pick<Theft,'id'|'tools'>){
 const other=new Set(rows.more.theft.filter(t=>t.id!==theft.id).flatMap(t=>t.tools));
 return rows.more.tool.filter(t=>theft.tools.includes(t.id)||t.state!=='vendu'&&!other.has(t.id));
}
// La déclaration et l'état des outils s'enregistrent ensemble. Un outil retiré de la liste redevient présent.
export function theftRows(rows:Store,theft:Theft):[Theft,...Tool[]]{
 const before=rows.more.theft.find(t=>t.id===theft.id)?.tools??[];
 return [theft,...rows.more.tool.flatMap((t):Tool[]=>theft.tools.includes(t.id)?t.state==='vole'?[]:[{...t,state:'vole'}]:before.includes(t.id)&&t.state==='vole'?[{...t,state:'ok'}]:[])];
}
// Le contrat peut laisser plus de temps, jamais moins de deux jours ouvrés pour un vol (code des assurances, article L113-2 ;
// service-public.gouv.fr, fiche F769, relue le 31 décembre 2026).
export const deadline=(found:string)=>workingDays(found,2);
// Ce que les assureurs demandent d'habitude. Chaque contrat a sa liste : le dossier le dit.
export const pieces=({forced}:Pick<Theft,'forced'>)=>[
 'Le récépissé du dépôt de plainte',
 'Les factures d’achat des outils, au nom de l’entreprise',
 ...(forced?['Photos de l’effraction, avant toute réparation','Facture ou devis de réparation de ce qui a été forcé']:['Le récit précis des faits, puisqu’il n’y a pas de trace d’effraction']),
 'Photos des outils et de leurs numéros de série',
 'La carte grise du véhicule, si le vol a eu lieu dedans'
];
// Ce qui affaiblit le dossier. Rien n'empêche de le faire quand même.
export const claimProblems=(rows:Store,theft:Theft)=>[
 !theft.complaint&&'Il manque le numéro de la plainte.',!theft.contract&&'Il manque le numéro du contrat d’assurance.',!theft.tools.length&&'Aucun outil n’est choisi.',
 ...stolen(rows,theft).flatMap(t=>[!t.serial&&t.label+'\u00a0: numéro de série inconnu.',!t.bill&&t.label+'\u00a0: aucune facture notée.'])
].filter((line):line is string=>!!line);
