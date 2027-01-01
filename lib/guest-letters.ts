import type {Online} from '../app/checkout';
import type {Company} from '../app/company';
import {amounts,quantity,rateText,sums,unitPrice} from '../app/lines';
import {euros,pretty,quoteNumber,today,type Quote} from '../app/model';
import {parisTime} from '../app/paris';
import {agreementText,placeText,quoteTerms} from '../app/quotes';
import {markDay} from '../app/retention';
import {untaxed,legalName,type Seller} from '../app/seller';
import {withdrawalForm,withdrawalNotice} from '../app/withdrawal';
import {translation} from '../app/quoteWords';
import {clock,dated,type Tongue} from '../app/tongues';
import type {Letter} from './mail';

// Les e-mails de l'espace client. Ceux du client portent le nom de l'entreprise, et sa réponse lui revient. Ils le vouvoient.
export type Firm=Pick<Company,'name'|'email'|'phone'>;
// Un nom d'expéditeur tient sur une ligne : ni retour, ni signe qui casserait l'en-tête.
export const signed=(firm:Firm,letter:Letter):Letter=>({...letter,from:firm.name.replace(/[\u0000-\u001f<>"@]/g,' ').trim().slice(0,70)||'Arwetowa',...(firm.email&&{reply:firm.email})});
export const foot=(firm:Firm)=>'Ce message vous est envoyé par Arwetowa pour '+firm.name+(firm.phone?', '+firm.phone:'')+'.';

// Le même e-mail dans la langue du client, puis en français. Un seul e-mail part : les deux textes se suivent.
type Told={subject:string;text:string[]};
const line='— — —',ours:Record<Tongue,(firm:Firm)=>string>={de:firm=>'Diese Nachricht wird Ihnen von Arwetowa im Auftrag von '+firm.name+(firm.phone?', '+firm.phone:'')+', geschickt.',en:firm=>'This message is sent to you by Arwetowa on behalf of '+firm.name+(firm.phone?', '+firm.phone:'')+'.'};
export const both=(french:Letter,tongue:Tongue|'',told:Record<Tongue,()=>Told>):Letter=>{if(!tongue)return french;const {subject,text}=told[tongue]();return {...french,subject,text:[...text,line,french.text].join('\n\n')}};
export const codeLetter=(firm:Firm,code:string,tongue:Tongue|''='')=>both(signed(firm,{subject:'Votre code pour l’espace client de '+firm.name,text:[
  'Votre code\u00a0: '+code,
  'Il est valable 10 minutes, sur l’appareil où vous l’avez demandé.',
  'Ne le donnez à personne, même par téléphone. Si vous n’avez rien demandé, ignorez cet e-mail.',
  foot(firm)
].join('\n\n')}),tongue,{
 de:()=>({subject:'Ihr Code für den Kundenbereich von '+firm.name,text:['Ihr Code: '+code,'Er gilt 10 Minuten, auf dem Gerät, auf dem Sie ihn angefordert haben.','Geben Sie ihn niemandem, auch nicht am Telefon. Wenn Sie nichts angefordert haben, ignorieren Sie diese E-Mail.',ours.de(firm)]}),
 en:()=>({subject:'Your code for the client area of '+firm.name,text:['Your code: '+code,'It is valid for 10 minutes, on the device where you asked for it.','Do not give it to anyone, even by telephone. If you did not ask for anything, ignore this e-mail.',ours.en(firm)]})
});

// Le devis signé, entier, en texte : le client garde les prix, les conditions, sa signature et le formulaire de rétractation, même si l'espace ferme un jour.
export function copyLetter(firm:Firm&Pick<Company,'trade'>,q:Quote,s:Seller):Letter{
  const taxed=!untaxed(s,q),ttc=taxed?' TTC':q.reverse?' HT':'',t=sums(q.lines),name='Devis '+quoteNumber(q);
  const lines=q.lines.map(l=>'- '+l.label+'\u00a0: '+quantity(l,'unité')+' × '+unitPrice(l.unit)+ttc+(taxed?', TVA '+rateText(l.rate):'')+' = '+euros(amounts(l).gross)+ttc);
  return signed(firm,{subject:name+(q.job?' accepté':' signé')+', votre exemplaire',text:[
    'Bonjour,',
    (q.urgent?'Vous venez d’accepter ce dépannage urgent.':q.job?'Vous venez d’accepter ces travaux en plus.':'Vous venez de signer ce devis.')+' Gardez cet e-mail\u00a0: il en contient une copie complète.'+(q.withdrawal?' Pour renoncer en ligne, '+(q.proof?.link?'rouvrez le lien reçu':'ouvrez votre espace client')+' et choisissez «\u00a0Renoncer au contrat ici\u00a0».':''),
    name.toUpperCase()+'\n'+q.label+'\nÉtabli le '+pretty(q.date)+'\nLieu\u00a0: '+placeText(q,firm.trade),
    'Entreprise\n'+[legalName(s),s.address,'SIREN '+s.siren,s.vatId&&'TVA '+s.vatId,s.phone,s.email].filter(Boolean).join('\n'),
    'Client\n'+[q.buyer,q.buyerAddress].filter(Boolean).join('\n'),
    lines.join('\n'),
    [...(taxed?['Total HT\u00a0: '+euros(t.net),...[...t.byRate].map(([rate,part])=>'TVA '+rateText(rate)+' sur '+euros(part.net)+'\u00a0: '+euros(part.tax))]:[]),'Total'+ttc+'\u00a0: '+euros(t.gross)].join('\n'),
    quoteTerms(q,s,q.buyer).join('\n'),
    agreementText(q).join('\n'),
    ...(q.withdrawal?['Droit de rétractation\n'+withdrawalNotice(q,s).join('\n'),'Formulaire de rétractation\n'+withdrawalForm(q,s).join('\n')]:[]),
    foot(firm),...toldQuote(q,s)
  ].join('\n\n')});
}
// La traduction du devis signé, à la suite. Le contrat est au-dessus, en français.
function toldQuote(q:Quote,s:Seller):string[]{
  const t=translation(q,s,q.buyer);if(!t)return [];
  return [line,t.title.toUpperCase()+'\n'+t.w.note+(t.partial?' '+t.w.left:''),t.label+'\n'+t.dated+'\n'+t.place,t.lines.map(l=>'- '+l.label+': '+l.qty+' × '+l.unit+(l.rate?', '+t.w.vat+' '+l.rate:'')+' = '+l.total).join('\n'),t.totals.map(x=>x.label+': '+x.value).join('\n'),t.terms.join('\n'),t.agreed.join('\n'),...(t.rights.length?[t.w.rights+'\n'+t.rights.join('\n'),t.w.form+'\n'+t.form.join('\n')]:[])];
}
// L'accusé de réception d'une rétractation en ligne : ce qui a été déclaré, avec la date et l'heure (code de la consommation, L221-21 et D221-5).
export const receiptLetter=(firm:Firm,q:Quote,name:string,at:string,tongue:Tongue|''=q.tongue??'')=>both(signed(firm,{subject:'Accusé de réception de votre rétractation, devis '+quoteNumber(q),text:[
  'Bonjour,',
  'Votre déclaration de rétractation a bien été reçue le '+markDay(at)+' à '+parisTime(at)+' (heure de Paris). Gardez cet e-mail\u00a0: il en est la preuve.',
  'Contenu de votre déclaration\u00a0:\n'+name+' déclare renoncer au contrat du devis '+quoteNumber(q)+' («\u00a0'+q.label+'\u00a0»), signé le '+pretty(q.accepted)+'.',
  firm.name+' en est informé au même moment. Pour toute question, répondez à cet e-mail'+(firm.phone?' ou appelez le '+firm.phone:'')+'.',
  foot(firm)
].join('\n\n')}),tongue,{
 de:()=>({subject:'Eingangsbestätigung Ihres Widerrufs, Angebot '+quoteNumber(q),text:['Guten Tag,','Ihre Widerrufserklärung ist am '+dated('de',today(new Date(at)))+' um '+clock('de',parisTime(at))+' (Pariser Zeit) eingegangen. Bewahren Sie diese E-Mail auf: Sie ist der Nachweis dafür.',
  'Inhalt Ihrer Erklärung:\n'+name+' erklärt den Widerruf des Vertrags zum Angebot '+quoteNumber(q)+' („'+(q.also?.label||q.label)+'“), unterschrieben am '+dated('de',q.accepted)+'.',firm.name+' wird gleichzeitig benachrichtigt. Bei Fragen antworten Sie auf diese E-Mail'+(firm.phone?' oder rufen Sie die Nummer '+firm.phone+' an':'')+'.',ours.de(firm)]}),
 en:()=>({subject:'Acknowledgement of receipt of your withdrawal, quote '+quoteNumber(q),text:['Hello,','Your withdrawal statement was received on '+dated('en',today(new Date(at)))+' at '+parisTime(at)+' (Paris time). Keep this e-mail: it is the proof of it.',
  'Content of your statement:\n'+name+' declares that they withdraw from the contract for quote '+quoteNumber(q)+' (“'+(q.also?.label||q.label)+'”), signed on '+dated('en',q.accepted)+'.',firm.name+' is informed at the same time. For any question, reply to this e-mail'+(firm.phone?' or call '+firm.phone:'')+'.',ours.en(firm)]})
});

// Le texte de l'artisan n'est jamais traduit à sa place : il se lit une seule fois, entre les deux langues.
export const answerLetter=(firm:Firm,text:string,tongue:Tongue|''='')=>tongue?signed(firm,{subject:tongue==='de'?'Nachricht von '+firm.name:'Message from '+firm.name,text:[tongue==='de'?'Guten Tag,':'Hello,',text,tongue==='de'?'Sie können auf diese E-Mail antworten oder aus Ihrem Kundenbereich schreiben.':'You can reply to this e-mail, or write from your client area.','Vous pouvez répondre à cet e-mail, ou écrire depuis votre espace client.',ours[tongue](firm)].join('\n\n')})
 :signed(firm,{subject:'Message de '+firm.name,text:['Bonjour,',text,'Vous pouvez répondre à cet e-mail, ou écrire depuis votre espace client.',foot(firm)].join('\n\n')});
export const feedLetter=(firm:Firm,job:string,text:string,tongue:Tongue|''='')=>tongue?signed(firm,{subject:tongue==='de'?'Neuigkeiten von Ihrer Baustelle':'News from your site',text:[tongue==='de'?'Guten Tag,':'Hello,',job+':\n'+text,tongue==='de'?'Mehr dazu, gegebenenfalls mit Fotos, finden Sie in Ihrem Kundenbereich.':'The rest, with any photos, is in your client area.','La suite, avec les photos s’il y en a, est dans votre espace client.',ours[tongue](firm)].join('\n\n')})
 :signed(firm,{subject:'Des nouvelles de votre chantier',text:['Bonjour,',job+'\u00a0:\n'+text,'La suite, avec les photos s’il y en a, est dans votre espace client.',foot(firm)].join('\n\n')});

// Ce que l'artisan reçoit quand son client agit. Court : tout est dans l'application.
// « bell » : la même nouvelle en une phrase, sans nom ni travail, pour un téléphone verrouillé.
export const news=(bell:string,subject:string,...lines:string[]):Letter=>({bell,subject,text:[...lines,'Ouvre Arwetowa pour lire la suite.'].join('\n\n')});
export const newsLetters={
  // De l'argent payé, bloqué ou libéré en ligne. Aucun nom : le travail suffit pour retrouver la fiche.
  argent:({state,about,label,amount,got,doc}:Online)=>{
   const what='«\u00a0'+label+'\u00a0»'+(doc?' ('+(about==='facture'?'facture ':'devis ')+doc+')':'');
   return state==='bloque'?news('Une somme est bloquée sur une carte\u00a0: tu peux partir.','Somme bloquée\u00a0: '+euros(amount),euros(amount)+' sont bloqués sur la carte de ton client pour '+what+'.','Tu peux partir. Rien n’est encaissé\u00a0: tu le fais toi-même, une fois le travail terminé, dans les sept jours.')
    :state==='libere'?news('Une somme bloquée est libérée.','Somme libérée',euros(amount)+' ne sont plus bloqués sur la carte de ton client pour '+what+'.')
    :state==='apart'?news('Un paiement est à vérifier.','Paiement à vérifier\u00a0: '+euros(got||amount),'Ton client a payé '+euros(got||amount)+' pour '+what+', mais Arwetowa n’a pas pu le noter tout seul\u00a0: le travail est peut-être déjà réglé, ou le montant a changé.','Ouvre la fiche, puis note ce règlement ou rends l’argent.')
    :news('Un client a payé en ligne.',(about==='acompte'?'Acompte payé en ligne':about==='devis'?'Devis payé en ligne':'Payé en ligne')+'\u00a0: '+euros(got),'Ton client a payé '+euros(got)+' pour '+what+'.','La ligne est déjà dans ton journal des règlements.');
  },
  accord:(who:string,q:Quote)=>q.urgent?news('Dépannage urgent accepté\u00a0: tu peux partir.','Dépannage urgent accepté par '+who,who+' vient d’accepter «\u00a0'+q.label+'\u00a0», d’un montant de '+euros(sums(q.lines).gross)+' (devis '+quoteNumber(q)+').','Tu peux partir. «\u00a0En route\u00a0» sur la fiche du travail prévient ton client de ton arrivée.'):q.job?news('Des travaux en plus sont acceptés\u00a0: tu peux continuer.','Travaux en plus acceptés par '+who,who+' vient d’accepter «\u00a0'+q.label+'\u00a0», d’un montant de '+euros(sums(q.lines).gross)+' (devis '+quoteNumber(q)+').','Le prix du travail a augmenté d’autant. Tu peux continuer.'):news('Un client a signé un devis.','Devis '+quoteNumber(q)+' signé par '+who,who+' vient de signer le devis «\u00a0'+q.label+'\u00a0», d’un montant de '+euros(sums(q.lines).gross)+'.','Une copie vient de partir à son adresse e-mail. Il reste à planifier le travail.'),
  refus:(who:string,q:Quote)=>news('Un client a refusé un devis.','Devis '+quoteNumber(q)+' refusé par '+who,who+' a refusé le devis «\u00a0'+q.label+'\u00a0».'),
  retractation:(who:string,q:Quote,name:string,at:string)=>news('Un client renonce à un devis signé.','Rétractation sur le devis '+quoteNumber(q),name+' (fiche client\u00a0: '+who+') a déclaré renoncer au devis «\u00a0'+q.label+'\u00a0» le '+markDay(at)+' à '+parisTime(at)+'.','Si ce droit s’applique, tu as quatorze jours pour rendre ce qui a été payé. Arwetowa n’a rien annulé à ta place\u00a0: ouvre le devis et le travail prévu.'),
  rdv:(who:string,text:string)=>news('Un client demande un rendez-vous.','Demande de rendez-vous de '+who,who+' demande un rendez-vous.'+(text?'\n\n«\u00a0'+text+'\u00a0»':'')),
  document:(who:string,text:string)=>news('Un client a déposé un document.','Nouveau document de '+who,who+' a déposé «\u00a0'+text+'\u00a0» dans son espace.','Il est rangé avec ses documents, sur sa fiche.'),
  message:(who:string,text:string)=>news('Un client t’a écrit.','Message de '+who,'«\u00a0'+text+'\u00a0»')
};
