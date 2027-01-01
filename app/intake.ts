import {needsKm,notedOn,withReadings} from './followed';
import {euros,pretty,type Device,type Visit} from './model';
import type {Row} from './kinds';
import {trades,type Trade} from './trades';

// La prise en charge : le papier que le client signe quand il laisse sa voiture, son ordinateur ou son chien.
// Il n'est pas obligatoire, mais il évite les discussions : l'administration conseille à l'automobiliste de l'exiger. Le kilométrage, lui, doit y figurer (décret 78-993).
export type Intake=Row<'intake'>;
const animal=(trade:Trade)=>trades[trade].follow?.object===false,vehicle=(trade:Trade)=>trades[trade].follow?.module==='Véhicules';
export const takesIn=(trade:Trade)=>!!trades[trade].follow?.unique;
export const intakeName=(trade:Trade)=>animal(trade)?'Fiche d’accueil':needsKm(trade)||trade==='velo'?'Ordre de réparation':'Bon de prise en charge';
// Où se trouve un dégât déjà là, et ce que c'est. Deux listes à toucher : personne n'écrit longtemps debout dans un atelier.
const cars=['Avant','Arrière','Côté gauche','Côté droit','Toit','Vitres','Jantes et pneus','Intérieur'],cycles=['Cadre','Fourche','Roue avant','Roue arrière','Transmission','Selle et guidon','Éclairage'],things=['Écran ou vitre','Face avant','Dos ou dessous','Côtés','Touches ou boutons','Prises','Câble','Intérieur'],pets=['Tête','Oreilles','Dos','Ventre','Pattes','Queue'];
export const zonesOf=(trade:Trade)=>trade==='velo'?cycles:animal(trade)?pets:vehicle(trade)?cars:things;
export const harms=['Rayure','Bosse','Éclat','Fêlure','Tache','Usure','Pièce manquante','Ne marche pas'];
export const petHarms=['Nœuds','Rougeur','Plaie','Parasites','Sensible au toucher'];
export const harmsOf=(trade:Trade)=>animal(trade)?petHarms:harms;
// Un exemple qui parle le métier, dans chaque case vide : un chien n'a pas de voyant moteur.
const examples={
 vehicle:{asked:'Bruit au freinage, vidange',state:'Propre, voyant moteur allumé',left:'Une clé, carte grise'},cycle:{asked:'Freins à régler, roue voilée',state:'Propre, pneu arrière usé',left:'Antivol et sa clé, sacoche'},
 thing:{asked:'Ne s’allume plus, écran noir',state:'S’allume, écran intact',left:'Chargeur, housse'},pet:{asked:'Bain, coupe courte',state:'Poil emmêlé, en forme',left:'Laisse, carnet de santé'}
} as const;
export const exampleOf=(trade:Trade,name:string)=>{const all:Record<string,string>=examples[trade==='velo'?'cycle':animal(trade)?'pet':vehicle(trade)?'vehicle':'thing'];return all[name]?'Ex. '+all[name]:undefined};
type Mark=Intake['marks'][number];
export const markText=({zone,harm,note}:Mark)=>zone+'\u00a0: '+harm.toLocaleLowerCase('fr-FR')+(note?', '+note:'');
export const marksText=(marks:Mark[])=>marks.map(markText).join('\n');
// La loi demande au réparateur d'une voiture, d'un deux-roues, d'un appareil ménager, d'un ordinateur, d'un téléphone ou d'un écran de noter si le client accepte une pièce d'occasion.
// Code de la consommation, R224-22 et suivants ; décret 2021-1945.
export const asksUsed=(trade:Trade)=>needsKm(trade)||['informatique','smartphone','electromenager','audiovisuel'].includes(trade);
// Un animal n'a pas de pièces : ces deux cases n'ont rien à faire sur sa fiche d'accueil.
export const hasParts=(trade:Trade)=>!animal(trade);
// Ce que dit le papier, à l'écran comme dans le PDF. Ce qui n'a pas été demandé n'y est pas, sauf l'état : un silence serait lu comme « rien à signaler ».
export function intakeLines(row:Intake,trade:Trade):{title:string;text:string}[]{
 const {asked,state,marks,left,price,ready,used,old,specs,taker,back,taken}=row,readings=notedOn(specs).filter(({id})=>id!=='km').map(({label,text})=>label+'\u00a0: '+text);
 return [
  {title:'Demandé par le client',text:asked},
  {title:'État à l’arrivée',text:[...marks.map(markText),state].filter(Boolean).join('\n')||'non noté'},
  readings.length>0&&{title:'Relevés',text:readings.join('\n')},left&&{title:'Laissé avec',text:left},price>0&&{title:'Coût estimé',text:euros(price)+' TTC'},ready&&{title:'Prêt le',text:pretty(ready)},
  used&&{title:'Pièces issues de l’économie circulaire',text:used==='oui'?'le client les accepte à la place de pièces neuves.':used==='non'?'le client veut des pièces neuves.':'aucune pièce à changer.'},
  old&&{title:'Pièces remplacées',text:old==='rendre'?'le client veut récupérer ses anciennes pièces.':'le client laisse ses anciennes pièces.'},
  !animal(trade)&&{title:'Travaux en plus',text:'chacun demande un nouvel accord du client.'},
  taker&&{title:'Réception',text:'Reçu par '+taker+'.'},back&&{title:'Restitution',text:'Rendu le '+pretty(back)+(taken?' à '+taken:'')+'.'}
 ].filter(l=>!!l);
}
// Le papier signé, le relevé du compteur sur le travail et sur la fiche, puis le lieu où se trouve l'objet. Chez le client, il n'a pas bougé.
export function takeIn(v:Visit,d:Device,row:Intake):[Intake,Visit,Device]{
 const km=row.specs?.km,[visit,seen]=typeof km==='number'?withReadings(v,d,{...v.specs,km}):[v,d];
 return [row,visit,v.place==='workshop'?{...seen,status:'À l’atelier'}:seen];
}
export const giveBack=(row:Intake,d:Device,answer:Pick<Intake,'back'|'taken'|'receipt'>):[Intake,Device]=>[{...row,...answer},{...d,status:'Chez le client'}];
