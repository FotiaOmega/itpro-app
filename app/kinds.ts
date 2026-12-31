import {z} from './zod';
import {choice,date,long,link,money,text,time,type Field} from './shapes';
import type {FeatureId} from './plans';
import type {ModuleId} from './trades';

// Les fiches simples des modules. Les fiches d'origine (client, travail, devis, dépense, matériel, rappel) sont dans « model.ts ».
// Pour en ajouter une : la décrire ici, l'inscrire dans « kinds » après celles dont elle dépend, et écrire son aide dans « helpKinds.ts ».
type Fields=Record<string,Field>;
type Shape<F extends Fields>={[N in keyof F]:F[N] extends Field<infer S>?S:never};
type Values<F extends Fields>={[N in keyof F]:z.infer<Shape<F>[N]>};
type Base={id:string;rev:number};
// Qui la lit et l'écrit. « all » : toute l'équipe. « office » : le gérant et le bureau. « shown » : toute l'équipe la lit, le bureau l'écrit. « owner » : le gérant seul.
export type Access='all'|'office'|'shown'|'owner';
type Info<F extends Fields>={
 // Les mots de cette fiche : « affaire », « l’affaire », « de l’affaire », « affaires ». « e » : elle est au féminin.
 one:string;the:string;of:string;many:string;e:''|'e';
 module:ModuleId|null;feature:FeatureId;access:Access;fields:F;
 title:(row:Values<F>&Base)=>string;sub?:(row:Values<F>&Base)=>string;
 order:(a:Values<F>&Base,b:Values<F>&Base)=>number;
 // Le champ qui désigne la fiche dont elle dépend, quand ce n'est pas « clientId ». Tant qu'elle existe, l'autre ne s'efface pas.
 parent?:[keyof F&string,string];
 // Elle part avec son client : elle ne parle que de lui, et rien n'oblige à la garder.
 fades?:boolean;
 // Une ligne d'historique : elle s'ajoute et ne se corrige pas.
 fixed?:boolean;
 // Ce que les cases ne peuvent pas dire une par une. Rend la phrase à afficher, ou un texte vide.
 check?:(row:Values<F>&Base)=>string;
};
const base=z.object({id:z.string().guid(),rev:z.number().int().min(0).max(2147483646)});
function kind<const K extends string,F extends Fields>(id:K,info:Info<F>){
 const shape=Object.fromEntries(Object.entries(info.fields).map(([name,{schema}])=>[name,schema])) as Shape<F>;
 return {...info,id,schema:z.object({...base.shape,kind:z.literal(id),...shape}).strict()};
}
const byDate=(a:{date:string},b:{date:string})=>b.date.localeCompare(a.date);

export const ways={appel:'Appel',sms:'SMS',mail:'E-mail',visite:'Visite',note:'Note'} as const;
const deal=kind('deal',{
 one:'affaire',the:'l’affaire',of:'de l’affaire',many:'affaires',e:'e',module:'pipeline',feature:'crm',access:'office',fades:true,
 fields:{
  clientId:link('Client','person',{must:true}),label:text('Ce qu’il demande',120,{must:true,hint:'Ex. Refaire la salle de bains'}),
  // L'étape, définie par l'entreprise. Une étape effacée plus tard range l'affaire dans la première.
  stage:text('Étape',40,{silent:true}),amount:money('Montant espéré (€)',{half:true}),next:date('À relancer le',{half:true}),
  date:date('Reçue le',{must:true}),notes:long('Notes',1500),
  // Vide tant que l'affaire est en cours. « lost » : pourquoi elle est perdue, vide si elle est gagnée.
  closed:date('Classée le',{silent:true}),lost:text('Pourquoi elle est perdue',160,{silent:true})
 },
 title:r=>r.label,order:byDate,
 check:r=>r.lost&&!r.closed?'Une affaire en cours n’a pas de motif de perte.':''
});
const exchange=kind('exchange',{
 one:'échange',the:'l’échange',of:'de l’échange',many:'échanges',e:'',module:'pipeline',feature:'crm',access:'all',fades:true,
 fields:{
  clientId:link('Client','person',{must:true}),way:choice('Comment',ways),date:date('Date',{must:true,half:true}),time:time('Heure',{half:true}),
  notes:long('Ce qui s’est dit',2000,{must:true,hint:'Ex. Il rappelle lundi, il veut un devis avant la fin du mois'})
 },
 title:r=>ways[r.way],sub:r=>r.notes,order:(a,b)=>(b.date+b.time).localeCompare(a.date+a.time)
});

// Dans l'ordre d'une restauration : une fiche vient après celles dont elle dépend.
export const kinds={deal,exchange} as const;
export type KindId=keyof typeof kinds;
export const kindIds=Object.keys(kinds) as KindId[];
export type Row<K extends KindId>=z.infer<typeof kinds[K]['schema']>;
export type Extra={[K in KindId]:Row<K>}[KindId];
export type More={[K in KindId]:Row<K>[]};
export const isKind=(kind:string):kind is KindId=>Object.hasOwn(kinds,kind);
// La même description, quand le genre n'est connu qu'à l'exécution.
export type Kind=Omit<Info<Fields>,'title'|'sub'|'order'|'check'|'parent'>&{id:KindId;schema:z.ZodType;title:(row:never)=>string;sub?:(row:never)=>string;order:(a:never,b:never)=>number;check?:(row:never)=>string;parent?:[string,string]};
export const kindOf=(id:KindId)=>kinds[id] as unknown as Kind;
export const titleOf=(row:Extra)=>kindOf(row.kind).title(row as never);
export const noMore=()=>Object.fromEntries(kindIds.map(id=>[id,[]])) as unknown as More;
// La fiche dont celle-ci dépend : son client, son article, son véhicule.
export function parentOf(row:{kind:string}):{id:string;kind:string}|null{
 const [name,to]=isKind(row.kind)&&kindOf(row.kind).parent||['clientId','person'],id=(row as unknown as Record<string,unknown>)[name];
 return typeof id==='string'&&id?{id,kind:to}:null;
}
export const fading=kindIds.filter(id=>kindOf(id).fades);
// Une fiche neuve, avec la valeur de départ de chaque case.
export function newRow<K extends KindId>(id:K,more:Partial<Row<K>>={}):Row<K>{
 return {id:crypto.randomUUID(),rev:0,kind:id,...Object.fromEntries(Object.entries(kindOf(id).fields).map(([name,{start}])=>[name,start])),...more} as Row<K>;
}
