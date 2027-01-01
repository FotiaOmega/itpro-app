import {z} from './zod';
import {check,choice,date,hidden,lines,long,link,mail,money,number,phone,text,time,type Field} from './shapes';
import {mm} from './fixings';
import type {FeatureId} from './plans';
import {specsSchema} from './specs';
import {asksProblem,plainWords} from './templates';
import type {ModuleId} from './trades';

// Les fiches simples des modules. Les fiches d'origine (client, travail, devis, dépense, matériel, rappel) sont dans « model.ts ».
// Pour en ajouter une : la décrire ici, l'inscrire dans « kinds » après celles dont elle dépend, et écrire son aide dans « helpKinds.ts ».
type Fields=Record<string,Field>;
type Shape<F extends Fields>={[N in keyof F]:F[N] extends Field<infer S>?S:never};
type Values<F extends Fields>={[N in keyof F]:z.infer<Shape<F>[N]>};
type Base={id:string;rev:number};
// Qui la lit et l'écrit. « all » : toute l'équipe. « office » : le gérant et le bureau. « shown » : toute l'équipe la lit, le bureau l'écrit. « mine » : chacun les siennes, le bureau toutes. « owner » : l'administrateur seul.
export type Access='all'|'mine'|'office'|'shown'|'owner';
type Info<F extends Fields>={
 // Les mots de cette fiche : « affaire », « l’affaire », « de l’affaire », « affaires ». « e » : elle est au féminin.
 one:string;the:string;of:string;many:string;e:''|'e';
 module:ModuleId|null;feature:FeatureId;access:Access;fields:F;
 // Ce que le comptable n'a pas à lire : le suivi commercial et la préparation des chantiers.
 apart?:true;
 title:(row:Values<F>&Base)=>string;sub?:(row:Values<F>&Base)=>string;
 order:(a:Values<F>&Base,b:Values<F>&Base)=>number;
 // Le champ qui désigne la fiche dont elle dépend, quand ce n'est pas « clientId ». Tant qu'elle existe, l'autre ne s'efface pas.
 parent?:[keyof F&string,string];
 // Elle part avec la fiche dont elle dépend : elle ne parle que d'elle, et rien n'oblige à la garder.
 fades?:boolean;
 // Une ligne d'historique : elle s'ajoute et ne se corrige pas.
 fixed?:boolean;
 // Une fois écrite, seules ces cases changent encore. La base compare les autres (« db/queries.ts »).
 settles?:(keyof F&string)[];
 // Ses montants comptent dans les finances (« spending.ts ») : un module coupé ne change pas un bilan.
 counts?:boolean;
 // Ce que les cases ne peuvent pas dire une par une. Rend la phrase à afficher, ou un texte vide.
 check?:(row:Values<F>&Base)=>string;
};
const base=z.object({id:z.string().guid(),rev:z.number().int().min(0).max(2147483646)});
function kind<const K extends string,F extends Fields>(id:K,info:Info<F>){
 const shape=Object.fromEntries(Object.entries(info.fields).map(([name,{schema}])=>[name,schema])) as Shape<F>;
 return {...info,id,schema:z.object({...base.shape,kind:z.literal(id),...shape}).strict()};
}
// Les minutes entre deux heures. Une fin plus petite que le début passe minuit.
export const minutesBetween=(start:string,end:string)=>{const at=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3));return (at(end)-at(start)+1440)%1440};
const byDate=(a:{date:string},b:{date:string})=>b.date.localeCompare(a.date);

export const ways={appel:'Appel',sms:'SMS',mail:'E-mail',visite:'Visite',note:'Note'} as const;
const deal=kind('deal',{
 one:'affaire',the:'l’affaire',of:'de l’affaire',many:'affaires',e:'e',module:'pipeline',feature:'crm',access:'office',apart:true,fades:true,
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
 one:'échange',the:'l’échange',of:'de l’échange',many:'échanges',e:'',module:'pipeline',feature:'crm',access:'all',apart:true,fades:true,
 fields:{
  clientId:link('Client','person',{must:true}),way:choice('Comment',ways),date:date('Date',{must:true,half:true}),time:time('Heure',{half:true}),
  notes:long('Ce qui s’est dit',2000,{must:true,hint:'Ex. Il rappelle lundi, il veut un devis avant la fin du mois'})
 },
 title:r=>ways[r.way],sub:r=>r.notes,order:(a,b)=>(b.date+b.time).localeCompare(a.date+a.time)
});

