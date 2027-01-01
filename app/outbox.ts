import {specsText} from './followed';
import {isKind,kindIds,kindOf} from './kinds';
import type {Specs} from './specs';
import {euros,pretty,recordSchema,type Entry,type Quote,type Visit} from './model';
import {quoteTotal} from './quotes';
import type {Trade} from './trades';
import {jobFor,stateNames} from './words';

// Les changements faits sans réseau. Un seul par fiche : les suivants le remplacent, et le serveur ne reçoit que le dernier.
// « base » : la révision que le serveur connaît, 0 pour une fiche nouvelle. « rev » : celle que montre l'écran, plus haute à chaque changement.
// « tried » : ce qui est parti sans réponse, pour le reconnaître s'il est arrivé. « problem » : ce qui le retient, à l'artisan de décider.
export type Op={id:string;kind:Entry['kind'];base:number;rev:number;row:Entry;remove:boolean;at:number;tried:string;problem:string};

const moved='Cette fiche a changé dans une autre fenêtre. Ferme ce formulaire et ouvre-la de nouveau.';
export const elsewhere='Cette fiche a changé sur un autre appareil. Choisis la version à garder.',vanished='Cette fiche n’existe plus dans ton espace. Ton changement ne peut pas partir.',held='Arwetowa n’a pas pu l’enregistrer\u00a0: la fiche est protégée, ou liée à un autre dossier. Regarde-la, puis décide.';

// Le contenu d'une fiche, sans sa révision ni le numéro que la base donne à un devis neuf. Deux fiches au même contenu donnent le même texte.
export function alike(row:Entry):string{
 const {data=row}=recordSchema.safeParse(row),numbered=data.kind==='quote'&&!data.accepted;
 return JSON.stringify(Object.fromEntries(Object.entries(data).filter(([k,v])=>k!=='rev'&&!(numbered&&k==='seq')&&v!==undefined).sort(([a],[b])=>a<b?-1:1)));
}
// Ce que l'écran montre : les fiches du serveur, avec les changements en attente par-dessus.
export function overlay(live:Entry[],ops:Op[]):Entry[]{
 if(!ops.length)return live;
 const mine=new Set(ops.map(o=>o.id));
 return [...live.filter(r=>!mine.has(r.id)),...ops.filter(o=>!o.remove).map(o=>({...o.row,rev:o.rev}))];
}
// Range un changement par-dessus celui qui attend déjà. « op » vide : il n'y a plus rien à envoyer.
export function stash(ops:Op[],live:Entry[],row:Entry,remove:boolean,at:number,tried=''):{op:Op|null;issue?:undefined}|{issue:string}{
 const old=ops.find(o=>o.id===row.id),known=live.find(r=>r.id===row.id)?.rev??0;
 if(row.rev!==(old?.rev??known))return {issue:moved};
 const base=old?.base??known,sent=tried||old?.tried||'';
 if(remove&&!base&&!sent)return {op:null};
 return {op:{id:row.id,kind:row.kind,base,rev:row.rev+1,row,remove,at,tried:sent,problem:''}};
}
// Que faire d'un changement, devant la fiche que le serveur vient de donner ? L'envoyer, ou dire pourquoi non.
export function plan(op:Op,now?:Entry):Entry|'done'|'changed'|'gone'{
 // Une fiche neuve que le serveur n'a pas : son envoi n'est jamais arrivé, elle repart. Un client effacé entre-temps, lui, est refusé par le serveur.
 if(!now)return op.remove?'done':op.base?'gone':{...op.row,rev:0};
 const there=alike(now);
 if(!op.remove&&there===alike(op.row))return 'done';
 return now.rev===op.base||!!op.tried&&there===op.tried?{...op.row,rev:now.rev}:'changed';
}
// Un dossier a besoin de son client, un travail de son devis. Ce qui s'efface part en dernier.
const rank:Entry['kind'][]=['person','device','quote','visit','task','expense',...kindIds];
export const ordered=(ops:Op[])=>[...ops].sort((a,b)=>Number(a.remove)-Number(b.remove)||rank.indexOf(a.kind)-rank.indexOf(b.kind)||a.at-b.at);

// Ce qui engage l'artisan ou son client demande le serveur : son heure, son numéro, sa preuve.
export function refusal(row:Entry,remove:boolean,old?:Entry):string{
 if(remove&&row.kind==='person')return 'Un client ne s’efface qu’avec du réseau\u00a0: c’est définitif, pour tous tes appareils.';
 if(row.kind!=='quote')return '';
 if((old as Quote|undefined)?.accepted)return 'Un devis accepté ne change qu’avec du réseau.';
 return row.accepted?'L’accord d’un client s’enregistre avec du réseau\u00a0: Arwetowa en garde l’heure et la preuve.':'';
}

