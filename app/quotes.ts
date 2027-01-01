import {blankId,euros,newVisit,normalized,pretty,quoteNumber,shift,today,type Person,type Place,type Quote,type Store,type Visit} from './model';
import {alsatian,isHoliday,isWeekend} from './dates';
import {certificate,certificateFor,certificates,reducedRates} from './housing';
import {signature,usualPlace,type Company,type Service} from './company';
import {extraLines} from './extras';
import {sums,type Line} from './lines';
import {franchiseText,reverseText,type Seller} from './seller';
import {ordered} from './seal';
import {daysApart} from './activity';
import {parisTime} from './paris';
import {jobFor} from './words';
import {worksite,type Trade} from './trades';

export const quoteTotal=(q:Pick<Quote,'lines'>)=>sums(q.lines).gross;
// Un prix de sous-traitance dit toujours qu'il est hors taxes.
export const priceText=(q:Pick<Quote,'lines'|'reverse'>)=>euros(quoteTotal(q))+(q.reverse?'\u00a0HT':'');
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
 return {...newQuote(company,day,v.clientId,issuer),job:v.id,place:v.place,address:main?.address??'',until:shift(day,7),withdrawal:main?.withdrawal??'',waste:main?.waste??'',...(v.device&&{device:v.device}),...(main?.object&&{object:main.object}),...(main?.reverse&&{reverse:true as const}),lines:[{label:'',qty:1,unit:0,rate:main?.reverse?0:usualRate(issuer)}]};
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
// Une entreprise de cinq salariés au plus change d'avis comme un particulier, si elle signe hors des locaux de l'artisan et que ces travaux ne sont pas son métier
// (code de la consommation, L221-3). Une sous-traitance est dans son métier. L'artisan seul le sait : rien n'est joint tant qu'il ne le dit pas (« little »).
type Signing=Pick<Quote,'urgent'|'reverse'|'place'>;
export const maybeSmall=(q:Signing,person:Person|undefined)=>person?.plan==='Professionnel'&&!q.reverse&&!q.urgent&&q.place==='onsite';
export const withdrawalFor=(q:Signing,person:Person|undefined,chosen:Quote['withdrawal']|null,little:boolean):Quote['withdrawal']=>
 q.urgent||q.reverse?'':person?.plan==='Professionnel'?little&&maybeSmall(q,person)?chosen||'services':'':chosen??usualWithdrawal(person,q.place);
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
 ...(q.estate&&{estate:q.estate,site:q.address}),...(q.po&&{po:q.po}),...(q.device&&{device:q.device})});
