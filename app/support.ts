import type {Device} from './device';
import {plans,type PlanId,type Rights} from './plans';
import {publisher} from './publisher';

// Le message de l'artisan à l'éditeur. Il part de sa messagerie, et il lit avant tout ce qui s'y ajoute : jamais une fiche, ni un client.
const devices:Record<Device,string>={ios:'iPhone ou iPad',android:'Android',mac:'Mac',windows:'Ordinateur'};
export type Facts={firm:string;plan:PlanId|null;screen:string;device:Device;installed:boolean};
export function supportMail({text,first,firm,plan,screen,device,installed}:Facts&{text:string;first:boolean}){
 const facts=([['Entreprise',firm],['Formule',plan?plans[plan].name:''],['Écran',screen],['Appareil',devices[device]+(installed?', application installée':', dans le navigateur')]] as const).filter(([,value])=>value);
 return {to:publisher.email,facts,subject:(first?'Assistance prioritaire':'Question')+'\u00a0: '+firm,body:text.trim()+'\n\n'+facts.map(([name,value])=>name+'\u00a0: '+value).join('\n')};
}
// Pendant la bêta, tout est ouvert à tout le monde : personne ne passe alors devant.
export const urgentFor=({open,rights}:{open:boolean;rights:Rights})=>open&&rights.writes&&rights.features.has('priority');