const named=(a:{label:string},b:{label:string})=>a.label.localeCompare(b.label,'fr');
// Le stock. Une quantité n'est jamais écrite : elle est la somme des mouvements (« stock.ts »).
const supplier=kind('supplier',{
 one:'fournisseur',the:'le fournisseur',of:'du fournisseur',many:'fournisseurs',e:'',module:'stock',feature:'stock',access:'shown',
 fields:{label:text('Nom',120,{must:true,hint:'Ex. Négoce du Rhin'}),contact:text('Ton contact',120),phone:phone('Téléphone',{half:true}),mail:mail('E-mail',{half:true}),account:text('Ton numéro de client',60),notes:long('Notes',1000)},
 title:r=>r.label,sub:r=>[r.contact,r.phone].filter(Boolean).join(' · '),order:named
});
const spot=kind('spot',{
 one:'lieu',the:'le lieu',of:'du lieu',many:'lieux de stock',e:'',module:'stock',feature:'stock',access:'shown',
 fields:{label:text('Nom',60,{must:true,hint:'Ex. Camion blanc'}),notes:long('Notes',500)},title:r=>r.label,order:named
});
export const units={u:'pièce',m:'m',m2:'m²',m3:'m³',kg:'kg',l:'litre',boite:'boîte',lot:'lot'} as const;
const item=kind('item',{
 one:'article',the:'l’article',of:'de l’article',many:'articles',e:'',module:'stock',feature:'stock',access:'shown',
 fields:{
  label:text('Nom',120,{must:true,hint:'Ex. Mitigeur de lavabo'}),ref:text('Référence',60,{half:true}),code:text('Code-barres',60,{half:true}),
  supplierId:link('Fournisseur habituel','supplier'),unit:choice('Unité',units),
  buy:money('Prix d’achat (€)',{half:true,secret:true}),sell:money('Prix de vente (€)',{half:true,secret:true}),
  low:number('Prévenir à moins de',0,99999,{half:true}),target:number('Quantité souhaitée',0,99999,{half:true}),notes:long('Notes',1000)
 },
 title:r=>r.label,sub:r=>r.ref,order:named,
 check:r=>r.target&&r.target<r.low?'La quantité souhaitée est plus petite que le seuil.':''
});
// Ce qui entre ou sort. Le signe vient du motif : une quantité écrite est toujours positive.
export const reasons={achat:'Achat reçu',pose:'Posé chez un client',retour:'Retour en stock',perte:'Perdu ou abîmé',plus:'Correction en plus',moins:'Correction en moins',arrive:'Arrivé d’un autre lieu',part:'Parti vers un autre lieu'} as const;
const move=kind('move',{
 one:'mouvement',the:'le mouvement',of:'du mouvement',many:'mouvements de stock',e:'',module:'stock',feature:'stock',access:'all',fixed:true,parent:['itemId','item'],
 fields:{
  itemId:link('Article','item',{must:true}),why:choice('Motif',reasons),qty:number('Quantité',.01,99999,{must:true,half:true}),date:date('Date',{must:true,half:true}),
  spotId:link('Lieu','spot'),visitId:link('Pour quel travail','visit'),cost:money('Prix payé à l’unité (€)',{secret:true}),notes:long('Notes',500)
 },
 title:r=>reasons[r.why],sub:r=>r.notes,order:(a,b)=>b.date.localeCompare(a.date)
});
export const orderStates={brouillon:'À envoyer',envoyee:'Envoyée',recue:'Reçue',annulee:'Annulée'} as const;
const order=kind('order',{
 one:'commande',the:'la commande',of:'de la commande',many:'commandes',e:'e',module:'stock',feature:'stock',access:'office',
 fields:{supplierId:link('Fournisseur','supplier'),date:date('Date',{must:true,half:true}),due:date('Livraison prévue le',{half:true}),state:choice('État',orderStates,{silent:true}),
  lines:lines('Ce que tu commandes',{must:true,priced:true}),notes:long('Notes pour toi',1000)},
 title:r=>r.lines.map(l=>l.label).slice(0,3).join(', ')+(r.lines.length>3?'…':''),order:(a,b)=>b.date.localeCompare(a.date)
});
// Le matériel prévu pour un travail, et ce qui a été coché dans le camion un matin donné.
const kit=kind('kit',{
 one:'liste à emporter',the:'la liste à emporter',of:'de la liste à emporter',many:'listes à emporter',e:'e',module:'loading',feature:'loading',access:'all',apart:true,fades:true,parent:['visitId','visit'],
 fields:{visitId:link('Pour quel travail','visit',{must:true}),lines:lines('Ce qu’il faut emporter',{must:true}),used:date('Validé le',{silent:true})},
 title:r=>r.lines.map(l=>l.label).slice(0,3).join(', ')+(r.lines.length>3?'…':''),order:()=>0
});
const load=kind('load',{
 one:'chargement',the:'le chargement',of:'du chargement',many:'chargements',e:'',module:'loading',feature:'loading',access:'all',apart:true,
 fields:{date:date('Jour',{must:true}),done:hidden('Déjà dans le camion',z.array(z.string().max(120)).max(400),[])},
 title:r=>r.date,order:(a,b)=>b.date.localeCompare(a.date)
});

// Les fiches que l'artisan s'invente (« templates.ts »), ce qu'il veut vérifier avant un travail, et ses pièces repérées par leur entraxe (« fixings.ts »).
// Aucune ne parle d'un client : toute l'équipe s'en sert, le bureau les écrit.
const spots={onsite:'Sur place',remote:'À distance',workshop:'Dans tes locaux'} as const;
const template=kind('template',{
 one:'modèle',the:'le modèle',of:'du modèle',many:'modèles',e:'',module:'templates',feature:'templates',access:'shown',apart:true,
 fields:{
  label:text('Nom du modèle',60,{must:true,hint:'Ex. Réception de matériel'}),asks:long('Ce que tu veux noter, une ligne par case',900,{must:true,drawn:true,hint:'Ex. État\nAccessoires\nCocher\u00a0: bon de dépôt remis\nPhoto\u00a0: les dégâts'}),
  minutes:number('Durée prévue',5,1440,{half:true,drawn:true,unit:'minutes'}),place:choice('Lieu',spots,{half:true,drawn:true})
 },
 title:r=>r.label,order:named,check:r=>asksProblem(r.asks)
});
const precheck=kind('precheck',{
 one:'vérification',the:'la vérification',of:'de la vérification',many:'vérifications',e:'e',module:'templates',feature:'templates',access:'shown',apart:true,
 fields:{
  label:text('Consigne',150,{must:true,hint:'Ex. Prendre le bon connecteur'}),topic:text('Mot de l’intitulé',60,{half:true,hint:'Ex. chaudière'}),place:choice('Lieu',{'':'Partout',...spots},{half:true})
 },
 title:r=>r.label,sub:r=>[r.topic&&'«\u00a0'+r.topic+'\u00a0»',r.place&&spots[r.place]].filter(Boolean).join(' · ')||'Avant chaque travail',order:named,
 check:r=>r.topic&&!plainWords(r.topic)?'Écris au moins un mot de l’intitulé, ou laisse la case vide.':''
});
const fixing=kind('fixing',{
 one:'pièce repérée',the:'la pièce repérée',of:'de la pièce repérée',many:'pièces repérées',e:'e',module:'templates',feature:'templates',access:'shown',apart:true,
 fields:{label:text('Nom ou référence',80,{must:true,hint:'Ex. Poignée 128, casier 12'}),gap:number('Écart entre les fixations',0,10000,{unit:'mm'}),notes:long('Notes',500)},
 title:r=>r.label,sub:r=>mm(r.gap),order:named,check:r=>r.gap?'':'Écris l’écart en millimètres, du centre d’une fixation au centre de l’autre.'
});

