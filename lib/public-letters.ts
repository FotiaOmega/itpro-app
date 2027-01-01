import {pretty} from '../app/model';
import {motives,parts,type Row} from '../app/kinds';
import {hourText} from '../app/dates';
import {clock,dated,type Tongue} from '../app/tongues';
import {both,foot,news,signed,type Firm} from './guest-letters';

// Les e-mails du site : une demande reçue, une réponse automatique, un avis, un parrainage, un chantier transmis.
type Ask=Row<'ask'>;
const wished=(a:Pick<Ask,'wish'|'hour'|'part'>)=>a.hour?'le '+pretty(a.wish)+' à '+hourText(a.hour):[a.wish&&'le '+pretty(a.wish),a.part&&parts[a.part].toLowerCase()].filter(Boolean).join(', ');
export const leadLetter=(a:Ask,by:string)=>news((a.urgent?'Urgent\u00a0: ':'')+(a.urgent?by[0].toLowerCase()+by.slice(1):by).split('. ')[0].replace(/\.?$/,'.'),(a.urgent?'Demande urgente':a.hour?'Créneau demandé':'Nouvelle demande')+' de '+a.contact.split('\n')[0],
  by+'\n\n'+a.contact,...(a.text?['«\u00a0'+a.text+'\u00a0»']:[]),...(wished(a)?[(a.hour?'Créneau à confirmer\u00a0: ':'Souhaité ')+wished(a)+'.']:[]),...(a.wait?['Tu es absent\u00a0: la demande est sur ta liste d’attente, et la personne sait quand tu reviens.']:[]));
// L'accusé ne répète rien de ce qui a été tapé dans le formulaire : personne ne peut s'en servir pour écrire à quelqu'un d'autre.
export const thanksLetter=(firm:Firm,{back,date,hour}:{back:string;date:string;hour:string},tongue:Tongue|''='')=>both(signed(firm,{subject:firm.name+' a bien reçu votre demande',text:[
  'Bonjour,',
  back?'Merci pour votre demande. '+firm.name+' est absent en ce moment et reprend le '+pretty(back)+'. Vous êtes sur la liste d’attente, traitée en priorité au retour.'
   :hour?'Merci pour votre demande. Le créneau du '+slotText(date,hour)+' vous est réservé, et '+firm.name+' vous le confirme bientôt.':'Merci pour votre demande. '+firm.name+' vous répond dès que possible.',
  ...(firm.phone?['Pour une urgence, appelez le '+firm.phone+'.']:[]),
  'Vous n’avez rien demandé\u00a0? Ignorez cet e-mail, aucun compte n’a été ouvert.',foot(firm)
].join('\n\n')}),tongue,{
 de:()=>({subject:firm.name+' hat Ihre Anfrage erhalten',text:['Guten Tag,',back?'Vielen Dank für Ihre Anfrage. '+firm.name+' ist zurzeit abwesend und am '+dated('de',back)+' zurück. Sie stehen auf der Warteliste und werden nach der Rückkehr vorrangig behandelt.'
   :hour?'Vielen Dank für Ihre Anfrage. Der Termin am '+dated('de',date)+' um '+clock('de',hour)+' ist für Sie reserviert, und '+firm.name+' bestätigt ihn bald.':'Vielen Dank für Ihre Anfrage. '+firm.name+' antwortet Ihnen so bald wie möglich.',...(firm.phone?['In dringenden Fällen rufen Sie die Nummer '+firm.phone+' an.']:[]),'Sie haben nichts angefragt? Ignorieren Sie diese E-Mail, es wurde kein Konto eröffnet.']}),
 en:()=>({subject:firm.name+' has received your request',text:['Hello,',back?'Thank you for your request. '+firm.name+' is away at the moment and back on '+dated('en',back)+'. You are on the waiting list, handled first after that date.'
   :hour?'Thank you for your request. The slot on '+dated('en',date)+' at '+clock('en',hour)+' is reserved for you, and '+firm.name+' will confirm it soon.':'Thank you for your request. '+firm.name+' will answer you as soon as possible.',...(firm.phone?['In an emergency, call '+firm.phone+'.']:[]),'You did not ask for anything? Ignore this e-mail, no account has been opened.']})
});
export const slotText=(date:string,hour:string)=>pretty(date)+' à '+hourText(hour);

export const reviewNews=(who:string,stars:number,text:string,changed:boolean)=>news(changed?'Un client a modifié son avis.':'Un client a donné son avis.',(changed?'Avis modifié\u00a0: ':'Nouvel avis\u00a0: ')+stars+' sur 5',who+(changed?' a modifié son avis.':' a donné son avis.')+(text?'\n\n«\u00a0'+text+'\u00a0»':''),'Tu peux y répondre\u00a0: ta réponse s’affiche sous l’avis.');
export const hiddenLetter=(firm:Firm,motive:Exclude<keyof typeof motives,''>)=>signed(firm,{subject:'Votre avis sur '+firm.name+' a été retiré',text:[
  'Bonjour,','Votre avis n’est plus affiché sur le site de '+firm.name+'.'+(motive==='auteur'?' Vous aviez demandé son retrait, et vos mots sont effacés.':' Motif\u00a0: '+motives[motive].toLowerCase()+'.'),motive==='auteur'?'Vous n’avez rien demandé\u00a0? Répondez à cet e-mail pour le dire.':'Vous pouvez répondre à cet e-mail pour le contester.',foot(firm)
].join('\n\n')});
// Le parrainage ne part qu'après l'avis, et n'en parle pas avant : un avis ne s'achète pas. Il dit comment ne plus recevoir ce genre de message.
export const sponsorLetter=(firm:Firm,gift:string,link:string)=>signed(firm,{subject:'Recommander '+firm.name+' autour de vous',text:[
  'Bonjour,','Merci pour votre avis. Quelqu’un près de chez vous a besoin de '+firm.name+'\u00a0? Partagez-lui ce lien, il vous est personnel\u00a0:',link,
  ...(gift?['Pour vous remercier, une fois ses travaux terminés\u00a0: '+gift+'.']:[]),
  'Pour ne plus recevoir ce type de message, répondez STOP à cet e-mail.',foot(firm)
].join('\n\n')});

export const missionNews=(mate:string,state:'pris'|'refuse'|'rendu',label:string,report='')=>news('Ton confrère '+(state==='pris'?'prend le travail.':state==='refuse'?'ne prend pas le travail.':'a rendu son travail.'),mate+(state==='pris'?' prend le travail':state==='refuse'?' ne prend pas le travail':' a rendu son travail'),'«\u00a0'+label+'\u00a0»',
  state==='pris'?'Tu reçois ses photos et son compte rendu quand il a fini.':state==='refuse'?'Tu peux le confier à un autre confrère.':report+'\n\nVérifie, puis termine le travail de ton côté\u00a0: rien n’est noté comme fini à ta place.');
export const relayNews=(mate:string,state:'pris'|'refuse',need:string)=>news('Ton confrère '+(state==='pris'?'prend le chantier.':'ne prend pas le chantier.'),mate+(state==='pris'?' prend le chantier':' ne prend pas le chantier'),'«\u00a0'+need+'\u00a0»',state==='pris'?mate+' a maintenant les coordonnées de ton client.':'Rien n’a été transmis. Tu peux demander à un autre confrère.');