export {reducedRates};
// Où se passe le travail, avec les mots que le client comprend.
export const placeText=(q:Quote,trade:Trade)=>{
 if(q.place==='onsite')return q.address.replace(/\s*\n\s*/g,', ')||'à l’adresse du client';
 const name=q.place==='workshop'?jobFor(trade).onPaper:'À distance';
 return name[0].toLocaleLowerCase('fr-FR')+name.slice(1);
};
// Une réparation urgente, demandée par le client chez lui (code de la consommation, L221-28, 8°). Tout le reste demande un autre devis.
export const urgentText='Dépannage urgent demandé par le client. Un particulier n’a pas de délai de rétractation pour les travaux et les pièces strictement nécessaires à l’urgence (code de la consommation, article L221-28, 8°).';
// Les phrases d'un devis. Sa traduction suit les mêmes règles avec d'autres mots (« quoteWords.ts ») : rien ne s'y ajoute et rien ne s'y perd.
export const frenchTerms={
 day:(d:string)=>pretty(d),fee:(sum:string,until:string)=>'Prix de ce devis\u00a0: '+sum+'. Valable jusqu’au '+until+'.',free:(until:string)=>'Devis gratuit, valable jusqu’au '+until+'.',
 timing:'Délai\u00a0: ',deposit:(rate:number,sum:string,later:boolean)=>'Acompte'+(later?'':' à la commande')+'\u00a0: '+rate+'\u00a0%, soit '+sum+(later?', à payer à partir du huitième jour après la signature':'')+'.',
 urgent:urgentText,hold:(sum:string)=>'Avant le départ, '+sum+' sont bloqués sur la carte du client, sans être débités. La somme bloquée est encaissée une fois le travail terminé, ou libérée.',
 franchise:(day:string)=>franchiseText(day),reverse:reverseText,pay:'Règlement\u00a0: ',card:'par carte, une fois le travail terminé',waste:'Déchets du chantier\u00a0: ',
 only:certificateFor,certificate,
 insurance:'Assurance professionnelle\u00a0: ',mediator:'Médiateur de la consommation\u00a0: ',
 agreed:(day:string,signer:string)=>'Bon pour accord, le '+day+' · '+signer,order:'Bon de commande du client\u00a0: ',early:'À la demande du client, la prestation commence avant la fin du délai de rétractation de quatorze jours. Il sait qu’il perd ce droit une fois la prestation entièrement exécutée.',
 written:'Accord donné par écrit, gardé par l’entreprise.',link:'Accepté en ligne, avec le lien envoyé par l’entreprise.',remote:(to:string,day:string,time:string)=>'Signé à distance, après un code envoyé à '+to+' et tapé le '+day+' à '+time+'.',
 proof:(day:string,time:string,restored:string)=>'Accord enregistré par Arwetowa le '+day+' à '+time+(restored&&', restauré depuis une sauvegarde le '+restored)+'.',print:'Empreinte\u00a0: '
};
export type Terms=typeof frenchTerms;
// Les mentions du devis, à l'écran et dans le PDF. L'attestation porte le nom de celui qui signe.
export function quoteTerms(q:Quote,issuer:Seller,buyer:string,w:Terms=frenchTerms){
 return [
  q.fee?w.fee(euros(q.fee),w.day(q.until)):w.free(w.day(q.until)),
  q.timing&&w.timing+q.timing,
  q.deposit&&w.deposit(q.deposit,euros(depositOf(q)),!!q.withdrawal),
  q.urgent&&w.urgent,
  q.hold&&w.hold(euros(quoteTotal(q))),
  issuer.tax==='franchise'?w.franchise(q.date):q.reverse&&w.reverse,
  w.pay+(q.hold?w.card:issuer.instructions),
  q.waste&&w.waste+q.waste,
  ...certificates(q,q.signer||buyer,w),
  issuer.insurance&&w.insurance+issuer.insurance,
  issuer.mediator&&w.mediator+issuer.mediator,
  issuer.mentions,q.note
 ].filter((t):t is string=>!!t);
}
// Un particulier peut se rétracter pendant quatorze jours, et l'artisan ne peut rien encaisser pendant sept jours (code de la consommation, L221-18 et L221-10).
// Un délai qui finit un samedi, un dimanche ou un jour férié va jusqu'au premier jour ouvrable (L221-19). Les deux jours fériés d'Alsace et de Moselle comptent
// dès que l'entreprise, le client ou le chantier y est : dans le doute, le client garde son droit. L'artisan et l'espace du client lisent cette même date.
export type Rights=Pick<Quote,'accepted'|'refused'|'withdrawal'>&Partial<Pick<Quote,'issuer'|'buyerAddress'|'address'>>;
export function rightsEnd(from:string,q:Rights){
 const local=[q.issuer?.address,q.buyerAddress,q.address].some(a=>!!a&&alsatian(a));
 let last=shift(from,14);
 while(isWeekend(last)||isHoliday(last,local))last=shift(last,1);
 return last;
}
export const lastWithdrawal=(q:Rights)=>rightsEnd(q.accepted,q);
export const firstPayment=(q:Quote)=>q.withdrawal?shift(q.accepted,8):q.accepted;
const urgent=', sauf pour une réparation urgente qu’il t’a demandée.';
export function withdrawalAdvice(q:Quote,day:string,job?:Visit){
 if(!q.accepted||q.refused||!q.withdrawal)return '';
 const goods=q.withdrawal==='goods',last=lastWithdrawal(q),free=firstPayment(q),unpaid=day<free;
 // Avec du matériel, le délai part de sa livraison. Arwetowa ne connaît pas ce jour : il attend la fin du travail.
 if(goods?job?.state==='fini'&&day>rightsEnd(job.date,q):day>last)return '';
 const wait=!goods&&!q.early;
 return [
  goods?'Ton client peut changer d’avis pendant les 14 jours après la livraison du matériel.'
   :q.early?'Ton client a demandé que la prestation commence tout de suite. Il peut changer d’avis jusqu’au '+pretty(last)+'\u00a0: il te doit alors seulement ce qui est déjà fait.'
   :'Ton client peut changer d’avis jusqu’au '+pretty(last)+'.',
  'Envoie-lui ce devis signé\u00a0: le formulaire de rétractation est joint.',
  unpaid&&'N’encaisse rien avant le '+pretty(free)+(wait?', et ne commence pas avant la fin du délai':'')+urgent,
  !unpaid&&wait&&'Ne commence pas avant la fin du délai'+urgent
 ].filter(Boolean).join(' ');
}
// Pour commencer avant la fin du délai, il faut une demande claire du client, qui sait aussi ce qu'il perd (L221-25 et L221-28).
export const earlyRequest='Je demande que la prestation commence avant la fin du délai de rétractation de quatorze jours. Je sais que je perds ce droit une fois la prestation entièrement exécutée.';
// L'accord du client, écrit en clair sous le devis.
export function agreementText(q:Quote,w:Terms=frenchTerms){
 const {proof}=q,on=(at:string)=>w.day(today(new Date(at)));
 return [
  w.agreed(w.day(q.accepted),q.signer),
  q.po&&w.order+q.po,
  q.early&&w.early,
  !q.signature&&!proof?.link&&w.written,
  proof?.link&&w.link,
  proof?.remote&&w.remote(proof.remote.to,on(proof.remote.at),parisTime(proof.remote.at)),
  proof&&w.proof(on(proof.at),parisTime(proof.at),proof.restored&&on(proof.restored)),
  proof&&w.print+proof.hash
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
 const action=state==='agreed'?'Merci pour votre accord sur le devis '+number+' («\u00a0'+q.label+'\u00a0», '+priceText(q)+'). Vous en trouverez un exemplaire en pièce jointe'+(q.withdrawal?', avec le formulaire de rétractation':'')+'.'+(due?' L’acompte à régler est de '+euros(due)+(day<firstPayment(q)?', à partir du '+pretty(firstPayment(q)):'')+'.':'')+' Je reviens vers vous pour fixer la date.'
  :state==='waiting'&&chasing(q,day)?'Je reviens vers vous au sujet du '+name+', d’un montant de '+priceText(q)+'. Il est valable jusqu’au '+pretty(q.until)+'.\n\nAvez-vous une question, ou un point à revoir\u00a0? S’il vous convient, renvoyez-le-moi daté et signé, avec la mention «\u00a0Bon pour accord\u00a0».'
  :state==='waiting'?'Vous trouverez en pièce jointe le '+name+', d’un montant de '+priceText(q)+'. Il est valable jusqu’au '+pretty(q.until)+'.\n\nSi vous êtes d’accord, renvoyez-le-moi daté et signé, avec la mention «\u00a0Bon pour accord\u00a0». Je reste disponible pour toute question.'
  :'Le '+name+' n’est plus valable depuis le '+pretty(q.until)+'. Souhaitez-vous que je vous en prépare un nouveau\u00a0?';
 return {subject:company.name+' · Devis '+number,body:'Bonjour,\n\n'+action+'\n\nBonne journée,\n'+signature(company)};
}
// Ce que l'artisan envoie avec le lien d'un ajout. Il relit et envoie lui-même.
export const extraMessage=(q:Quote,job:string,company:Company,link:string)=>({subject:company.name+' · Travaux en plus à valider',
 body:'Bonjour,\n\nSur votre chantier «\u00a0'+job+'\u00a0», il faut des travaux en plus\u00a0: '+q.label+', '+priceText(q)+'.\n\nLe détail et votre réponse, ici\u00a0:\n'+link+'\n\nJ’attends votre accord avant de commencer.\n\n'+signature(company)});