// L'outillage, et la déclaration d'un vol. Les outils volés sont dans « tools » : leur état change en même temps (« tools.ts »).
export const toolStates={ok:'En service',panne:'En panne',prete:'Prêté',vole:'Volé',vendu:'Vendu ou jeté'} as const;
const tool=kind('tool',{
 one:'outil',the:'l’outil',of:'de l’outil',many:'outils',e:'',module:'tools',feature:'tools',access:'shown',
 fields:{
  label:text('Nom',120,{must:true,hint:'Ex. Perforateur'}),brand:text('Marque et modèle',80,{half:true}),serial:text('Numéro de série',80,{half:true}),
  bought:date('Acheté le',{half:true}),price:money('Prix payé (€)',{half:true,secret:true}),shop:text('Magasin',80,{half:true}),bill:text('Numéro de la facture',60,{half:true}),
  holder:text('Qui l’a, ou où il est',80,{hint:'Ex. Camion blanc'}),state:choice('État',toolStates),warranty:date('Garantie jusqu’au',{half:true}),revision:date('À faire vérifier le',{half:true}),notes:long('Notes',1000)
 },
 title:r=>r.label,sub:r=>[r.brand,r.state==='ok'?r.holder:toolStates[r.state]].filter(Boolean).join(' · '),order:named
});
const theft=kind('theft',{
 one:'vol',the:'la déclaration de vol',of:'du vol',many:'vols déclarés',e:'',module:'tools',feature:'tools',access:'office',
 fields:{
  date:date('Jour où tu l’as découvert',{must:true,half:true}),time:time('Heure',{half:true}),place:text('Lieu',200,{must:true}),story:long('Ce qui s’est passé',2000,{must:true}),
  forced:check('Il y a des traces d’effraction'),complaint:text('Numéro de la plainte',60,{half:true}),police:text('Police ou gendarmerie',120,{half:true}),
  insurer:text('Assureur',120,{half:true}),contract:text('Numéro du contrat',60,{half:true}),tools:hidden('Outils volés',z.array(z.string().guid()).max(200),[])
 },
 title:r=>r.place,sub:r=>r.date.split('-').reverse().join('/'),order:byDate
});
// Les véhicules de l'entreprise. Leurs échéances se calculent (« fleet.ts »).
export const vehicleTypes={utilitaire:'Camionnette',voiture:'Voiture',remorque:'Remorque',autre:'Autre'} as const;
const vehicle=kind('vehicle',{
 one:'véhicule',the:'le véhicule',of:'du véhicule',many:'véhicules',e:'',module:'vehicles',feature:'vehicles',access:'shown',counts:true,
 fields:{
  label:text('Nom',60,{must:true,hint:'Ex. Camion blanc'}),plate:text('Immatriculation',20,{half:true}),type:choice('Type',vehicleTypes,{half:true}),first:date('Première mise en circulation'),
  checked:date('Dernier contrôle technique',{half:true}),air:date('Dernier contrôle pollution',{half:true}),service:date('Prochain entretien le',{half:true}),serviceKm:number('Prochain entretien à',0,2000000,{half:true,unit:'km'}),
  insured:date('Assurance jusqu’au',{half:true}),insurer:text('Assureur',120,{half:true}),contract:text('Numéro du contrat',60,{half:true}),sold:date('Vendu le',{half:true}),notes:long('Notes',1000)
 },
 title:r=>r.label,sub:r=>r.plate,order:named
});
export const driveTypes={carburant:'Carburant',peage:'Péage',entretien:'Entretien ou réparation',pneus:'Pneus',assurance:'Assurance',autre:'Autre',releve:'Relevé du compteur',trajet:'Trajet pour un travail'} as const;
const drive=kind('drive',{
 one:'ticket',the:'le ticket',of:'du ticket',many:'tickets de véhicules',e:'',module:'vehicles',feature:'vehicles',access:'all',parent:['vehicleId','vehicle'],counts:true,
 fields:{vehicleId:link('Véhicule','vehicle',{must:true}),type:choice('Ce que c’est',driveTypes,{half:true}),date:date('Date',{must:true,half:true}),amount:money('Montant (€)',{half:true}),liters:number('Quantité',0,2000,{half:true,unit:'litres'}),km:number('Compteur',0,2000000,{half:true,unit:'km'}),distance:number('Distance',0,20000,{half:true,unit:'km'}),visitId:link('Pour quel travail','visit'),notes:text('Note',160)},
 title:r=>driveTypes[r.type],sub:r=>r.notes,order:byDate,
 check:r=>r.type==='releve'?r.km?'':'Écris les kilomètres du compteur.':r.type==='trajet'?r.distance?'':'Écris la distance du trajet.':r.amount?'':'Écris le montant du ticket.'
});

// Le temps passé sur un travail. Un chrono en cours n'a pas d'heure de fin (« profit.ts »).
const stint=kind('stint',{
 one:'pointage',the:'le pointage',of:'du pointage',many:'pointages',e:'',module:'profit',feature:'profit',access:'mine',parent:['visitId','visit'],fades:true,
 fields:{
  visitId:link('Travail','visit',{must:true}),date:date('Date',{must:true}),start:time('Début',{must:true,half:true}),end:time('Fin',{half:true}),notes:text('Note',160),
  // La personne qui a travaillé. Vide : l'artisan seul, avant d'avoir une équipe.
  who:text('Qui',60,{silent:true})
 },
 title:r=>r.end?r.start+' à '+r.end:'Depuis '+r.start,sub:r=>r.notes,order:(a,b)=>(b.date+b.start).localeCompare(a.date+a.start),
 check:r=>!r.end?'':r.end===r.start?'L’heure de fin doit suivre l’heure de début.':minutesBetween(r.start,r.end)>960?'Plus de seize heures d’affilée\u00a0: vérifie les deux heures.':''
});

