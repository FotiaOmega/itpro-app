import type {Company} from './company';
import {sums} from './lines';
import type {Store} from './model';
import type {Seller} from './seller';
import {outgoings} from './spending';

// Ce qu'il reste vraiment à l'artisan, une fois la TVA, les cotisations et les achats sortis. C'est une estimation : l'écran le dit.

// Les taux d'un micro-entrepreneur, en pour cent de l'argent reçu. Relus sur des pages officielles le jour écrit ici, jamais complétés de tête.
// Cotisations : autoentrepreneur.urssaf.fr et economie.gouv.fr. Formation professionnelle : economie.gouv.fr. Chambre de métiers : code général des impôts,
// article 1601-0 A. Chambre de commerce et versement libératoire : impots.gouv.fr, fiche 2026 des petites entreprises.
// Une année nouvelle se relit en entier avant de changer « year » : l'écran prévient tant que ce n'est pas fait.
export const official={year:2026,checked:'2026-12-31',
 sources:['https://www.autoentrepreneur.urssaf.fr/portail/accueil/sinformer-sur-le-statut/lessentiel-du-statut.html','https://www.economie.gouv.fr/entreprises/gerer-sa-micro-entreprise/micro-entreprises-quel-est-le-montant-de-vos-cotisations-sociales',
  'https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000051217366','https://www.impots.gouv.fr/sites/default/files/media/3_Documentation/depliants/pro_fiche_regimes_reserves_aux_petites_entreprises_2026.pdf']} as const;
export const regions={ailleurs:'Ailleurs en France',alsace:'Bas-Rhin ou Haut-Rhin',moselle:'Moselle'} as const;
export type Region=keyof typeof regions;
type Rule={name:string;social:number;training:number;levy:number;chamber:Record<Region,number>|null};
const same=(n:number)=>({ailleurs:n,alsace:n,moselle:n});
export const activities={
 artisan:{name:'Artisan, prestations de service',social:21.2,training:.3,levy:1.7,chamber:{ailleurs:.48,alsace:.65,moselle:.83}},
 fabrique:{name:'Artisan, fabrication et vente',social:12.3,training:.3,levy:1,chamber:{ailleurs:.22,alsace:.29,moselle:.37}},
 service:{name:'Prestations de service, sans être artisan',social:21.2,training:.2,levy:1.7,chamber:same(.044)},
 vente:{name:'Achat et revente',social:12.3,training:.1,levy:1,chamber:same(.015)},
 liberal:{name:'Activité libérale',social:25.6,training:.2,levy:2.2,chamber:null}
} as const satisfies Record<string,Rule>;
export type Activity=keyof typeof activities;
export function takingsRate({kind,region,levy}:{kind:Activity;region:Region;levy:boolean}){
 const rule:Rule=activities[kind],parts=[{name:'Cotisations sociales',rate:rule.social},{name:'Formation professionnelle',rate:rule.training},...(rule.chamber?[{name:'Taxe de la chambre',rate:rule.chamber[region]}]:[]),...(levy?[{name:'Versement libératoire de l’impôt',rate:rule.levy}]:[])];
 return {parts,total:Math.round(parts.reduce((n,p)=>n+p.rate,0)*1000)/1000};
}

// La part de TVA dans l'argent reçu, d'après le détail de chaque règlement. Une annulation la retire.
const taxIn=(rows:Pick<Store,'payments'>,period:string)=>Math.round(rows.payments.filter(p=>p.amount&&p.day.startsWith(period)).reduce((n,p)=>{const s=sums(p.lines);return n+(s.gross?p.amount*(s.gross-s.net)/s.gross:0)},0));
export type Kept={inflow:number;vat:number;levies:number;spent:number;left:number;ready:boolean};
// « period » : un mois « 2027-03 » ou une année « 2027- ». « vat » : ce qui part aux impôts, une fois retirée la TVA payée sur les achats.
export function keep(rows:Store,{pay}:Pick<Company,'pay'>,seller:Pick<Seller,'tax'>|null|undefined,period:string):Kept{
 const taxed=seller?.tax==='tva',inflow=rows.payments.filter(p=>p.day.startsWith(period)).reduce((n,p)=>n+p.amount,0),spent=outgoings(rows).filter(o=>o.date.startsWith(period)).reduce((n,o)=>n+o.amount,0);
 const collected=taxed?taxIn(rows,period):0,paid=taxed?rows.expenses.filter(e=>e.date.startsWith(period)).reduce((n,e)=>n+(e.tax??0),0):0;
 const base=pay.basis==='takings'?inflow-collected:pay.basis==='profit'?inflow-collected-(spent-paid):0,levies=Math.round(Math.max(0,base)*pay.rate/100),vat=collected-paid;
 return {inflow,vat,levies,spent,left:inflow-vat-levies-spent,ready:!!pay.basis};
}
