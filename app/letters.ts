import {signature,type Company} from './company';
import {visioHours} from './visio';
import type {About} from './checkout';
import {translated} from './glossary';
import {euros,quoteNumber,shift,total,type Person,type Quote,type Visit} from './model';
import {chasing,firstPayment,quoteState,quoteTotal} from './quotes';
import {renewalText,type Contract} from './recurring';
import type {Ticket} from './ticket';
import {clock,dated,type Tongue} from './tongues';
// Le prix d'un devis. Celui d'une sous-traitance sans TVA dit qu'il est hors taxes.
const cost=(t:Tongue,q:Quote)=>euros(quoteTotal(q))+(q.reverse?{de:'\u00a0netto',en:'\u00a0excl. VAT'}[t]:'');

// Les messages de l'artisan dans la langue de son client. Mêmes faits, mêmes sommes et mêmes dates que le message français, écrit dans le fichier de son sujet.
// Se charge à la demande, avec le vocabulaire : un artisan qui n'écrit qu'en français ne le télécharge pas. Rien ne part tout seul.
export type Said={subject:string;body:string};
const greet:Record<Tongue,string>={de:'Guten Tag,',en:'Hello,'},bye:Record<Tongue,string>={de:'Mit freundlichen Grüßen',en:'Kind regards,'};
const letter=(t:Tongue,company:Pick<Company,'name'|'contact'>,subject:string,text:string,sign=signature(company as Company)):Said=>({subject:company.name+' · '+subject,body:greet[t]+'\n\n'+text+'\n\n'+bye[t]+'\n'+sign});
const quoted:Record<Tongue,(text:string)=>string>={de:text=>'„'+text+'“',en:text=>'“'+text+'”'};
// Le nom d'un travail : celui que l'artisan a traduit sur son devis, sinon celui du vocabulaire, sinon le français.
const named=(t:Tongue,label:string,q?:Pick<Quote,'tongue'|'also'>)=>quoted[t]((q?.tongue===t&&q.also?.label)||translated(label,t)||label);

