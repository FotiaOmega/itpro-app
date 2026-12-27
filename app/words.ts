import type {Place,Visit} from './model';
import {appointments,desk,household,trades,type Family,type Trade} from './trades';

// Un plombier fait une intervention, un coiffeur donne un rendez-vous, un graphiste mène une mission.
// « e » accorde la suite de la phrase : terminé, terminée.
const intervention={name:'intervention',many:'interventions',a:'une intervention',the:'l’intervention',of:'de l’intervention',mine:'mon intervention',
 fresh:'Nouvelle intervention',none:'Aucune intervention',all:'Toutes',report:'Rapport d’intervention',e:'e',
 workshop:'À l’atelier',onPaper:'À l’atelier',parts:'Pièces',supplies:'Pièces et matériel',notes:'Matériel, préférences… Aucun mot de passe.'};
// Hors de l'artisanat, on reçoit dans ses locaux et on fournit autre chose que des pièces. « onPaper » : le même lieu, écrit pour le client.
const elsewhere={workshop:'Dans mes locaux',onPaper:'Dans nos locaux',parts:'Fournitures',supplies:'Fournitures'};
const own:Partial<Record<Family,typeof intervention>>={
 [household]:{...intervention,...elsewhere,notes:'Préférences, produits à utiliser… Aucun code d’accès, aucun mot de passe.'},
 [appointments]:{...elsewhere,name:'rendez-vous',many:'rendez-vous',a:'un rendez-vous',the:'le rendez-vous',of:'du rendez-vous',mine:'notre rendez-vous',
  fresh:'Nouveau rendez-vous',none:'Aucun rendez-vous',all:'Tous',report:'Compte rendu',e:'',notes:'Préférences, habitudes… Aucune donnée de santé, aucun mot de passe.'},
 [desk]:{...elsewhere,name:'mission',many:'missions',a:'une mission',the:'la mission',of:'de la mission',mine:'ma mission',
  fresh:'Nouvelle mission',none:'Aucune mission',all:'Toutes',report:'Rapport de mission',e:'e',notes:'Préférences, contacts… Aucun mot de passe.'}
};
export const jobFor=(trade:Trade)=>own[trades[trade].family]??intervention;
export const placeName=(place:Place,trade:Trade)=>({onsite:'Sur place',remote:'À distance',workshop:jobFor(trade).workshop})[place];
export function stateNames(trade:Trade):Record<Visit['state'],string>{
 const {e}=jobFor(trade);
 return {devis:'Devis',plan:'Planifié'+e,actif:'En cours',fini:'Terminé'+e,annule:'Annulé'+e};
}
// Les textes longs sont tapés avec des espaces ordinaires. À l'écran, un signe ne passe jamais seul à la ligne.
export const spaced=(text:string)=>text.replace(/ (?=[:;?!»%€])/g,'\u00a0').replace(/« /g,'«\u00a0');
