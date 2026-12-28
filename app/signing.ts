import {daysApart} from './activity';
import {ordered} from './seal';
import {quoteTerms,quoteState,agreementText,type Parties} from './quotes';
import {amounts,quantity,rateText,sums,unitPrice} from './lines';
import {euros,pretty,quoteNumber,shift,type Quote,type Visit} from './model';
import {headName,legalName,type Seller} from './seller';
import {withdrawalForm,withdrawalNotice} from './withdrawal';

// Le devis signé à distance : ce que le lien donne à lire, et pendant combien de temps.
// Un lien ouvert, tel que l'artisan le voit. Le lien lui-même ne se relit pas : la base n'en a que l'empreinte.
export type Invite={quote:string;created:number;expires:number};
// La page du client. L'adresse porte le lien après « # » : le navigateur ne l'envoie jamais avec la page, donc aucun journal ne le garde.
export const signingPath='/devis';
export const signingLink=(origin:string,token:string)=>origin+signingPath+'#'+token;

// Ce que le client a sous les yeux. Le nom, le lieu et le logo sont prêts : sa page ne connaît ni l'entreprise, ni ses autres fiches.
export type Shown=Parties&{issuer:Seller;quote:Quote;place:string;logo:string;seen:string;state:ReturnType<typeof quoteState>;withdrawable:boolean};
// Ce qui ne regarde pas le client, ou change sans changer le devis : ses fiches, la relance, la réponse.
const private_=['id','clientId','rev','chased'] as const;
export const forClient=(q:Quote):Quote=>{
 const shown:Quote={...q,id:'',clientId:'',rev:0};
 delete shown.chased;
 // Le texte de rétractation doit dire, avant la signature, que tout peut se faire en ligne.
 return q.accepted?shown:{...shown,online:true};
};
// Ce que le client lit, dans un ordre fixe. Son empreinte revient avec la signature : un devis changé entre-temps ne se signe pas sans être relu.
export const seenText=(q:Quote,{issuer,buyer,address}:Parties)=>JSON.stringify(ordered({quote:Object.fromEntries(Object.entries(q).filter(([k])=>!(private_ as readonly string[]).includes(k)&&k!=='refused')),issuer,buyer,address}));

// Le délai de quatorze jours s'allonge quand il finit un jour non ouvré : cinq jours de plus couvrent les plus longs ponts.
const margin=19;
// Avec du matériel, le délai part de la livraison. Burodepoche ne connaît pas ce jour : il attend la fin du travail.
export function withdrawable(q:Quote,day:string,job?:Pick<Visit,'state'|'date'>){
 if(!q.online||!q.accepted||q.refused||q.withdrawn||!q.withdrawal)return false;
 return q.withdrawal==='goods'?job?.state!=='fini'||daysApart(day,job.date)<=margin:daysApart(day,q.accepted)<=margin;
}
// Le lien reste ouvert après la signature, le temps de relire son devis ou de se rétracter.
export const lastRead=(q:Quote)=>q.accepted?shift(q.accepted,q.withdrawal==='goods'?400:30):q.until;

// Le contrat complet en texte, pour l'e-mail du client : la loi demande de le lui remettre sur un support durable, avec le formulaire de rétractation.
export function contractText(q:Quote,{issuer:s,buyer,address}:Parties&{issuer:Seller},place:string){
 const taxed=s.tax==='tva',ttc=taxed?' TTC':'',t=sums(q.lines);
 return [
  'DEVIS '+quoteNumber(q)+' du '+pretty(q.date)+'\n'+q.label,
  'Entreprise\u00a0: '+[legalName(s),s.address.replace(/\s*\n\s*/g,', '),'SIREN '+s.siren,s.vatId&&'TVA '+s.vatId,s.phone,s.email].filter(Boolean).join(' · '),
  'Client\u00a0: '+[buyer,address.replace(/\s*\n\s*/g,', ')].filter(Boolean).join(' · ')+'\nLieu\u00a0: '+place,
  q.lines.map(l=>'- '+l.label+'\u00a0: '+quantity(l,'unité')+' × '+unitPrice(l.unit)+ttc+(taxed?' · TVA '+rateText(l.rate):'')+' = '+euros(amounts(l).gross)+ttc).join('\n'),
  (taxed?'Total HT\u00a0: '+euros(t.net)+'\n'+[...t.byRate].map(([r,v])=>'TVA '+rateText(r)+'\u00a0: '+euros(v.tax)).join('\n')+'\n':'')+'Total'+ttc+'\u00a0: '+euros(t.gross),
  quoteTerms(q,s,buyer).join('\n'),
  agreementText(q).join('\n'),
  ...(q.withdrawal?['Droit de rétractation',...withdrawalNotice(q,s),'Formulaire de rétractation',withdrawalForm(q,s).join('\n')]:[])
 ].join('\n\n');
}
export const senderName=headName;
