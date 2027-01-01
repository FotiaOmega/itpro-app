import type {Company} from './company';
import {hourText} from './dates';
import type {Visit} from './model';

// « En route » : le client reçoit un lien avec l'heure prévue. La position ne s'y ajoute que si l'entreprise l'a ouverte dans ses réglages,
// et si la personne au volant la partage pour ce trajet. Une seule position à la fois : la suivante efface la précédente, et rien ne s'écrit dans les fiches.
// Le lien s'éteint quand le travail démarre, sinon au bout de ces heures-là. Une position plus vieille que ces minutes ne se montre plus.
export const arrivalHours=3,freshMinutes=5;
// L'appareil n'envoie pas sa position plus souvent que cela, en secondes. La page du client se relit au même rythme.
export const everySeconds=30;
export const delays=[10,15,20,30,45,60,90];
export const minWait=5,maxWait=180;
// Le client lit un prénom, jamais un nom de famille.
export const givenName=(name:string)=>name.trim().split(/\s+/)[0]??'';

export type ArrivalView={
 from:{name:string;phone:string;tint:string;logo:string};
 by:string;eta:string;
 // « left » : les minutes qui restent, zéro quand l'heure est passée. « total » : celles du trajet entier. « ago » : l'âge de la position, en minutes.
 left:number;total:number;spot:string;ago:number;
};
export const arrivalText=(company:Pick<Company,'name'>,by:string,eta:string,link:string)=>
 'Bonjour,\n\n'+(by&&by!==company.name?by+', de '+company.name+',':company.name)+' est en route. Arrivée prévue vers '+hourText(eta)+'.\n\nPour suivre son arrivée\u00a0:\n'+link+'\n\nÀ tout de suite,\n'+company.name;
// Le jour même, sur place, avant de commencer : ailleurs, personne n'attend.
export const canLeave=(v:Pick<Visit,'state'|'place'|'date'>,day:string)=>v.state==='plan'&&v.place==='onsite'&&v.date===day;
