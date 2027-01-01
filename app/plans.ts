import {euros,pretty,today} from './model';

// Les formules d'Arwetowa : prix, limites, fonctions. Tout se change ici, et nulle part ailleurs.
// Les prix sont en centimes, hors taxes, ceux que Guillaume a fixés. Un prix qui n'est pas décidé reste « null » : rien ne se vend sans prix.
// Un quota à zéro n'est pas décidé non plus : la fonction qui le consomme reste fermée.
const none={ai:0,sms:0,phone:0};
export const plans={
 essentiel:{name:'Essentiel',month:1999,limits:{users:1,storage:5,...none}},
 pro:{name:'Pro',month:5999,limits:{users:3,storage:50,...none}},
 entreprise:{name:'Entreprise',month:14999,limits:{users:10,storage:200,...none}}
} as const;
export type PlanId=keyof typeof plans;
export type Limits={users:number;storage:number;ai:number;sms:number;phone:number};
export type Counter='ai'|'sms'|'phone';
export const cycleIds=['month','year'] as const;
export type Cycle=typeof cycleIds[number];
export const planIds=Object.keys(plans) as PlanId[];

// Ce qui se vend, et la plus petite formule qui le contient. « ready » : la fonction existe vraiment. Aucun écran ne montre les autres.
export const features={
 core:{name:'Clients, devis, factures et planning',plan:'essentiel',ready:true},
 papers:{name:'Documents, avec un rappel avant l’échéance de tes attestations',plan:'essentiel',ready:true},
 warranty:{name:'Garantie affichée sur la fiche du client, et étiquette à scanner',plan:'essentiel',ready:true},
 loading:{name:'Liste de chargement du matin',plan:'essentiel',ready:true},
 templates:{name:'Modèles de fiches, vérifications avant un travail et pièces retrouvées par leurs fixations',plan:'essentiel',ready:true},
 card:{name:'Carte de visite avec QR code',plan:'essentiel',ready:true},
 einvoice:{name:'Envoi et réception des factures électroniques, par ta plateforme',plan:'essentiel',ready:false},
 crm:{name:'Prospects, relances et clients à recontacter',plan:'pro',ready:true},
 stock:{name:'Stock, fournisseurs et commandes',plan:'pro',ready:true},
 tools:{name:'Outillage et dossier en cas de vol',plan:'pro',ready:true},
 vehicles:{name:'Véhicules, échéances et coût au kilomètre',plan:'pro',ready:true},
 profit:{name:'Rentabilité et estimation du salaire net',plan:'pro',ready:true},
 contracts:{name:'Contrats d’entretien et factures qui reviennent',plan:'pro',ready:true},
 support:{name:'Tickets SAV, du signalement à la solution',plan:'pro',ready:true},
 team:{name:'Équipe, rôles, absences et heures',plan:'pro',ready:true},
 portal:{name:'Espace client et signature à distance',plan:'pro',ready:true},
 site:{name:'Site internet, réservation, avis et parrainage',plan:'pro',ready:true},
 away:{name:'Mode vacances et liste d’attente',plan:'pro',ready:true},
 promo:{name:'Montage avant et après, prêt à publier',plan:'pro',ready:true},
 network:{name:'Entraide entre artisans',plan:'pro',ready:true},
 mission:{name:'Travail confié à un sous-traitant, sans tes prix',plan:'pro',ready:true},
 rush:{name:'Dépannage urgent, avec tes majorations du soir et du week-end',plan:'pro',ready:true},
 arrival:{name:'Suivi de ton arrivée par le client',plan:'pro',ready:true},
 languages:{name:'Devis, messages et espace client en allemand et en anglais',plan:'pro',ready:true},
 online:{name:'Paiement en ligne',plan:'pro',ready:false},
 video:{name:'Diagnostic en vidéo',plan:'pro',ready:false},
 ai:{name:'Assistant pour écrire tes textes',plan:'pro',ready:false},
 reading:{name:'Tickets et factures papier lus sur une photo',plan:'pro',ready:false},
 sms:{name:'SMS envoyés depuis Arwetowa',plan:'pro',ready:false},
 google:{name:'Publication sur ta fiche Google',plan:'pro',ready:false},
 dispute:{name:'Dossier de litige et mise en demeure',plan:'entreprise',ready:true},
 public:{name:'Syndics, agences et mairies',plan:'entreprise',ready:true},
 registered:{name:'Lettre recommandée électronique',plan:'entreprise',ready:false},
 prices:{name:'Indice des prix fournisseurs',plan:'entreprise',ready:false},
 forecast:{name:'Prévision de trésorerie',plan:'entreprise',ready:true},
 permissions:{name:'Droits choisis personne par personne',plan:'entreprise',ready:true},
 routes:{name:'Ordre de la tournée',plan:'entreprise',ready:false},
 branches:{name:'Plusieurs agences',plan:'entreprise',ready:true},
 api:{name:'Accès pour tes autres logiciels, et planning dans ton agenda',plan:'entreprise',ready:true},
 phone:{name:'Secrétaire téléphonique',plan:'entreprise',ready:false},
 drafting:{name:'Lignes d’un devis proposées depuis ta description, avec tes prix',plan:'entreprise',ready:false},
 // L'objet du message le dit (« support.ts »). Aucun délai n'est promis : c'est à l'éditeur de répondre d'abord à ceux-là.
 priority:{name:'Assistance prioritaire\u00a0: tes messages passent avant les autres',plan:'entreprise',ready:true}
} as const satisfies Record<string,{name:string;plan:PlanId;ready:boolean}>;
export type FeatureId=keyof typeof features;
export const featureIds=Object.keys(features) as FeatureId[];
const rank=(plan:PlanId)=>planIds.indexOf(plan);
export const featuresOf=(plan:PlanId)=>new Set(featureIds.filter(id=>rank(features[id].plan)<=rank(plan)));

