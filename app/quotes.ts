import {blankId,euros,newVisit,normalized,pretty,quoteNumber,shift,type Person,type Place,type Quote,type Store,type Visit} from './model';
import {signature,usualPlace,type Company,type Service} from './company';
import {extraLines} from './extras';
import {rateText,sums,type Line} from './lines';
import {franchiseText,type Seller} from './seller';
import {ordered} from './seal';
import {daysApart} from './activity';
import {markDay} from './retention';
import {parisTime} from './paris';
import {jobFor} from './words';
import {worksite,type Trade} from './trades';

export const quoteTotal=(q:Pick<Quote,'lines'>)=>sums(q.lines).gross;
export const depositOf=(q:Pick<Quote,'lines'|'deposit'>)=>Math.round(quoteTotal(q)*q.deposit/100);
export const quoteStates={waiting:'En attente',expired:'Expiré',agreed:'Accepté',refused:'Refusé',dropped:'Abandonné'} as const;
export type QuoteState=keyof typeof quoteStates;
export function quoteState(q:Quote,day:string):QuoteState{
 if(q.accepted)return q.refused?'dropped':'agreed';
 return q.refused?'refused':q.until<day?'expired':'waiting';
}
// Le jour de la dernière relance. Daté de nouveau depuis, le devis repart à zéro.
export const lastChase=(q:Quote)=>q.chased&&q.chased>q.date?q.chased:'';
// Un devis sans réponse se relance une semaine après sa date, puis dans ses trois derniers jours. Relancé dans sa dernière semaine, il ne revient plus.
// Expiré sans relance, il attend encore un mois, le temps de rentrer de congés. Renvoie la raison, ou un texte vide.
export function chaseReason(q:Quote,day:string){
 const left=daysApart(q.until,day),age=daysApart(day,q.date),ending=left<=3,last=lastChase(q);
 if(q.accepted||q.refused||age<1||left<-30||(last&&(!ending||last>=shift(q.until,-7))))return '';
 if(!ending)return age<7?'':'Sans réponse depuis '+age+' jours';
 return left<-1?'Expiré depuis '+-left+' jours':['Expiré depuis hier','Expire aujourd’hui','Expire demain'][left+1]??'Expire dans '+left+' jours';
}
// Le plus près de sa fin d'abord, puis ceux qui viennent d'expirer.
export const toChase=(quotes:Quote[],day:string)=>quotes.filter(q=>chaseReason(q,day))
 .sort((a,b)=>Number(a.until<day)-Number(b.until<day)||Math.abs(daysApart(a.until,day))-Math.abs(daysApart(b.until,day)));