// L'envoi d'un devis, sa relance, ou les mots d'après l'accord.
export function quoteLetter(t:Tongue,q:Quote,company:Company,day:string,due=0):Said{
 const number=quoteNumber(q),state=quoteState(q,day),label=named(t,q.label,q),sum=cost(t,q),on=(d:string)=>dated(t,d),said={
 de:{subject:'Angebot '+number,
  agreed:'vielen Dank für Ihre Zustimmung zum Angebot '+number+' ('+label+', '+sum+'). Ein Exemplar finden Sie im Anhang'+(q.withdrawal?', zusammen mit dem Widerrufsformular':'')+'.'+(due?' Die Anzahlung beträgt '+euros(due)+(day<firstPayment(q)?', zahlbar ab dem '+on(firstPayment(q)):'')+'.':'')+' Ich melde mich, um den Termin zu vereinbaren.',
  chase:'ich komme auf das Angebot '+number+' vom '+on(q.date)+' für '+label+' über '+sum+' zurück. Es ist gültig bis '+on(q.until)+'.\n\nHaben Sie eine Frage oder möchten Sie etwas ändern? Wenn es Ihnen zusagt, schicken Sie es mir bitte mit Datum, Unterschrift und dem Vermerk „Bon pour accord“ zurück.',
  waiting:'im Anhang finden Sie das Angebot '+number+' vom '+on(q.date)+' für '+label+' über '+sum+'. Es ist gültig bis '+on(q.until)+'.\n\nWenn Sie einverstanden sind, schicken Sie es mir bitte mit Datum, Unterschrift und dem Vermerk „Bon pour accord“ zurück. Für Fragen bin ich gern erreichbar.',
  over:'das Angebot '+number+' vom '+on(q.date)+' für '+label+' ist seit dem '+on(q.until)+' nicht mehr gültig. Möchten Sie, dass ich Ihnen ein neues erstelle?'},
 en:{subject:'Quote '+number,
  agreed:'Thank you for accepting quote '+number+' ('+label+', '+sum+'). You will find a copy attached'+(q.withdrawal?', with the withdrawal form':'')+'.'+(due?' The deposit to pay is '+euros(due)+(day<firstPayment(q)?', from '+on(firstPayment(q)):'')+'.':'')+' I will get back to you to set the date.',
  chase:'I am getting back to you about quote '+number+' of '+on(q.date)+' for '+label+', for '+sum+'. It is valid until '+on(q.until)+'.\n\nDo you have a question, or something to change? If it suits you, please send it back dated and signed, with the words “Bon pour accord”.',
  waiting:'Please find attached quote '+number+' of '+on(q.date)+' for '+label+', for '+sum+'. It is valid until '+on(q.until)+'.\n\nIf you agree, please send it back dated and signed, with the words “Bon pour accord”. I am available for any question.',
  over:'Quote '+number+' of '+on(q.date)+' for '+label+' expired on '+on(q.until)+'. Would you like me to prepare a new one?'}}[t];
 return letter(t,company,said.subject,state==='agreed'?said.agreed:state!=='waiting'?said.over:chasing(q,day)?said.chase:said.waiting);
}
// Un rendez-vous confirmé, un merci après le travail, ou un paiement qui tarde.
export function visitLetter(t:Tongue,v:Visit,company:Company,left:number):Said{
 const label=named(t,v.label),on=dated(t,v.date),shop=v.place==='workshop'&&company.address.split('\n').map(line=>line.trim()).filter(Boolean).join(', '),
  where={de:v.place==='onsite'?' bei Ihnen':v.place==='remote'?' aus der Ferne':' in unseren Räumen'+(shop?' ('+shop+')':''),en:v.place==='onsite'?' at your address':v.place==='remote'?' remotely':' at our premises'+(shop?' ('+shop+')':'')}[t],
  time=v.minutes<60?v.minutes+{de:' Minuten',en:' minutes'}[t]:Math.floor(v.minutes/60)+' '+({de:v.minutes<120?'Stunde':'Stunden',en:v.minutes<120?'hour':'hours'}[t])+(v.minutes%60?' '+v.minutes%60+{de:' Minuten',en:' minutes'}[t]:'');
 const [subject,text]={
 de:left?['Offene Zahlung','die Zahlung von '+euros(left)+' für die Arbeit vom '+on+' ('+label+') steht nach meinen Unterlagen noch aus. Können Sie mir bestätigen, ob sie bereits erfolgt ist? Falls sich unsere Nachrichten überschnitten haben, betrachten Sie diese Erinnerung bitte als gegenstandslos.']
  :v.state==='devis'?['Ihr Kostenvoranschlag','ich komme auf die Schätzung über '+euros(total(v))+' für '+label+' zurück. Möchten Sie einen Termin vereinbaren?']
  :v.state==='fini'?['Nach unserer Arbeit','vielen Dank für Ihr Vertrauen bei der Arbeit vom '+on+' ('+label+'). Sind Sie mit dem Ergebnis zufrieden?']
  :['Terminbestätigung','ich bestätige unseren Termin am '+on+' um '+clock(t,v.time)+where+' für '+label+'. Planen Sie etwa '+time+' ein. Bitte sagen Sie mir Bescheid, falls Sie verhindert sind.'],
 en:left?['Outstanding payment','Unless I am mistaken, the payment of '+euros(left)+' for the work of '+on+' ('+label+') is still outstanding. Could you confirm whether it has been made? If our messages have crossed, please ignore this reminder.']
  :v.state==='devis'?['Your estimate','I am getting back to you about the estimate of '+euros(total(v))+' for '+label+'. Would you like to arrange an appointment?']
  :v.state==='fini'?['Following our work','Thank you for your trust during the work of '+on+' ('+label+'). Are you happy with the result?']
  :['Appointment confirmation','I confirm our appointment on '+on+' at '+clock(t,v.time)+where+' for '+label+'. Please allow about '+time+'. Kindly let me know if you cannot make it.']}[t];
 return letter(t,company,subject,text);
}
export const arrivalLetter=(t:Tongue,company:Company,by:string,eta:string,link:string):Said=>{
 const who=by&&by!==company.name?by+{de:' von ',en:' from '}[t]+company.name:company.name,at=clock(t,eta);
 return t==='de'?{subject:company.name+' ist unterwegs',body:'Guten Tag,\n\n'+who+' ist unterwegs. Ankunft voraussichtlich gegen '+at+'.\n\nHier können Sie die Ankunft verfolgen:\n'+link+'\n\nBis gleich\n'+company.name}
  :{subject:company.name+' is on the way',body:'Hello,\n\n'+who+' is on the way. Expected arrival at about '+at+'.\n\nTo follow the arrival:\n'+link+'\n\nSee you soon,\n'+company.name};
};
// La réponse à un appel raté. « link » : la page où laisser une demande, vide tant que rien n'est en ligne.
export const missedLetter=(t:Tongue,{name}:Pick<Company,'name'>,link:string):Said=>t==='de'?{subject:'Ihr Anruf',body:'Guten Tag,\n\nleider konnte ich Ihren Anruf nicht annehmen. Ich rufe Sie so bald wie möglich zurück.'+(link?'\n\nSie können mir Ihr Anliegen und Ihren Wunschtermin auch hier mitteilen:\n'+link:'')+'\n\n'+name}
 :{subject:'Your call',body:'Hello,\n\nI could not answer your call. I will call you back as soon as possible.'+(link?'\n\nYou can also leave me your request here, with the day that suits you:\n'+link:'')+'\n\n'+name};