// Ce qui revient : un contrat avec un client, ou une charge de l'entreprise. « on » garde le jour du mois d'origine : le 31 reste le 31 (« recurring.ts »).
export const rhythms={m1:'Tous les mois',m3:'Tous les trois mois',m6:'Tous les six mois',y1:'Tous les ans'} as const;
const turn=()=>number('Jour du mois',0,31,{silent:true});
const contract=kind('contract',{
 one:'contrat',the:'le contrat',of:'du contrat',many:'contrats',e:'',module:'contracts',feature:'contracts',access:'office',
 fields:{
  clientId:link('Client','person',{must:true}),label:text('Objet du contrat',120,{must:true,hint:'Ex. Entretien de la chaudière'}),
  every:choice('Rythme',rhythms,{half:true}),next:date('Prochain passage',{must:true,half:true}),amount:money('Prix à chaque passage (€)',{half:true}),minutes:number('Durée prévue',5,1440,{half:true,unit:'minutes'}),
  start:date('Début du contrat',{half:true}),term:date('Fin de la période en cours',{half:true}),renew:check('Il se renouvelle tout seul'),notice:number('Préavis pour l’arrêter',0,365,{unit:'jours'}),
  closed:date('Arrêté le'),notes:long('Notes',1500),
  told:date('Client prévenu le',{silent:true}),on:turn(),last:hidden('Dernier travail créé',z.union([z.literal(''),z.string().guid()]),'')
 },
 title:r=>r.label,sub:r=>r.closed?'Arrêté':rhythms[r.every],order:(a,b)=>a.next.localeCompare(b.next),
 check:r=>r.renew&&!r.term?'Écris la fin de la période\u00a0: elle sert à prévenir ton client avant le renouvellement.':''
});
const charge=kind('charge',{
 one:'charge fixe',the:'la charge fixe',of:'de la charge',many:'charges fixes',e:'e',module:'profit',feature:'profit',access:'office',
 fields:{
  label:text('Nom',120,{must:true,hint:'Ex. Loyer du local'}),amount:money('Montant (€)',{must:true,half:true,min:1}),every:choice('Rythme',rhythms,{half:true}),
  next:date('Prochaine échéance',{must:true,half:true}),category:choice('Catégorie',{Matériel:'Matériel',Déplacement:'Déplacement',Logiciel:'Logiciel',Assurance:'Assurance',Communication:'Communication',Autre:'Autre'},{half:true}),
  closed:date('Arrêtée le'),on:turn()
 },
 title:r=>r.label,sub:r=>r.closed?'Arrêtée':rhythms[r.every],order:(a,b)=>a.next.localeCompare(b.next)
});

// L'équipe. Une absence se demande, le bureau répond. Aucun motif médical : « Autre absence » suffit, le reste se dit de vive voix.
export const leaves={'':'Non précisé',conges:'Congés',recup:'Récupération',formation:'Formation',autre:'Autre absence'} as const;
export const answers={demande:'Demandée',ok:'Accordée',non:'Refusée'} as const;
const leave=kind('leave',{
 one:'absence',the:'l’absence',of:'de l’absence',many:'absences',e:'e',module:'team',feature:'team',access:'all',
 fields:{from:date('Du',{must:true,half:true}),to:date('Au',{must:true,half:true}),why:choice('Pourquoi',leaves),who:text('Qui',60,{silent:true}),state:choice('Réponse',answers,{silent:true})},
 title:r=>r.why?leaves[r.why]:'Absence',sub:r=>answers[r.state],order:(a,b)=>b.from.localeCompare(a.from),
 check:r=>r.to<r.from?'Le dernier jour vient après le premier.':''
});
// Un message à l'équipe, ou sous un travail. Le serveur écrit son auteur et son heure. Il ne se corrige pas : une erreur se dit dans un autre message.
const post=kind('post',{
 one:'message',the:'le message',of:'du message',many:'messages',e:'',module:'team',feature:'team',access:'all',parent:['visitId','visit'],fades:true,fixed:true,
 fields:{visitId:link('Travail concerné','visit',{silent:true}),text:long('Message',1000,{must:true}),who:text('Qui',60,{silent:true}),at:text('Envoyé le',30,{silent:true})},
 title:r=>r.text,order:(a,b)=>b.at.localeCompare(a.at)
});

// Ce qu'un client écrit depuis son espace, et ce que l'artisan lui répond. Le serveur écrit lui-même ce qui vient du client, avec l'heure : ensuite, seul « traitée » change.
// Aucun module : une demande reçue se voit toujours, même si l'espace client est coupé depuis.
export const abouts={message:'Message',rdv:'Demande de rendez-vous',retractation:'Rétractation',accord:'Devis signé',refus:'Devis refusé',besoin:'Nouvelle demande',document:'Document déposé'} as const;
// Par où une nouvelle demande est arrivée. Vide : l'espace client, où l'on sait déjà qui écrit.
export const vias={'':'Son espace',site:'Ton site',carte:'Ta carte de visite',parrain:'Un parrainage',confrere:'Un confrère',logiciel:'Un autre logiciel',appel:'Ta secrétaire téléphonique'} as const;
export const parts={'':'Peu importe',am:'Le matin',pm:'L’après-midi'} as const;
const ask=kind('ask',{
 one:'demande',the:'la demande',of:'de la demande',many:'demandes',e:'e',module:null,feature:'core',access:'office',apart:true,fades:true,settles:['done'],
 fields:{
  clientId:link('Client','person',{must:true}),about:choice('Objet',abouts,{silent:true}),from:choice('De',{client:'Le client',nous:'Toi'},{silent:true}),
  text:long('Message',2000),date:date('Reçue le',{must:true,half:true}),time:time('Heure',{half:true}),
  wish:date('Jour souhaité',{half:true}),part:choice('Moment',parts,{half:true}),done:date('Traitée le'),
  // Le devis dont elle parle. « at » : l'heure du serveur. « restored » : revenue d'une sauvegarde, le serveur n'était alors pas là pour la recevoir.
  quoteId:hidden('Devis',z.union([z.literal(''),z.string().guid()]),''),at:text('Écrite le',30,{silent:true}),who:text('Qui',60,{silent:true}),restored:text('Restaurée le',30,{silent:true}),
  // Une demande venue du public. « contact » : ce que la personne a écrit d'elle, car rien ne prouve qui elle est. « hour » et « minutes » : le créneau demandé.
  via:choice('Arrivée par',vias,{silent:true}),contact:text('Coordonnées données',300,{silent:true}),urgent:check('Urgent',{silent:true}),wait:check('Sur la liste d’attente',{silent:true}),
  hour:time('Créneau demandé',{silent:true}),minutes:number('Durée du créneau',0,1440,{silent:true}),sponsorId:hidden('Parrain',z.union([z.literal(''),z.string().guid()]),''),shots:hidden('Photos',z.array(z.string().guid()).max(4),[])
 },
 title:r=>abouts[r.about],sub:r=>r.text,order:(a,b)=>b.at.localeCompare(a.at)
});
// Des nouvelles du chantier pour le client : un mot, et des photos de ce travail. Elles se lisent dans son espace.
const feed=kind('feed',{
 one:'nouvelle',the:'la nouvelle',of:'de la nouvelle',many:'nouvelles',e:'e',module:'portal',feature:'portal',access:'all',parent:['visitId','visit'],fades:true,
 fields:{
  visitId:link('Chantier','visit',{must:true}),date:date('Jour',{must:true,half:true}),text:long('Où en est le chantier',800,{must:true,hint:'Ex. La dalle est coulée, elle sèche jusqu’à jeudi'}),
  // Les photos montrées avec ce mot. Une photo qui n'y est pas reste entre l'artisan et son équipe.
  shots:hidden('Photos',z.array(z.string().guid()).max(6),[])
 },
 title:r=>r.text,order:(a,b)=>b.date.localeCompare(a.date)
});