// À relancer, ou déjà relancé : le message suivant est une relance, pas un premier envoi.
export const chasing=(q:Quote,day:string)=>!q.accepted&&!q.refused&&!!(lastChase(q)||chaseReason(q,day));
// Le travail en cours ou terminé qui vient de ce devis, ou celui auquel il ajoute quelque chose. Un devis n'en a qu'un à la fois.
export const jobOf=(rows:Store,q:Quote)=>rows.visits.find(v=>(q.job?v.id===q.job:v.quote===q.id)&&v.state!=='annule');
// Des travaux en plus, découverts sur place : un devis pour un travail déjà prévu. Ce qu'il ajoute au prix, une fois accepté.
export const addsTo=(q:Quote|null|undefined)=>q?.job&&q.accepted&&!q.refused?quoteTotal(q):0;
export const extrasOf=(rows:Pick<Store,'quotes'>,job:string)=>rows.quotes.filter(q=>q.job===job&&q.accepted&&!q.refused);
export function moreWork(company:Company,day:string,v:Visit,issuer:Seller|null,main?:Quote):Quote{
 return {...newQuote(company,day,v.clientId,issuer),job:v.id,place:v.place,address:main?.address??'',until:shift(day,7),withdrawal:main?.withdrawal??'',waste:main?.waste??'',lines:[{label:'',qty:1,unit:0,rate:usualRate(issuer)}]};
}
// Le devis d'un travail, avec les lignes de ses ajouts : ce que reprennent la facture et le journal des règlements.
// Un dépannage urgent n'a pas d'autre devis que le sien : il en tient lieu.
export function quotedFor(rows:Pick<Store,'quotes'>,v:Pick<Visit,'id'|'quote'>):Quote|undefined{
 const all=extrasOf(rows,v.id),main=rows.quotes.find(q=>q.id===v.quote)??all.find(q=>q.urgent),extras=all.filter(q=>q!==main);
 return main&&extras.length?{...main,lines:extraLines(main.lines,extras)}:main;
}
// Le trajet de l'entreprise est une ligne comme une autre. Il ne compte que chez le client.
export const tripLabel='Déplacement';
export const trip=(company:Company,rate:number):Line=>({label:tripLabel,qty:1,unit:company.travel,rate});
export const usualRate=(issuer:Seller|null)=>issuer?.tax==='tva'?2000:0;
// Un devis sans réponse du client.
const unanswered={refused:'',accepted:'',signer:'',signature:'',early:false,issuer:null,buyer:'',buyerAddress:'',buyerContact:''};
// Un particulier qui signe chez lui ou à distance reçoit le formulaire de rétractation. Un devis signé à l'atelier n'en a pas besoin.
export const usualWithdrawal=(person:Person|undefined,place:Place):Quote['withdrawal']=>!person||person.plan==='Professionnel'||place==='workshop'?'':'services';
// Ce que l'artisan écrit pour les déchets change peu d'un chantier à l'autre : un nouveau devis reprend le texte du dernier qui en a un.
const usualWaste=(company:Company,quotes:Quote[])=>worksite(company.trade)?quotes.filter(q=>q.waste).sort((a,b)=>b.seq-a.seq)[0]?.waste??'':'';
export function newQuote(company:Company,day:string,clientId:string,issuer:Seller|null,service?:Service,quotes:Quote[]=[]):Quote{
 const place=service?.place??usualPlace(company),rate=usualRate(issuer);
 return {...blankId(),kind:'quote',clientId,seq:0,label:service?.label??'',date:day,until:shift(day,30),place,address:'',
  lines:[{label:service?.label??'',qty:1,unit:service?.price??0,rate},...(place==='onsite'&&company.travel?[trip(company,rate)]:[])],
  timing:'',waste:usualWaste(company,quotes),note:'',fee:0,housing:false,deposit:0,withdrawal:'',...unanswered};
}
export function repeatQuote(q:Quote,day:string):Quote{
 const next={...q,...blankId(),seq:0,date:day,until:shift(day,daysApart(q.until,q.date)),...unanswered};
 delete next.proof;delete next.chased;delete next.shared;
 // Un bon de commande ne vaut que pour le travail qu'il a commandé.
 delete next.po;
 // Refaire le devis d'une urgence en fait un devis ordinaire, sans son travail d'alors.
 if(next.urgent){delete next.urgent;delete next.job;delete next.hold}
 return next;
}
const home=(p?:Person)=>[p?.street,p?.city].filter(Boolean).join('\n');
// Ce que le client a sous les yeux au moment de son accord est gardé tel quel.
export function accept(q:Quote,answer:Pick<Quote,'accepted'|'signer'|'signature'>&{early?:boolean},issuer:Seller,person:Person):Quote{
 const {accepted,signer,signature,early=false}=answer;
 return {...q,accepted,signer,signature,early,refused:'',issuer,buyer:person.name,buyerAddress:home(person),buyerContact:[person.phone,person.email].filter(Boolean).join(' · ')};
}
// Ce que le client a accepté, toujours écrit dans le même ordre : son empreinte prouve que rien n'a bougé depuis.
// La révision, l'abandon et la preuve elle-même n'en font pas partie. Un champ ajouté plus tard ne change rien tant qu'il est absent.
const aside=['rev','refused','proof'];
export const signedText=(q:Quote)=>JSON.stringify(ordered(Object.fromEntries(Object.entries(q).filter(([k])=>!aside.includes(k)))));
// Un devis en attente montre l'entreprise et le client d'aujourd'hui, un devis accepté montre sa copie figée.
export type Parties={issuer:Seller|null;buyer:string;address:string};
export function parties(q:Quote,issuer:Seller|null,person?:Person):Parties{
 return q.accepted?{issuer:q.issuer,buyer:q.buyer,address:q.buyerAddress}:{issuer,buyer:person?.name??'',address:home(person)};
}
// Le devis accepté devient un travail à planifier, au prix accepté. Le trajet est déjà dans ses lignes.
export const jobFrom=(q:Quote,date:string):Visit=>({...newVisit(date,q.clientId),label:q.label,place:q.place,price:quoteTotal(q),quote:q.id,
 ...(q.estate&&{estate:q.estate,site:q.address}),...(q.po&&{po:q.po})});
