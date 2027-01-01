import {z} from './zod';
import {kindOf,type KindId} from './kinds';
import {required,text} from './lines';
import {newDevice,newVisit,normalized,parseMoney,places,withPlace,type Place,type Device,type Store,type Visit} from './model';
import {tongueIds} from './tongues';
import {modules,tradeIds,trades,type Module,type ModuleId,type Trade} from './trades';
import {hashSchema} from './logo';
import {noRush,rushSchema} from './surcharge';
import {tintIds} from './tints';
import {awaySchema,newSite,noAway,referralSchema,siteSchema} from './site';

const cents=z.number().int().min(0).max(99999999);
// « price » vide : l'entreprise n'a pas encore fixé ce prix.
const serviceSchema=z.object({id:z.string().guid(),label:required(120),price:cents.nullable(),minutes:z.number().int().min(5).max(1440),place:z.enum(places)}).strict();
export type Service=z.infer<typeof serviceSchema>;
const unique=(list:string[])=>new Set(list).size===list.length;
// Profil d'une entreprise : il signe les messages et les documents remis aux clients.
// Il garde aussi son métier, ses modules actifs et son catalogue.
export const companySchema=z.object({
 rev:z.number().int().min(0).max(2147483646),
 name:required(120),contact:required(120),
 phone:z.string().max(35).regex(/^[0-9+ ().-]*$/),
 email:z.union([z.literal(''),z.string().email().max(254)]),
 address:text(320),
 // L'empreinte du logo, vide sans logo. L'image est rangée à part.
 logo:z.union([z.literal(''),hashSchema]).default(''),
 // La couleur que voient ses clients : espace client, site et carte (« app/tints.ts »).
 tint:z.enum(tintIds).default('sapin'),
 trade:z.enum(tradeIds),
 modules:z.array(z.enum(modules.map(m=>m.id) as [ModuleId,...ModuleId[]])).refine(unique),
 services:z.array(z.preprocess(withPlace,serviceSchema)).max(150).refine(list=>unique(list.map(s=>s.id))),
 // Les étapes du suivi commercial, dans l'ordre. Vide : celles d'Arwetowa (« app/deals.ts »).
 stages:z.array(z.object({id:required(40),label:required(40)}).strict()).max(12).refine(list=>unique(list.map(s=>s.id))).default([]),
 travel:cents,
 // La garantie que l'entreprise donne sur son travail, en mois. Zéro : elle n'en annonce pas (« warranty.ts »).
 cover:z.number().int().min(0).max(120).default(0),
 // Noter le lieu des photos de chantier. Jamais sans que l'administrateur l'ait choisi.
 spots:z.boolean().default(false),
 // Ouvrir le partage de position pendant un trajet (« arrival.ts »). Chaque personne choisit ensuite, trajet par trajet.
 live:z.boolean().default(false),
 // Les langues proposées à ses clients en plus du français (« tongues.ts »). Vide : aucun écran n'en parle.
 tongues:z.array(z.enum(tongueIds)).refine(unique).default([]),
 // Les majorations d'un dépannage urgent, écrites par l'entreprise (« rush.ts »).
 rush:rushSchema.default(noRush),
 // De quoi estimer les cotisations (« pay.ts »). Vide tant que l'artisan n'a rien choisi : aucun taux ne s'invente.
 pay:z.object({basis:z.enum(['','takings','profit']),rate:z.number().min(0).max(80)}).strict().default({basis:'',rate:0}),
 // La facture électronique : la plateforme agréée choisie, et le rythme de la déclaration de TVA (« einvoice.ts »).
 einvoice:z.object({platform:text(80),pace:z.enum(['mois','trimestre'])}).strict().default({platform:'',pace:'mois'}),
 // Participer à l'indice des prix d'achat (« prices.ts »). Jamais sans que l'entreprise l'ait choisi.
 compare:z.boolean().default(false),
 // Les agences, pour trier le planning. Vide : un seul endroit.
 branches:z.array(required(40)).max(10).refine(unique).default([]),
 // Le site et la carte de visite, une absence annoncée, et le parrainage (« app/site.ts »).
 site:siteSchema.default(newSite),away:awaySchema.default(noAway),referral:referralSchema.default({on:false,gift:''})
}).strict();
export type Company=z.infer<typeof companySchema>;
export const newCompany=():Company=>({rev:0,name:'',contact:'',phone:'',email:'',address:'',logo:'',tint:'sapin',trade:tradeIds[0],modules:modules.filter(m=>m.first).map(m=>m.id),services:[],stages:[],travel:0,cover:0,spots:false,live:false,tongues:[],rush:noRush(),pay:{basis:'',rate:0},einvoice:{platform:'',pace:'mois'},compare:false,branches:[],site:newSite(),away:noAway(),referral:{on:false,gift:''}});
// Un garage reçoit à l'atelier, un plombier se déplace : une fiche vide démarre au lieu habituel du métier.
export const usualPlace=({trade}:Company):Place=>trades[trade].services[0].place;
export const newService=(place:Place='onsite'):Service=>({id:crypto.randomUUID(),label:'',price:null,minutes:60,place});
// « Ton prénom et ton nom » : le premier mot sert à saluer.
export const firstName=({contact}:Pick<Company,'contact'>)=>contact.split(' ')[0];
// Un indépendant travaille souvent sous son propre nom : il n'est pas répété.
export const signature=(company:Company)=>[...new Set([company.contact,company.name])].join(' · ');
// Prestations proposées par le métier et absentes du catalogue.
export function suggestions({trade,services}:Company):Service[]{
 const known=new Set(services.map(s=>normalized(s.label)));
 return trades[trade].services.filter(s=>!known.has(normalized(s.label))).map(s=>({...newService(),...s}));
}
// Tous les prix du catalogue d'un coup, tels qu'ils sont tapés. Une case vide reste sans prix, sauf le déplacement, qui n'est alors pas facturé.
// « wrong » : la première case qui n'est pas un prix.
export function newPrices({services}:Company,typed:Record<string,string>,travel:string){
 const read=(value='')=>value.trim()?parseMoney(value):null;
 const next=services.map(s=>({...s,price:read(typed[s.id])})),trip=read(travel)??0;
 return {services:next,travel:trip,wrong:next.find(s=>Number.isNaN(s.price))?.label??(Number.isNaN(trip)?'Déplacement':'')};
}
// Nouvelle fiche aux prix de l'entreprise. Le déplacement par défaut ne compte que sur place.
export function visitFor(company:Company,date:string,clientId='',service?:Service):Visit{
 const {id,label,price,minutes,place}=service??{...newService(usualPlace(company)),id:'custom'};
 return {...newVisit(date,clientId),service:id,label,price:price??0,minutes,place,travel:place==='onsite'?company.travel:0};
}
// Une fiche suivie neuve, avec le type le plus courant du métier : ses cases se voient tout de suite. « Autre » n'en a aucune.
export const deviceFor=({trade}:Pick<Company,'trade'>,clientId=''):Device=>({...newDevice(clientId),family:trades[trade].devices[0]??'Autre'});
// Les modules d'un métier, avec ses mots. Un coiffeur n'a rien à suivre chez ses clients : il n'a pas ce module-là.
export function modulesFor(trade:Trade){
 const {follow}=trades[trade],all:readonly Module[]=modules;
 return follow?all.map(m=>m.id==='devices'?{...m,name:follow.module,text:follow.about}:m):all.filter(m=>m.id!=='devices');
}
// Un module coché que le métier n'a pas reste enregistré : il revient avec un autre métier.
export const activeModules=(company:Company)=>modulesFor(company.trade).filter(m=>company.modules.includes(m.id)).map(m=>m.id);
// Un module désactivé masque ses fiches. Elles restent en base et dans les sauvegardes.
export function visible(rows:Store,company:Company):Store{
 const active=activeModules(company),has=(id:ModuleId)=>active.includes(id);
 return {...rows,
  visits:has('estimates')?rows.visits:rows.visits.filter(v=>v.state!=='devis'),
  // Un devis signé reste lisible depuis le travail qui en vient, comme une facture déjà émise.
  quotes:has('estimates')?rows.quotes:rows.quotes.filter(q=>q.accepted),
  tasks:has('tasks')?rows.tasks:[],devices:has('devices')?rows.devices:[],expenses:has('finance')?rows.expenses:[],
  more:Object.fromEntries(Object.entries(rows.more).map(([id,list])=>{const {module,counts}=kindOf(id as KindId);return [id,!module||has(module)||counts&&has('finance')?list:[]]})) as Store['more']};
}