// Les extensions, par lot. Leur prix d'un mois est à décider : tant qu'il est « null », aucune ne se propose.
// « feature » : ce que l'extension agrandit. Elle ne se vend ni sans cette fonction, ni avant qu'elle marche. « text » : ce que donnent plusieurs lots.
export const extras={
 user:{name:'Une personne de plus',text:n=>n+' personne'+(n>1?'s':'')+' de plus',adds:{users:1},feature:'team',price:null},
 storage:{name:'10 Go de plus',text:n=>n*10+'\u00a0Go de plus',adds:{storage:10},feature:'core',price:null},
 ai:{name:'100 textes de plus par mois',text:n=>n*100+' textes de plus par mois',adds:{ai:100},feature:'ai',price:null},
 sms:{name:'100 SMS de plus par mois',text:n=>n*100+' SMS de plus par mois',adds:{sms:100},feature:'sms',price:null},
 phone:{name:'60 minutes de téléphone de plus par mois',text:n=>n*60+' minutes de téléphone de plus par mois',adds:{phone:60},feature:'phone',price:null}
} as const satisfies Record<string,{name:string;text:(n:number)=>string;adds:Partial<Limits>;feature:FeatureId;price:number|null}>;
export type ExtraId=keyof typeof extras;
export const extraIds=Object.keys(extras) as ExtraId[];
export type Extras=Partial<Record<ExtraId,number>>;
// Les extensions choisies, sans les zéros et toujours dans le même ordre : deux choix pareils s'écrivent pareil.
export const tidy=(chosen:Extras):Extras=>Object.fromEntries(extraIds.filter(id=>chosen[id]).map(id=>[id,chosen[id]]));
export const extrasText=(chosen:Extras)=>extraIds.filter(id=>chosen[id]).map(id=>extras[id].text(chosen[id]!)).join(', ');