// Les noms des cases, tels que l'écran les écrit. Ce qui n'a pas de nom simple reste sous « Autres détails ».
const names:Record<string,string>={name:'Nom',plan:'Type de client',phone:'Téléphone',email:'E-mail',street:'Adresse',city:'Ville',notes:'Notes',label:'Intitulé',date:'Date',time:'Heure',minutes:'Durée',state:'Statut',
 price:'Montant',travel:'Trajet',parts:'Pièces',work:'Compte rendu',amount:'Montant',category:'Catégorie',serial:'Numéro de série',status:'Où il est',warranty:'Garantie jusqu’au',maintenance:'Prochain entretien',important:'Important',completed:'Terminé le',until:'Valable jusqu’au',lines:'Total des lignes',refused:'Refusé le',address:'Adresse',
 site:'Adresse du travail',po:'Bon de commande',siret:'SIRET',desk:'Code du service',ordered:'Bon de commande demandé',timing:'Délai',waste:'Déchets',note:'Note pour le client',fee:'Prix du devis',housing:'Logement achevé',early:'Début avant la fin du délai',shared:'Ouvert en ligne le',urgent:'Dépannage urgent',hold:'Somme à bloquer',object:'Ce dont il parle',reverse:'TVA due par le client',specs:'Caractéristiques',seen:'Relevé le',every:'Rythme en mois'};
function said(row:Entry,key:string,trade:Trade):string{
 const value=(row as unknown as Record<string,unknown>)[key],field=isKind(row.kind)?kindOf(row.kind).fields[key]:undefined;
 if(field?.is==='money')return euros(Number(value));
 if(field?.options)return field.options[String(value)]??String(value);
 if(key==='lines')return euros(quoteTotal(row as Quote));
 if(['price','travel','parts','amount'].includes(key))return euros(Number(value));
 if(key==='fee')return value?euros(Number(value)):'Gratuit';
 if(key==='specs')return specsText(value as Specs).join(', ');
 if(key==='minutes')return value+' min';
 if(key==='state')return stateNames(trade)[value as Visit['state']]??String(value);
 if(typeof value==='boolean')return value?'Oui':'Non';
 return /^\d{4}-\d\d-\d\d$/.test(String(value))?pretty(String(value)):String(value??'');
}
// Ce qu'un changement fera, avec les mots du métier : « Client à ajouter », « Intervention à modifier ».
export function actOf({kind,base,remove}:Pick<Op,'kind'|'base'|'remove'>,job:string,follow:string):string{
 const name=isKind(kind)?kindOf(kind).one:{person:'client',device:follow,quote:'devis',visit:job,task:'rappel',expense:'dépense'}[kind];
 return name[0].toUpperCase()+name.slice(1)+(remove?' à supprimer':base?' à modifier':' à ajouter');
}
// Le nom d'une case dans l'historique d'une fiche. Ce qu'elle contient n'y est jamais.
const links:Record<string,string>={who:'Confié à',branch:'Agence',clientId:'Client',place:'Lieu',service:'Prestation',signature:'Signature',signer:'Signataire',quote:'Devis',accepted:'Accord',chased:'Relance',deposit:'Acompte',withdrawal:'Rétractation',address:'Adresse du chantier',family:'Type',visitId:'Travail',tax:'TVA',tags:'Étiquettes',origin:'Origine',prospect:'Client ou prospect',quiet:'Relances',sector:'Ce qu’il est',lang:'Langue',estate:'Lieu enregistré',job:'Travail',device:'Fiche suivie',tongue:'Langue du devis',also:'Traduction'};
export const fieldName=(kind:string,key:string)=>isKind(kind)?kindOf(kind).fields[key]?.label.replace(/ \(€\)$/,'')??'':links[key]??names[key]??'';
export function differences(mine:Entry,theirs:Entry,trade:Trade):{name:string;mine:string;theirs:string}[]{
 const a=mine as unknown as Record<string,unknown>,b=theirs as unknown as Record<string,unknown>,keys=[...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>!['id','rev','kind','seq'].includes(k)&&JSON.stringify(a[k])!==JSON.stringify(b[k]));
 // Le lien vers une autre fiche n'est qu'un numéro : il reste sous « Autres détails ».
 const field=(k:string)=>isKind(mine.kind)?kindOf(mine.kind).fields[k]:undefined,named=(k:string)=>field(k)?(field(k)!.is==='link'?'':field(k)!.label):names[k];
 const shown=keys.filter(k=>named(k)).map(k=>({name:field(k)?named(k):k==='parts'?jobFor(trade).parts:names[k],mine:said(mine,k,trade),theirs:said(theirs,k,trade)})).filter(d=>d.mine!==d.theirs);
 return keys.length>shown.length?[...shown,{name:'Autres détails',mine:'Ta version',theirs:'L’autre version'}]:shown;
}