export const visioLetter=(t:Tongue,company:Company,link:string):Said=>t==='de'?{subject:'Das Problem per Video zeigen: '+company.name,body:'Guten Tag,\n\num das Problem vor dem Besuch zu sehen, schlägt Ihnen '+company.name+' ein Video vor. Öffnen Sie diesen Link auf Ihrem Telefon und zeigen Sie es mit der Kamera:\n'+link+'\n\nSie müssen nichts installieren. Der Link gilt '+visioHours+' Stunden, und das Video wird nicht aufgezeichnet.\n\n'+company.name}
 :{subject:'Showing the problem by video: '+company.name,body:'Hello,\n\nTo see the problem before coming, '+company.name+' suggests a video. Open this link on your phone, then show it with your camera:\n'+link+'\n\nThere is nothing to install. The link is valid for '+visioHours+' hours, and the video is not recorded.\n\n'+company.name};
export const payLetter=(t:Tongue,{about,amount,doc,label}:{about:About;amount:number;doc:string;label:string},company:Company,link:string):Said=>{
 const what=named(t,label),sum=euros(amount);
 return t==='de'?letter(t,company,about==='facture'?'Rechnung '+doc:'Angebot '+doc,(about==='facture'?'hier können Sie die Rechnung '+doc+' ('+what+') bezahlen: '+sum+'.'
   :about==='urgence'?'vor meiner Abfahrt sind noch '+sum+' auf Ihrer Karte für '+what+' zu reservieren. Vor dem Ende der Arbeit wird nichts abgebucht.':'hier können Sie Ihr Angebot '+doc+' ('+what+') bezahlen: '+(about==='acompte'?'die Anzahlung von ':'')+sum+'.')+'\n\nMit Karte, hier:\n'+link)
  :letter(t,company,about==='facture'?'Invoice '+doc:'Quote '+doc,(about==='facture'?'Here is how to pay invoice '+doc+' ('+what+'): '+sum+'.'
   :about==='urgence'?'Before I leave, '+sum+' has to be held on your card for '+what+'. Nothing is charged before the work is finished.':'Here is how to pay quote '+doc+' ('+what+'): '+(about==='acompte'?'the deposit of ':'')+sum+'.')+'\n\nBy card, here:\n'+link);
};
// Reprendre contact avec un ancien client. Il dit qui écrit et comment ne plus en recevoir, comme en français.
export const wakeLetter=(t:Tongue,company:Company,last:Visit):Said=>{
 const month=dated(t,last.date,{month:'long',year:'numeric'}),label=named(t,last.label),sign=[signature(company),company.phone].filter(Boolean).join('\n');
 return t==='de'?letter(t,company,'Neuigkeiten','wir haben uns im '+month+' für '+label+' gesehen. Ist seitdem alles in Ordnung?\nWenn Sie wieder etwas brauchen, kann ich Ihnen in den nächsten Wochen einen Termin anbieten.\n\nUm solche Nachrichten nicht mehr zu erhalten, antworten Sie mit STOP.',sign)
  :letter(t,company,'News','We met in '+month+' for '+label+'. Has everything been fine since?\nIf you need anything, I can offer you a date in the coming weeks.\n\nTo stop receiving this type of message, reply STOP.',sign);
};
// L'annonce d'un renouvellement est demandée par la loi : elle part en français, suivie de sa traduction.
export const renewalLetter=(t:Tongue,company:Company,person:Pick<Person,'name'>,c:Contract):Said=>{
 const term=dated(t,c.term),limit=dated(t,shift(c.term,-c.notice)),label=named(t,c.label),rule='────────────────────────────';
 const body=t==='de'?['Guten Tag '+person.name+',','','Ihr Vertrag '+label+' mit '+company.name+' endet am '+term+'. Danach verlängert er sich automatisch.','',rule,'Sie können entscheiden, diesen Vertrag nicht zu verlängern.','Letzter Tag, um uns das mitzuteilen: '+limit+'.',rule,'','Es genügt, uns vor diesem Datum zu schreiben, zum Beispiel als Antwort auf diese Nachricht. Ohne Antwort läuft der Vertrag weiter.','',bye.de,signature(company)]
  :['Hello '+person.name+',','','Your contract '+label+' with '+company.name+' ends on '+term+'. It then renews automatically.','',rule,'You can choose not to renew this contract.','Last day to tell us: '+limit+'.',rule,'','Simply write to us before that date, by replying to this message. Without an answer from you, the contract continues.','',bye.en,signature(company)];
 return {subject:t==='de'?'Ihr Vertrag läuft aus / Votre contrat arrive à son terme':'Your contract is ending / Votre contrat arrive à son terme',body:body.join('\n')+'\n\n\n'+renewalText(company,person,c)};
};
// Où en est une demande de dépannage. Ce que l'artisan a écrit reste en français : un mot technique traduit au hasard tromperait le client.
export const ticketLetter=(t:Tongue,company:Company,k:Ticket):Said=>{
 const label=quoted[t](translated(k.label,t)||k.label),on=dated(t,k.date),by=k.due?dated(t,k.due):'',about=(t==='de'?'Ihre Anfrage vom '+on+' (':'your request of '+on+' (')+label+')';
 const said={de:{ouvert:'wir haben '+about+' erhalten.',encours:'wir kümmern uns um '+about+'.',client:'um bei '+about+' weiterzukommen, warten wir auf Ihre Antwort.',piece:'für '+about+' warten wir auf ein Ersatzteil. Wir melden uns, sobald es da ist.',regle:about+' ist erledigt.'},
  en:{ouvert:'We have received '+about+'.',encours:'We are working on '+about+'.',client:'To move forward on '+about+', we are waiting for your answer.',piece:'For '+about+', we are waiting for a part. We will let you know as soon as it arrives.',regle:'Good news: '+about+' is solved.'}}[t][k.state];
 const more=k.state==='regle'?(k.solution?(t==='de'?'\n\nWas gemacht wurde: ':'\n\nWhat was done: ')+k.solution:'')+(t==='de'?'\n\nWenn das Problem wiederkommt, antworten Sie einfach auf diese Nachricht.':'\n\nIf the problem comes back, simply reply to this message.')
  :by&&k.state!=='client'?(t==='de'?' Wir rechnen damit, dass es bis zum '+by+' gelöst ist.':' We expect to solve it by '+by+'.'):'';
 return letter(t,company,t==='de'?'Ihre Anfrage vom '+on:'Your request of '+on,said+more);
};
export const doorLetter=(t:Tongue,company:Company,link:string,quote?:Quote):Said=>t==='de'
 ?letter(t,company,quote?'Ihr Angebot zum Lesen und Unterschreiben':'Ihr Kundenbereich',(quote?'hier ist Ihr Angebot '+named(t,quote.label,quote)+'. Sie können es lesen, mir eine Frage stellen oder es hier unterschreiben:':'hier ist Ihr Kundenbereich. Dort finden Sie Ihre Angebote, Ihre Rechnungen und den Stand der Arbeiten:')+'\n'+link+'\n\nBeim ersten Öffnen werden Sie nach einem Code gefragt. Dieser Link ist persönlich, behalten Sie ihn für sich.')
 :letter(t,company,quote?'Your quote to read and sign':'Your client area',(quote?'Here is your quote '+named(t,quote.label,quote)+'. You can read it, ask me a question or sign it here:':'Here is your client area. You will find your quotes, your invoices and the progress of the work:')+'\n'+link+'\n\nYou will be asked for a code the first time you open it. This link is personal, please keep it to yourself.');