// Pendant la version d'essai, la place est la même pour tous : le rangement gratuit de Cloudflare s'arrête à dix gigaoctets, pour toutes les entreprises ensemble.
export const betaStorage=2;
// « open » : faux tant qu'Arwetowa est en version d'essai. Tout est alors ouvert à tous, et rien ne se paie.
// « trialPlan » et « trialDays » : l'essai d'une entreprise neuve. « freeMonths » : les mois offerts à l'année. « lateDays » : ce que dure un retard de paiement avant la lecture seule.
export type Offers={open:boolean;trialPlan:PlanId;trialDays:number;freeMonths:number;lateDays:number;prices:Partial<Record<ExtraId,number>>;quotas:Partial<Record<PlanId,Partial<Record<Counter,number>>>>};
export const offers:Offers={open:false,trialPlan:'pro',trialDays:14,freeMonths:0,lateDays:7,prices:{},quotas:{}};
// Une adresse d'essai peut les ouvrir sans toucher au code. Ce réglage n'encaisse rien : le paiement a le sien (« lib/till.ts »).
// « QUOTAS », par exemple « sms=50,ai=100/400 » : ce que chaque formule qui contient la fonction peut consommer par mois, et après la barre ce qu'a la formule Entreprise. Sans lui, un quota non décidé reste à zéro, et la fonction fermée.
const counters:Record<Counter,FeatureId>={ai:'ai',sms:'sms',phone:'phone'};
const pairs=(text:string,known:object,form=/^\d{1,6}$/)=>text.split(',').map(part=>part.trim().split('=')).filter(([name,count])=>Object.hasOwn(known,name)&&form.test(count??''));
function quotasOf(text=''):Offers['quotas']{
 const chosen=pairs(text,counters,/^\d{1,6}(\/\d{1,6})?$/);
 return Object.fromEntries(planIds.map(plan=>[plan,Object.fromEntries(chosen.filter(([name])=>featuresOf(plan).has(counters[name as Counter])).map(([name,count])=>{const [usual,top=usual]=count.split('/');return [name,Number(plan==='entreprise'?top:usual)]}))]));
}
// « EXTENSIONS », par exemple « user=900,storage=500 » : le prix d'un mois de chaque lot, en centimes hors taxes. Un prix à zéro n'en est pas un.
export const offersFor=(env:{ABONNEMENTS?:string;QUOTAS?:string;EXTENSIONS?:string}):Offers=>env.ABONNEMENTS==='ouverts'||env.QUOTAS||env.EXTENSIONS
 ?{...offers,open:env.ABONNEMENTS==='ouverts',quotas:quotasOf(env.QUOTAS),prices:Object.fromEntries(pairs(env.EXTENSIONS??'',extras).map(([name,price])=>[name,Number(price)] as const).filter(([,price])=>price>0))}:offers;
// Ce qui peut s'ajouter à une formule, avec son prix d'un mois.
export const soldWith=(plan:PlanId,{prices}:Pick<Offers,'prices'>=offers):Offers['prices']=>Object.fromEntries(extraIds.flatMap(id=>{
 const {feature,price}=extras[id],cost=prices[id]??price;
 return cost!==null&&features[feature].ready&&featuresOf(plan).has(feature)?[[id,cost]]:[];
}));

export type Status='trial'|'active'|'late'|'ended';
// « until » : le dernier instant payé, ou la fin de l'essai. « ending » : arrêté par l'artisan, à cette date. « next » : la formule plus petite qui commence ensuite.
// « fewer » : les extensions qui restent à cette date, quand l'artisan en a enlevé.
export type Subscription={plan:PlanId;cycle:Cycle;status:Status;until:number;ending:boolean;next:PlanId|'';promo:string;extras:Extras;fewer:Extras|null};
export type Choice=Pick<Subscription,'plan'|'cycle'|'extras'>;

// Le prix d'un mois ou d'une année, en centimes. Rien si une extension choisie n'a pas de prix.
export function priceOf({plan,cycle,extras:chosen}:Choice,{freeMonths,prices}:Pick<Offers,'freeMonths'|'prices'>=offers,percent=0):number|null{
 let month:number=plans[plan].month;
 for(const id of extraIds){
  const count=chosen[id]??0,price=prices[id]??extras[id].price;
  if(!count)continue;
  if(price===null)return null;
  month+=price*count;
 }
 return Math.round(month*(cycle==='year'?12-freeMonths:1)*(100-percent)/100);
}
export function limitsOf(plan:PlanId,chosen:Extras,{quotas}:Pick<Offers,'quotas'>=offers):Limits{
 const all:Limits={...plans[plan].limits,...quotas[plan]};
 for(const id of extraIds)for(const [key,added] of Object.entries(extras[id].adds))all[key as keyof Limits]+=added*(chosen[id]??0);
 return all;
}

