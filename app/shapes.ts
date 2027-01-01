import {z} from './zod';
import {text as clean} from './lines';

// De quoi décrire une fiche simple, case par case. La même description donne le contrôle du serveur, le formulaire, la fiche affichée,
// le tableau à emporter et l'aide : un champ ajouté ne peut pas manquer à l'un d'eux.
const guid=z.string().guid(),day=z.string().date();
export type Box='text'|'long'|'date'|'time'|'money'|'number'|'choice'|'link'|'check'|'phone'|'mail'|'lines';
export type Field<S extends z.ZodType=z.ZodType>={
 is:Box;label:string;schema:S;start:unknown;
 // « must » : la fiche ne s'enregistre pas sans. « half » : deux cases par ligne. « hint » : un exemple dans la case vide.
 must?:boolean;half?:boolean;hint?:string;max?:number;min?:number;unit?:string;
 options?:Record<string,string>;to?:string;
 // « silent » : ce champ s'enregistre sans avoir de case. L'application le remplit elle-même.
 silent?:boolean;
 // « later » : une case qui ne sert qu'une fois la fiche ouverte. Une fiche neuve ne la demande pas.
 later?:boolean;
 // « drawn » : la fiche ouverte montre cette case à sa façon (« cards.tsx »).
 drawn?:boolean;
 // « secret » : un prix d'achat ou un salaire. Le serveur l'enlève pour qui n'a pas le droit « argent ».
 secret?:boolean;
 // « priced » : chaque ligne a aussi son prix.
 priced?:boolean;
};
type More=Partial<Omit<Field,'is'|'label'|'schema'>>;
const field=<S extends z.ZodType>(is:Box,label:string,start:unknown,schema:S,more:More):Field<S>=>({is,label,start,schema,...more});
export const text=(label:string,max:number,more:More={})=>field('text',label,'',more.must?clean(max).refine(t=>!!t):clean(max),{max,...more});
export const long=(label:string,max:number,more:More={})=>field('long',label,'',more.must?clean(max).refine(t=>!!t):clean(max),{max,...more});
export const date=(label:string,more:More={})=>field('date',label,'',more.must?day:z.union([z.literal(''),day]),more);
export const time=(label:string,more:More={})=>field('time',label,'',z.string().regex(more.must?/^([01]\d|2[0-3]):[0-5]\d$/:/^(([01]\d|2[0-3]):[0-5]\d)?$/),more);
export const money=(label:string,more:More={})=>field('money',label,0,z.number().int().min(more.min??0).max(99_999_999),more);
// Deux décimales au plus : des mètres, des litres ou des heures.
export const number=(label:string,min:number,max:number,more:More={})=>field('number',label,Math.max(min,0),z.number().min(min).max(max).refine(n=>Math.round(n*100)/100===n),{min,max,...more});
export const choice=<const K extends string>(label:string,options:Record<K,string>,more:More={})=>field('choice',label,Object.keys(options)[0],z.enum(Object.keys(options) as [K,...K[]]),{options,...more});
export const check=(label:string,more:More={})=>field('check',label,false,z.boolean(),more);
export const phone=(label:string,more:More={})=>field('phone',label,'',z.string().max(35).regex(/^[0-9+ ().-]*$/),{max:35,...more});
export const mail=(label:string,more:More={})=>field('mail',label,'',z.union([z.literal(''),z.string().email().max(254)]),{max:254,...more});
// Une autre fiche : un client, un fournisseur, un véhicule. « to » est son genre.
export const link=(label:string,to:string,more:More={})=>field('link',label,'',more.must?guid:z.union([z.literal(''),guid]),{to,...more});
// Des lignes : un article du stock, ou un nom écrit à la main, avec sa quantité. « got » : ce qui est déjà arrivé.
const line=z.object({item:z.union([z.literal(''),guid]),label:clean(160).refine(t=>!!t),qty:z.number().min(.01).max(99999).refine(n=>Math.round(n*100)/100===n),price:z.number().int().min(0).max(99_999_999),got:z.number().min(0).max(99999).optional()}).strict();
export type Item=z.infer<typeof line>;
export const lines=(label:string,more:More={})=>field('lines',label,[],z.array(line).max(60).refine(list=>!more.must||list.length>0),more);
// Ce que l'application remplit, sans case à l'écran.
export const hidden=<S extends z.ZodType>(label:string,schema:S,start:z.infer<S>):Field<S>=>({is:'text',label,schema,start,silent:true});