// Où se passe le travail, avec les mots que le client comprend.
export const placeText=(q:Quote,trade:Trade)=>{
 if(q.place==='onsite')return q.address.replace(/\s*\n\s*/g,', ')||'à l’adresse du client';
 const name=q.place==='workshop'?jobFor(trade).onPaper:'À distance';
 return name[0].toLocaleLowerCase('fr-FR')+name.slice(1);
};
// Attestation du client pour un taux réduit, d'après les modèles de l'administration : BOI-LETTRE-000280, 9 septembre 2026.
// Si le texte change un jour, garder l'ancien pour les devis déjà signés.
const housing='certifie que les travaux réalisés concernent des locaux à usage d’habitation achevés depuis plus de deux ans, qu’ils n’auront pas pour effet, sur une période de deux ans au plus, de concourir à la production d’un immeuble neuf au sens du 2° du 2 du I de l’article 257 du CGI, ni d’entraîner une augmentation de la surface de plancher des locaux existants supérieure à 10\u00a0%';
const energy=' et qu’ils ont la nature de travaux de rénovation énergétique';
export const reducedRates=(lines:Pick<Line,'rate'>[])=>[1000,550].filter(rate=>lines.some(l=>l.rate===rate));
function certificates(q:Quote,name:string){
 const list=q.housing?reducedRates(q.lines):[];
 return list.map(rate=>(list.length>1?'Travaux à '+rateText(rate)+'\u00a0: ':'')+'Je soussigné(e) '+name+' '+housing+(rate===550?energy:'')+'.');
}
// Une réparation urgente, demandée par le client chez lui (code de la consommation, L221-28, 8°). Tout le reste demande un autre devis.
export const urgentText='Dépannage urgent demandé par le client. Un particulier n’a pas de délai de rétractation pour les travaux et les pièces strictement nécessaires à l’urgence (code de la consommation, article L221-28, 8°).';
// Les mentions du devis, à l'écran et dans le PDF. L'attestation porte le nom de celui qui signe.
export function quoteTerms(q:Quote,issuer:Seller,buyer:string){
 return [
  (q.fee?'Prix de ce devis\u00a0: '+euros(q.fee)+'. Valable':'Devis gratuit, valable')+' jusqu’au '+pretty(q.until)+'.',
  q.timing&&'Délai\u00a0: '+q.timing,
  q.deposit&&'Acompte'+(q.withdrawal?'':' à la commande')+'\u00a0: '+q.deposit+'\u00a0%, soit '+euros(depositOf(q))+(q.withdrawal?', à payer à partir du huitième jour après la signature':'')+'.',
  q.urgent&&urgentText,
  q.hold&&'Avant le départ, '+euros(quoteTotal(q))+' sont bloqués sur la carte du client, sans être débités. La somme bloquée est encaissée une fois le travail terminé, ou libérée.',
  issuer.tax==='franchise'&&franchiseText(q.date),
  'Règlement\u00a0: '+(q.hold?'par carte, une fois le travail terminé':issuer.instructions),
  q.waste&&'Déchets du chantier\u00a0: '+q.waste,
  ...certificates(q,q.signer||buyer),
  issuer.insurance&&'Assurance professionnelle\u00a0: '+issuer.insurance,
  issuer.mediator&&'Médiateur de la consommation\u00a0: '+issuer.mediator,
  issuer.mentions,q.note
 ].filter((t):t is string=>!!t);
}
// Un particulier peut se rétracter pendant quatorze jours, et l'artisan ne peut rien encaisser pendant sept jours
// (code de la consommation, L221-18 et L221-10). Le délai s'allonge quand il finit un jour non ouvré : d'où « au moins ».
export const lastWithdrawal=(q:Quote)=>shift(q.accepted,14);
export const firstPayment=(q:Quote)=>q.withdrawal?shift(q.accepted,8):q.accepted;
const urgent=', sauf pour une réparation urgente qu’il t’a demandée.';
export function withdrawalAdvice(q:Quote,day:string,job?:Visit){
 if(!q.accepted||q.refused||!q.withdrawal)return '';
 const goods=q.withdrawal==='goods',last=lastWithdrawal(q),free=firstPayment(q),unpaid=day<free;
 // Avec du matériel, le délai part de sa livraison. Arwetowa ne connaît pas ce jour : il attend la fin du travail.
 if(goods?job?.state==='fini'&&day>shift(job.date,14):day>last)return '';
 const wait=!goods&&!q.early;
 return [
  goods?'Ton client peut changer d’avis pendant les 14 jours après la livraison du matériel.'
   :q.early?'Ton client a demandé que la prestation commence tout de suite. Il peut changer d’avis jusqu’au '+pretty(last)+' au moins\u00a0: il te doit alors seulement ce qui est déjà fait.'
   :'Ton client peut changer d’avis jusqu’au '+pretty(last)+' au moins.',
  'Envoie-lui ce devis signé\u00a0: le formulaire de rétractation est joint.',
  unpaid&&'N’encaisse rien avant le '+pretty(free)+(wait?', et ne commence pas avant la fin du délai':'')+urgent,
  !unpaid&&wait&&'Ne commence pas avant la fin du délai'+urgent
 ].filter(Boolean).join(' ');
}
// Pour commencer avant la fin du délai, il faut une demande claire du client, qui sait aussi ce qu'il perd (L221-25 et L221-28).
export const earlyRequest='Je demande que la prestation commence avant la fin du délai de rétractation de quatorze jours. Je sais que je perds ce droit une fois la prestation entièrement exécutée.';
// L'accord du client, écrit en clair sous le devis.
export function agreementText(q:Quote){
 const {proof}=q;
 return [
  'Bon pour accord, le '+pretty(q.accepted)+' · '+q.signer,
  q.po&&'Bon de commande du client\u00a0: '+q.po,
  q.early&&'À la demande du client, la prestation commence avant la fin du délai de rétractation de quatorze jours. Il sait qu’il perd ce droit une fois la prestation entièrement exécutée.',
  !q.signature&&!proof?.link&&'Accord donné par écrit, gardé par l’entreprise.',
  proof?.link&&'Accepté en ligne, avec le lien envoyé par l’entreprise.',
  proof?.remote&&'Signé à distance, après un code envoyé à '+proof.remote.to+' et tapé le '+markDay(proof.remote.at)+' à '+parisTime(proof.remote.at)+'.',
  proof&&'Accord enregistré par Arwetowa le '+markDay(proof.at)+' à '+parisTime(proof.at)+(proof.restored&&', restauré depuis une sauvegarde le '+markDay(proof.restored))+'.',
  proof&&'Empreinte\u00a0: '+proof.hash
 ].filter((t):t is string=>!!t);
}
// Un devis se retrouve par son numéro, son objet ou son client.
export function filterQuotes(rows:Store,q:string){
 const wanted=normalized(q),names=new Map(rows.people.map(p=>[p.id,p.name+' '+p.city]));
 return rows.quotes.filter(x=>normalized([quoteNumber(x),x.label,x.date,x.accepted?x.buyer:'',names.get(x.clientId)].join(' ')).includes(wanted));
}
// « due » : ce qui reste à recevoir sur l'acompte.
export function quoteMessage(q:Quote,company:Company,day:string,due=0){
 const number=quoteNumber(q),state=quoteState(q,day),name='devis '+number+' du '+pretty(q.date)+' pour «\u00a0'+q.label+'\u00a0»';
 const action=state==='agreed'?'Merci pour votre accord sur le devis '+number+' («\u00a0'+q.label+'\u00a0», '+euros(quoteTotal(q))+'). Vous en trouverez un exemplaire en pièce jointe'+(q.withdrawal?', avec le formulaire de rétractation':'')+'.'+(due?' L’acompte à régler est de '+euros(due)+(day<firstPayment(q)?', à partir du '+pretty(firstPayment(q)):'')+'.':'')+' Je reviens vers vous pour fixer la date.'
  :state==='waiting'&&chasing(q,day)?'Je reviens vers vous au sujet du '+name+', d’un montant de '+euros(quoteTotal(q))+'. Il est valable jusqu’au '+pretty(q.until)+'.\n\nAvez-vous une question, ou un point à revoir\u00a0? S’il vous convient, renvoyez-le-moi daté et signé, avec la mention «\u00a0Bon pour accord\u00a0».'
  :state==='waiting'?'Vous trouverez en pièce jointe le '+name+', d’un montant de '+euros(quoteTotal(q))+'. Il est valable jusqu’au '+pretty(q.until)+'.\n\nSi vous êtes d’accord, renvoyez-le-moi daté et signé, avec la mention «\u00a0Bon pour accord\u00a0». Je reste disponible pour toute question.'
  :'Le '+name+' n’est plus valable depuis le '+pretty(q.until)+'. Souhaitez-vous que je vous en prépare un nouveau\u00a0?';
 return {subject:company.name+' · Devis '+number,body:'Bonjour,\n\n'+action+'\n\nBonne journée,\n'+signature(company)};
}
// Ce que l'artisan envoie avec le lien d'un ajout. Il relit et envoie lui-même.
export const extraMessage=(q:Quote,job:string,company:Company,link:string)=>({subject:company.name+' · Travaux en plus à valider',
 body:'Bonjour,\n\nSur votre chantier «\u00a0'+job+'\u00a0», il faut des travaux en plus\u00a0: '+q.label+', '+euros(quoteTotal(q))+'.\n\nLe détail et votre réponse, ici\u00a0:\n'+link+'\n\nJ’attends votre accord avant de commencer.\n\n'+signature(company)});