// L'avis d'un client, après un travail terminé. Il l'écrit lui-même avec un lien personnel, et le serveur le date. L'artisan y répond, ou le retire pour un motif de cette liste : son auteur en est prévenu.
export const motives={'':'En ligne',injure:'Propos injurieux ou menaçants',perso:'Données personnelles de quelqu’un',hors:'Ne parle pas du travail',faux:'Son auteur n’est pas le client',auteur:'Son auteur l’a demandé'} as const;
// Un avis donné par un client ne s'efface pas d'une fiche : il se retire avec un motif. Celui d'une sauvegarde ne prouve rien, il peut partir.
export const erasable=(row:{kind:string;restored?:string})=>row.kind!=='review'&&row.kind!=='online'||!!row.restored;
const review=kind('review',{
 one:'avis',the:'l’avis',of:'de l’avis',many:'avis de clients',e:'',module:null,feature:'site',access:'shown',apart:true,fades:true,settles:['reply'],
 fields:{
  clientId:link('Client','person',{must:true}),visitId:hidden('Travail',z.union([z.literal(''),z.string().guid()]),''),stars:number('Note sur 5',1,5,{silent:true}),text:long('Avis',1500,{silent:true}),name:text('Nom affiché',60,{silent:true}),
  date:date('Travail terminé le',{silent:true}),at:text('Publié le',30,{silent:true}),edited:date('Modifié le',{silent:true}),reply:long('Ta réponse',800,{silent:true}),motive:choice('Retiré',motives,{silent:true}),removed:date('Retiré le',{silent:true}),restored:text('Repris le',30,{silent:true})
 },
 title:r=>r.stars+' sur 5 · '+r.name,sub:r=>r.text,order:(a,b)=>b.at.localeCompare(a.at)
});
// L'entraide entre artisans : des confrères de confiance, et les chantiers qu'on leur passe avec l'accord du client.
const mate=kind('mate',{
 one:'confrère',the:'le confrère',of:'du confrère',many:'confrères',e:'',module:'network',feature:'network',access:'shown',apart:true,
 fields:{label:text('Nom',120,{must:true,hint:'Ex. Élec Horizon'}),job:text('Métier',80,{half:true,hint:'Ex. Électricien'}),city:text('Commune',80,{half:true}),phone:phone('Téléphone',{half:true}),mail:mail('E-mail',{half:true}),notes:long('Notes',1000)},
 title:r=>r.label,sub:r=>[r.job,r.city].filter(Boolean).join(' · '),order:named
});
export const relayStates={envoye:'Sans réponse',pris:'Pris par ton confrère',refuse:'Refusé par ton confrère',repris:'Repris par toi'} as const;
const relay=kind('relay',{
 one:'chantier transmis',the:'le chantier transmis',of:'du chantier transmis',many:'chantiers transmis',e:'',module:'network',feature:'network',access:'office',apart:true,fades:true,settles:[],
 fields:{
  clientId:link('Client','person',{must:true}),mateId:link('Confrère','mate',{silent:true}),need:long('Ce qu’il lui faut',1000,{must:true}),date:date('Transmis le',{must:true}),
  // Le jour où le client a dit oui. Sans lui, rien ne part : ses coordonnées ne sont pas à l'entreprise.
  agreed:date('Accord du client le',{silent:true}),state:choice('Où ça en est',relayStates,{silent:true}),answered:date('Réponse le',{silent:true}),shots:hidden('Photos',z.array(z.string().guid()).max(4),[])
 },
 title:r=>relayStates[r.state],sub:r=>r.need,order:byDate
});