export const extraLetter=(t:Tongue,q:Quote,job:string,company:Company,link:string):Said=>t==='de'
 ?letter(t,company,'Zusätzliche Arbeiten zur Freigabe','bei Ihrer Arbeit '+named(t,job)+' sind zusätzliche Arbeiten nötig: '+named(t,q.label,q)+', '+cost(t,q)+'.\n\nDie Einzelheiten und Ihre Antwort, hier:\n'+link+'\n\nIch warte auf Ihre Zustimmung, bevor ich anfange.')
 :letter(t,company,'Extra work to approve','Your job '+named(t,job)+' needs extra work: '+named(t,q.label,q)+', '+cost(t,q)+'.\n\nThe details and your answer, here:\n'+link+'\n\nI am waiting for your agreement before starting.');
export const rushLetter=(t:Tongue,q:Quote,v:Pick<Visit,'date'|'time'>,company:Company,link:string):Said=>{
 const more=q.lines.some(l=>l.label.startsWith('Majoration ')),at=dated(t,v.date),sum=cost(t,q),label=named(t,q.label,q);
 return t==='de'?letter(t,company,'Notfallreparatur, Preis zur Freigabe','ich kann am '+at+' gegen '+clock(t,v.time)+' für '+label+' kommen: '+sum+(more?', Zuschlag inbegriffen':'')+'.\n\nDie Einzelheiten und Ihre Antwort, hier:\n'+link+'\n\nIch fahre los, sobald Sie zugestimmt haben.')
  :letter(t,company,'Emergency repair, price to approve','I can come on '+at+' at about '+clock(t,v.time)+' for '+label+': '+sum+(more?', surcharge included':'')+'.\n\nThe details and your answer, here:\n'+link+'\n\nI will leave as soon as you have agreed.');
};
export const reviewLetter=(t:Tongue,company:Company,v:Pick<Visit,'label'>,link:string):Said=>t==='de'
 ?letter(t,company,'Ihre Bewertung','vielen Dank für Ihr Vertrauen bei '+named(t,v.label)+'. Ihre Bewertung hilft den nächsten Kunden bei der Auswahl und hilft mir, besser zu werden. Sie dauert eine Minute, hier:\n'+link)
 :letter(t,company,'Your review','Thank you for your trust for '+named(t,v.label)+'. Your review helps the next clients to choose, and helps me improve. It takes one minute, here:\n'+link);
