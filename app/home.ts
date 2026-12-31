import type {ModuleId} from './trades';

// Les cartes de l'accueil que chacun peut masquer. Ce qui attend et le prochain travail restent toujours : les cacher ferait oublier un client.
export const blocks=[
 {id:'shortcuts',name:'Raccourcis'},
 {id:'agenda',name:'Planning de la semaine'},
 {id:'gain',name:'Vrai salaire net du mois',module:'profit'},
 {id:'pending',name:'À encaisser',module:'finance'},
 {id:'revenue',name:'Encaissements des derniers mois',module:'finance'},
 {id:'month',name:'Ce mois-ci',module:'finance'}
] as const satisfies readonly {id:string;name:string;module?:ModuleId}[];
export type Block=typeof blocks[number]['id'];