// Un document : un papier de l'entreprise avec son échéance, ou celui d'un client ou d'un travail. Son fichier est rangé à part, et le serveur seul en écrit la taille, le type et l'empreinte.
export const cats={decennale:'Assurance décennale',rcpro:'Responsabilité civile professionnelle',kbis:'Kbis ou extrait du registre',rib:'RIB',vigilance:'Attestation de vigilance Urssaf',label:'Label ou qualification',contrat:'Contrat ou accord',plan:'Plan ou schéma',rapport:'Rapport',facture:'Facture ou ticket',photo:'Photo ou vidéo',courrier:'Courrier',dossier:'Dossier de litige',autre:'Autre document'} as const;
const doc=kind('doc',{
 one:'document',the:'le document',of:'du document',many:'documents',e:'',module:'papers',feature:'papers',access:'shown',fades:true,
 fields:{
  label:text('Nom',120,{must:true,hint:'Ex. Attestation décennale 2027'}),cat:choice('Rangement',cats),clientId:link('Client','person',{silent:true}),visitId:hidden('Travail',z.union([z.literal(''),z.string().guid()]),''),
  number:text('Numéro',60,{half:true,hint:'Ex. numéro de contrat'}),until:date('Valable jusqu’au',{half:true}),joined:check('Le joindre à chaque devis'),shown:check('Le montrer au client dans son espace'),notes:long('Notes',500),
  size:hidden('Taille',z.number().int().min(0).max(99_999_999),0),type:hidden('Format',z.enum(['','pdf','jpg','mp4']),''),hash:hidden('Fichier',z.union([z.literal(''),z.string().regex(/^[0-9a-f]{64}$/)]),''),
  from:hidden('Déposé par',z.enum(['nous','client']),'nous'),at:hidden('Déposé le',z.union([z.literal(''),z.string().datetime()]),'')
 },
 title:r=>r.label,sub:r=>[cats[r.cat],r.until&&'jusqu’au '+r.until.split('-').reverse().join('/')].filter(Boolean).join(' · '),order:(a,b)=>b.at.localeCompare(a.at)||a.label.localeCompare(b.label,'fr'),
 check:r=>r.joined&&r.clientId?'Seul un papier de ton entreprise se joint aux devis.':r.shown&&r.cat==='dossier'?'Un dossier de litige ne se montre pas au client.':r.shown&&!r.clientId?'Choisis d’abord le client à qui le montrer.':''
});
// Les cases d'un document que le serveur écrit seul.
export const serverOnly:Partial<Record<string,readonly string[]>>={doc:['size','type','hash','from','at'],dispute:['lre','consent']};
// Ce qu'un technicien ne lit pas, même sur ses travaux : ces papiers portent des prix.
export const confidential:readonly string[]=['contrat','facture','dossier'];

// Un litige : le dossier d'un travail que le client conteste ou ne paie pas. Les faits se lisent dans les autres fiches, celle-ci garde ce que l'artisan en fait.
// Arwetowa rassemble des preuves et propose des courriers types. Il ne donne aucun conseil juridique : c'est le métier des avocats (loi du 31 décembre 1971).
export const counselJobs={avocat:'Avocat',commissaire:'Commissaire de justice',conciliateur:'Conciliateur de justice',autre:'Autre contact'} as const;
const counsel=kind('counsel',{
 one:'contact juridique',the:'le contact',of:'du contact',many:'avocats et commissaires de justice',e:'',module:'disputes',feature:'dispute',access:'office',apart:true,
 fields:{label:text('Nom ou cabinet',120,{must:true}),job:choice('Métier',counselJobs,{half:true}),dept:text('Département',3,{half:true,hint:'Ex. 68'}),city:text('Commune',80,{half:true}),phone:phone('Téléphone',{half:true}),mail:mail('E-mail'),notes:long('Notes',1000,{hint:'Ex. Droit de la construction, premier rendez-vous à 90\u00a0€'})},
 title:r=>r.label,sub:r=>[counselJobs[r.job],[r.city,r.dept&&'('+r.dept+')'].filter(Boolean).join(' ')].filter(Boolean).join(' · '),order:named,
 check:r=>r.dept&&!/^(0[1-9]|[13-8]\d|2[1-9AB]|9[0-5]|97[1-8]|98[678])$/.test(r.dept)?'Écris le numéro du département, par exemple 68 ou 2A.':''
});
export const disputeStates={ouvert:'Ouvert',lettre:'Mise en demeure envoyée',transmis:'Transmis à un professionnel',fini:'Réglé'} as const;
const dispute=kind('dispute',{
 one:'litige',the:'le litige',of:'du litige',many:'litiges',e:'',module:'disputes',feature:'dispute',access:'office',apart:true,fades:true,
 fields:{
  clientId:link('Client','person',{must:true,silent:true}),visitId:link('Travail','visit',{must:true,silent:true}),date:date('Ouvert le',{must:true,silent:true}),
  story:long('Ce qui s’est passé, avec tes mots',4000,{hint:'Ex. Il refuse de payer le reste. Il dit que le joint fuit, je suis revenu le vérifier le 22 juin.'}),state:choice('Où ça en est',disputeStates,{later:true}),
  sent:date('Mise en demeure envoyée le',{half:true,later:true}),tracking:text('Numéro du recommandé',40,{half:true,later:true}),received:date('Reçue par le client le',{half:true,later:true}),passed:date('Dossier transmis le',{half:true,later:true}),
  counselId:link('Avocat ou commissaire de justice','counsel',{later:true}),
  // Les échanges et les photos que l'artisan écarte : ils ne parlent pas de ce litige.
  skip:hidden('Pièces écartées',z.array(z.string().guid()).max(200),[]),
  // Écrits par le serveur seul : le numéro de la lettre électronique chez le prestataire, et le jour où un particulier a accepté d'en recevoir.
  lre:text('Recommandé électronique',60,{silent:true}),consent:date('Accord pour un recommandé par e-mail',{silent:true})
 },
 title:r=>r.state==='ouvert'?'Litige ouvert':r.state==='fini'?'Litige réglé':disputeStates[r.state],sub:r=>r.story,order:byDate,
 check:r=>r.received&&r.sent&&r.received<r.sent?'La lettre ne peut pas être reçue avant son envoi.':''
});