// Une facture qui attend. « asked » : ce qu'elle demande après un avoir. « left » : ce qui reste dû.
export const billLetter=(t:Tongue,{number,gross,asked,left,due}:{number:string;gross:number;asked:number;left:number;due:string},company:Company):Said=>t==='de'
 ?letter(t,company,'Rechnung '+number,'ich melde mich wegen der Rechnung '+number+' über '+euros(gross)+(asked<gross?', durch eine Gutschrift auf '+euros(asked)+' gesenkt':'')+(left<asked?', davon sind '+euros(left)+' noch offen':'')+', fällig am '+dated(t,due)+'. Falls Sie bereits bezahlt haben, betrachten Sie diese Nachricht bitte als gegenstandslos.')
 :letter(t,company,'Invoice '+number,'I am contacting you about invoice '+number+' of '+euros(gross)+(asked<gross?', reduced to '+euros(asked)+' by a credit note':'')+(left<asked?', of which '+euros(left)+' is still to be paid':'')+', due on '+dated(t,due)+'. If you have already paid, please ignore this message.');
export const paperLetter=(t:Tongue,company:Company,label:string,link:string):Said=>t==='de'
 ?letter(t,company,label,'hier ist „'+label+'“, dreißig Tage lang abrufbar:\n'+link):letter(t,company,label,'Here is “'+label+'”, available for thirty days:\n'+link);