const day=86_400_000;
// La banque et Stripe répondent parfois quelques jours après l'échéance : rien ne se ferme avant.
export const grace=3*day;
// « writes » : faux, ses fiches se lisent, s'emportent et s'effacent, mais rien de neuf ne s'écrit.
export type Rights={state:'beta'|Status;writes:boolean;features:ReadonlySet<FeatureId>;limits:Limits};
export function rightsOf(sub:Subscription|null,now=Date.now(),current:Offers=offers):Rights{
 const largest=planIds[planIds.length-1];
 if(!current.open)return {state:'beta',writes:true,features:featuresOf(largest),limits:{...limitsOf(largest,{},current),storage:betaStorage}};
 if(!sub)return {state:'ended',writes:false,features:new Set(),limits:{users:0,storage:0,ai:0,sms:0,phone:0}};
 const last=sub.until+grace+current.lateDays*day;
 const state:Status=sub.status==='ended'||(sub.status==='trial'||sub.ending)&&sub.until<=now||now>last?'ended'
  :sub.status==='trial'?'trial':sub.status==='late'||now>sub.until+grace?'late':'active';
 return {state,writes:state!=='ended',features:featuresOf(sub.plan),limits:limitsOf(sub.plan,sub.extras,current)};
}
// Ce que le serveur répond, et ce que l'écran affiche, quand la formule ne contient pas un geste. Vide : il est permis.
export const ended='Ton abonnement est terminé. Tu peux toujours lire et emporter tes fiches. Pour en ajouter, choisis une formule dans les réglages.';
export const lockOf=(rights:Rights,feature:FeatureId='core')=>!rights.writes?ended:rights.features.has(feature)?'':'Cette fonction fait partie de la formule '+plans[features[feature].plan].name+'.';

// Ce que l'accueil dit de l'abonnement, et quoi faire. Rien tant que tout va bien.
export function planNotice(sub:Subscription|null,{state}:Rights,date:string,{lateDays}:Pick<Offers,'lateDays'>=offers):{title:string;text:string}|null{
 if(state==='beta')return null;
 if(!sub||state==='ended')return {title:'Ton abonnement est terminé',text:'Tes fiches se lisent encore. Choisis une formule pour en ajouter.'};
 const dayOf=(at:number)=>today(new Date(at)),last=dayOf(sub.until),left=(Date.parse(last)-Date.parse(date))/day;
 if(state==='late')return {title:'Ton paiement n’est pas passé',text:'Vérifie ta carte avant le '+pretty(dayOf(sub.until+grace+lateDays*day))+'. Ensuite, plus rien ne s’ajoute.'};
 if(state==='trial')return left>3?null:{title:'Ton essai finit '+(left<1?'aujourd’hui':left===1?'demain':'dans '+left+' jours'),text:'Choisis une formule pour continuer à ajouter des fiches.'};
 return sub.ending&&left<=7?{title:'Ton abonnement s’arrête le '+pretty(last),text:'Tu peux le reprendre avant cette date.'}:null;
}

export const giga=1024**3;
const size=(bytes:number)=>String(Math.ceil(bytes/giga*10)/10).replace('.',',')+'\u00a0Go';
// Pourquoi cette formule est trop petite pour l'entreprise. Rien ne s'efface tout seul : c'est à l'artisan de faire de la place d'abord.
export type Used={users:number;storage:number};
export function shortage(plan:PlanId,chosen:Extras,used:Used,current:Offers=offers){
 const {users,storage}=limitsOf(plan,chosen,current),name=plans[plan].name;
 if(used.users>users)return 'Ton équipe compte '+used.users+' personnes, et la formule '+name+' en prévoit '+users+'. Retire d’abord des accès.';
 return used.storage>storage*giga?'Tes fichiers prennent '+size(used.storage)+', et la formule '+name+' en prévoit '+storage+'\u00a0Go. Efface d’abord des fichiers.':'';
}
export const priceText=(price:number,cycle:Cycle)=>euros(price)+' HT par '+(cycle==='year'?'an':'mois');