// Dans l'ordre d'une restauration : une fiche vient après celles dont elle dépend.
// Un travail confié à un confrère, avec un lien. Le serveur écrit son état, ses photos et son compte rendu : d'ici, rien ne se corrige. Aucun prix n'y entre.
export const errandStates={envoye:'Sans réponse',pris:'Accepté par ton confrère',refuse:'Refusé par ton confrère',rendu:'Travail rendu',coupe:'Lien coupé'} as const;
const several=(most:number)=>z.array(z.string().guid()).max(most);
const errand=kind('errand',{
 one:'travail confié',the:'le travail confié',of:'du travail confié',many:'travaux confiés',e:'',module:'network',feature:'mission',access:'office',apart:true,parent:['visitId','visit'],fades:true,settles:[],
 fields:{
  visitId:link('Travail','visit',{must:true}),mateId:link('Confrère','mate',{silent:true}),what:long('Ce qu’il doit faire',2000,{must:true}),date:date('Confié le',{must:true}),
  state:choice('Où ça en est',errandStates,{silent:true}),answered:date('Réponse le',{silent:true}),done:date('Rendu le',{silent:true}),report:long('Son compte rendu',2000,{silent:true}),
  contact:check('Avec le nom et le téléphone du client',{silent:true}),
  things:hidden('Matériel',z.array(z.object({label:z.string().trim().min(1).max(160),qty:z.number().min(0).max(99999),unit:z.enum(Object.keys(units) as [keyof typeof units])}).strict()).max(60),[]),
  shots:hidden('Photos données',several(12),[]),docs:hidden('Documents donnés',several(10),[]),sent:hidden('Photos reçues',several(24),[])
 },
 title:r=>errandStates[r.state],sub:r=>r.what,order:byDate
});
// La prise en charge d'un véhicule, d'un appareil ou d'un animal : ce que le client demande, dans quel état il le laisse, combien et pour quand. Un garage l'appelle « ordre de réparation » (« intake.ts »).
// Le client signe ce papier. Ensuite, seule la restitution s'y ajoute.
export const usedParts={'':'Pas demandé',oui:'Il les accepte',non:'Il veut des pièces neuves',sans:'Aucune pièce à changer'} as const;
export const oldParts={'':'Pas demandé',rendre:'Il veut les récupérer',laisser:'Il te les laisse'} as const;
const inked=(label:string)=>hidden(label,z.string().max(22000).regex(/^[ML0-9 ,]*$/),'');
const intake=kind('intake',{
 one:'prise en charge',the:'la prise en charge',of:'de la prise en charge',many:'prises en charge',e:'e',module:'devices',feature:'core',access:'all',parent:['visitId','visit'],fades:true,settles:['back','taken','receipt'],
 fields:{
  visitId:link('Travail','visit',{must:true,silent:true}),object:text('Ce qui est confié',200,{must:true,silent:true}),date:date('Reçu le',{must:true,silent:true}),time:time('Heure',{must:true,silent:true}),
  asked:long('Ce qu’il demande',2000,{must:true}),state:long('État à l’arrivée',2000),
  marks:hidden('À signaler à l’arrivée',z.array(z.object({zone:z.string().trim().min(1).max(40),harm:z.string().trim().min(1).max(40),note:z.string().trim().max(80)}).strict()).max(40),[]),
  left:text('Ce qu’il laisse avec',300),price:money('Coût estimé TTC (€)',{half:true,secret:true}),ready:date('Prêt le',{half:true}),
  used:choice('Pièces d’occasion ou reconditionnées',usedParts,{half:true}),old:choice('Pièces remplacées',oldParts,{half:true}),
  specs:hidden('Relevés à l’arrivée',specsSchema,{}),taker:text('Reçu par',120,{silent:true}),signer:text('Signé par',120,{silent:true}),signature:inked('Signature'),at:text('Enregistré le',30,{silent:true}),
  back:date('Rendu le',{silent:true}),taken:text('Rendu à',120,{silent:true}),receipt:inked('Signature au retour')
 },
 title:r=>r.asked.split('\n')[0],sub:r=>r.back?'Rendu le '+r.back.split('-').reverse().join('/'):r.ready?'Prêt le '+r.ready.split('-').reverse().join('/'):'',order:(a,b)=>(b.date+b.time).localeCompare(a.date+a.time),
 check:r=>r.signature&&!r.signer?'Écris le nom de la personne qui signe.':r.receipt&&!r.back?'Écris le jour où il est rendu.':r.back&&r.back<r.date?'Il ne peut pas être rendu avant d’avoir été reçu.':''
});
// Un ticket : ce qu'un client signale, jusqu'à ce que ce soit réglé (« ticket.ts »). Le travail qui en vient, le jour et la solution s'écrivent depuis sa fiche.
export const urgencies={normal:'Normal',urgent:'Urgent',bloquant:'Bloque ton client'} as const;
export const ticketStates={ouvert:'À prendre',encours:'En cours',client:'Attend ton client',piece:'Attend une pièce',regle:'Réglé'} as const;
export const calls={telephone:'Téléphone',message:'E-mail ou SMS',place:'Sur place',espace:'Espace client'} as const;
const ticket=kind('ticket',{
 one:'ticket SAV',the:'le ticket SAV',of:'du ticket SAV',many:'tickets SAV',e:'',module:'support',feature:'support',access:'all',apart:true,fades:true,
 fields:{
  clientId:link('Client','person',{must:true}),deviceId:link('Matériel concerné','device'),label:text('Ce qui ne va pas',120,{must:true,hint:'Ex. L’imprimante ne répond plus'}),
  details:long('Détails',2000,{hint:'Ex. Depuis quand, message affiché, ce qui a déjà été essayé'}),urgency:choice('Urgence',urgencies,{half:true}),from:choice('Arrivé par',calls,{half:true}),
  date:date('Signalé le',{must:true,half:true}),time:time('Heure',{half:true}),due:date('Promis pour le'),
  state:choice('Où ça en est',ticketStates,{silent:true}),solution:long('Ce qui l’a réglé',2000,{later:true}),closed:date('Réglé le',{silent:true}),visitId:link('Travail','visit',{silent:true})
 },
 title:r=>r.label,sub:r=>ticketStates[r.state],order:(a,b)=>(b.date+b.time).localeCompare(a.date+a.time),
 check:r=>(r.state==='regle')!==!!r.closed?'Un ticket réglé porte le jour où il l’a été.':r.closed&&r.closed<r.date?'Un ticket ne peut pas être réglé avant d’avoir été signalé.':''
});
// Un paiement en ligne. Le serveur écrit seul toute la fiche : ce que le client doit, ce que le prestataire répond, et la ligne du journal qui en vient.
// « apart » : l'argent est arrivé, mais le journal n'a pas pu le noter tout seul (déjà réglé, montant différent).
export const onlineAbouts={acompte:'Acompte',devis:'Devis en entier',facture:'Facture',urgence:'Dépannage urgent'} as const;
export const onlineStates={ouvert:'Page de paiement ouverte',paye:'Payé en ligne',bloque:'Somme bloquée sur sa carte',libere:'Somme libérée',refuse:'Paiement refusé',perime:'Page abandonnée',apart:'Reçu, à vérifier'} as const;
const online=kind('online',{
 one:'paiement en ligne',the:'le paiement en ligne',of:'du paiement en ligne',many:'paiements en ligne',e:'',module:null,feature:'online',access:'office',fades:true,settles:[],
 fields:{
  clientId:link('Client','person',{must:true}),about:choice('Pour',onlineAbouts),label:text('Travail',160,{must:true}),doc:text('Document',40,{silent:true}),
  amount:money('Montant demandé (€)'),state:choice('Où ça en est',onlineStates,{silent:true}),got:money('Reçu (€)',{silent:true}),date:date('Page ouverte le',{must:true}),until:date('Bloquée jusqu’au',{silent:true}),
  times:hidden('En combien de fois',z.union([z.literal(1),z.literal(3),z.literal(4)]),1),
  // Le devis ou le travail payé, la ligne du journal, le prestataire et sa référence.
  target:hidden('Fiche payée',z.string().max(36),''),entry:hidden('Ligne du journal',z.number().int().min(0).max(999999999),0),by:hidden('Prestataire',z.enum(['simulation','stripe']),'simulation'),key:hidden('Référence',z.string().max(255),''),at:hidden('Heure',z.string().max(30),''),
  // Reprise d'une sauvegarde : elle se lit encore, mais plus rien ne s'encaisse avec elle.
  restored:hidden('Reprise le',z.string().max(30),'')
 },
 title:r=>onlineStates[r.state],sub:r=>r.label,order:(a,b)=>b.at.localeCompare(a.at)
});
// Un lieu dont un autre paie les travaux : une résidence gérée par un syndic, un logement loué par une agence, une école de la commune.
// Les longueurs tiennent ensemble dans l'adresse d'un devis ou d'une facture.
const estate=kind('estate',{
 one:'lieu',the:'le lieu',of:'du lieu',many:'lieux',e:'',module:'estates',feature:'public',access:'shown',fades:true,
 fields:{
  clientId:link('Client qui paie','person',{must:true}),label:text('Résidence ou bâtiment',100,{must:true,hint:'Ex. Résidence Les Tilleuls'}),lot:text('Bâtiment, étage ou lot',60,{hint:'Ex. Bât. B, 2e étage, lot 14'}),
  street:text('Adresse',100,{must:true}),city:text('Code postal et ville',57,{must:true}),
  contact:text('Personne sur place',100,{half:true,hint:'Ex. Gardien'}),phone:phone('Son téléphone',{half:true}),notes:long('Accès et consignes',600,{hint:'Ex. Clé chez le gardien, stationnement cour B'})
 },
 title:r=>r.label,sub:r=>[r.lot,r.city].filter(Boolean).join(' · '),order:(a,b)=>a.label.localeCompare(b.label,'fr')||a.lot.localeCompare(b.lot,'fr',{numeric:true})
});
// Une facture déposée sur Chorus Pro. L'artisan la dépose lui-même, puis note ce que le site en dit.
export const filingStates={depose:'Déposée',suspendue:'Suspendue',rejetee:'Rejetée',payee:'Mise en paiement'} as const;
const filing=kind('filing',{
 one:'dépôt',the:'le dépôt',of:'du dépôt',many:'dépôts',e:'',module:'estates',feature:'public',access:'office',fades:true,
 fields:{
  clientId:link('Client','person',{must:true}),bill:text('Facture',36,{must:true}),date:date('Déposée le',{must:true,half:true}),state:choice('Où elle en est',filingStates,{half:true}),notes:text('Ce que dit Chorus Pro',300)
 },
 title:r=>r.bill,sub:r=>filingStates[r.state],order:byDate
});
export const kinds={deal,exchange,supplier,spot,item,move,order,kit,load,template,precheck,fixing,tool,theft,vehicle,drive,stint,contract,charge,leave,post,ask,feed,review,mate,relay,doc,counsel,dispute,errand,intake,ticket,online,estate,filing} as const;
export type KindId=keyof typeof kinds;
export const kindIds=Object.keys(kinds) as KindId[];
export type Row<K extends KindId>=z.infer<typeof kinds[K]['schema']>;
export type Extra={[K in KindId]:Row<K>}[KindId];
export type More={[K in KindId]:Row<K>[]};
export const isKind=(kind:string):kind is KindId=>Object.hasOwn(kinds,kind);
// La même description, quand le genre n'est connu qu'à l'exécution.
export type Kind=Omit<Info<Fields>,'title'|'sub'|'order'|'check'|'parent'|'settles'>&{settles?:string[];id:KindId;schema:z.ZodType;title:(row:never)=>string;sub?:(row:never)=>string;order:(a:never,b:never)=>number;check?:(row:never)=>string;parent?:[string,string]};
export const kindOf=(id:KindId)=>kinds[id] as unknown as Kind;
export const titleOf=(row:Extra)=>kindOf(row.kind).title(row as never);
// La seconde ligne d'une fiche. Ici, et pas dans « Records.tsx » : un formulaire de l'ouverture s'en sert, et tirerait avec lui tous les écrans des modules.
export const subOf=(row:Extra)=>kindOf(row.kind).sub?.(row as never)??'';
export const noMore=()=>Object.fromEntries(kindIds.map(id=>[id,[]])) as unknown as More;
// La fiche dont celle-ci dépend : son client, son article, son véhicule.
export function parentOf(row:{kind:string}):{id:string;kind:string}|null{
 const [name,to]=isKind(row.kind)&&kindOf(row.kind).parent||['clientId','person'],id=(row as unknown as Record<string,unknown>)[name];
 return typeof id==='string'&&id?{id,kind:to}:null;
}
export const fading=kindIds.filter(id=>kindOf(id).fades);
export const settling=kindIds.filter(id=>kindOf(id).settles);
// Une fiche neuve, avec la valeur de départ de chaque case.
export function newRow<K extends KindId>(id:K,more:Partial<Row<K>>={}):Row<K>{
 return {id:crypto.randomUUID(),rev:0,kind:id,...Object.fromEntries(Object.entries(kindOf(id).fields).map(([name,{start}])=>[name,start])),...more} as Row<K>;
}
