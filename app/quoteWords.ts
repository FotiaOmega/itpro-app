import {amounts,rateText,sums,unitPrice} from './lines';
import {certified,prepaid,type Bill} from './invoicing';
import {euros,quoteNumber,type Quote} from './model';
import {agreementText,quoteTerms,type Parties,type Terms} from './quotes';
import {franchiseText,legalName,untaxed,type Seller} from './seller';
import {counted,dated,type Tongue} from './tongues';
import {us} from './withdrawal';

// Un devis dans la langue du client. Il suit les règles du devis français (« quotes.ts »), avec d'autres mots : mêmes montants, mêmes dates, mêmes mentions.
// Ce que l'artisan n'a pas traduit reste en français, avec un astérisque : le client sait qu'il lit l'original.
// La rétractation et son formulaire reprennent les modèles officiels de la directive 2011/83/UE (annexe I) dans chaque langue. Un juriste et un traducteur doivent les relire (docs/lancement.md).
type Sheet={name:string;note:string;left:string;dated:(day:string)=>string;firm:string;client:string;place:string;home:string;workshop:string;remote:string;item:string;qty:string;price:string;gross:string;vat:string;total:string;
 tax:(rate:string,sum:string)=>string;net:string;all:string;rights:string;form:string;early:string;notice:(q:Quote,s:Seller)=>string[];lines:(q:Quote,s:Seller)=>string[];terms:Terms};
const legalFree:Record<Tongue,(day:string)=>string>={de:day=>'Keine MwSt., Kleinunternehmerregelung nach französischem Recht ('+franchiseText(day)+').',en:day=>'No VAT charged, small business exemption under French law ('+franchiseText(day)+').'};
// Les mentions de la directive 2006/112/CE (article 226, 11 bis) dans chaque langue, à côté du mot français que la loi demande.
const owedByClient:Record<Tongue,string>={de:'Autoliquidation\u00a0: Steuerschuldnerschaft des Leistungsempfängers.',en:'Autoliquidation\u00a0: Reverse charge, VAT is payable by the customer.'};
export const sheets:Record<Tongue,Sheet>={
 de:{name:'Angebot',note:'Übersetzung zur Information. Verbindlich ist allein der französische Text.',left:'* Nicht übersetzt.',dated:day=>'Erstellt am '+day,firm:'Betrieb',client:'Kunde',place:'Ort: ',home:'beim Kunden',workshop:'in unseren Räumen',remote:'aus der Ferne',
  item:'Bezeichnung',qty:'Menge',price:'Einzelpreis',gross:'Einzelpreis inkl. MwSt.',vat:'MwSt.',total:'Gesamt',tax:(rate,sum)=>'MwSt. '+rate+' auf '+sum,net:'Summe netto',all:'Gesamtbetrag inkl. MwSt.',rights:'Widerrufsrecht',form:'Widerrufsformular',
  early:'Ich verlange, dass die Leistung vor Ablauf der vierzehntägigen Widerrufsfrist beginnt. Mir ist bekannt, dass ich dieses Recht verliere, sobald die Leistung vollständig erbracht ist.',
  notice:(q,s)=>{const goods=q.withdrawal==='goods';return [
   'Sie haben das Recht, binnen vierzehn Tagen ohne Angabe von Gründen diesen Vertrag zu widerrufen.',
   'Die Widerrufsfrist beträgt vierzehn Tage ab dem Tag'+(goods?', an dem Sie oder ein von Ihnen benannter Dritter, der nicht der Beförderer ist, die Waren in Besitz genommen haben bzw. hat.':' des Vertragsabschlusses.'),
   'Um Ihr Widerrufsrecht auszuüben, müssen Sie uns ('+us(s,s.phone??'')+') mittels einer eindeutigen Erklärung (z. B. ein mit der Post versandter Brief oder E-Mail) über Ihren Entschluss, diesen Vertrag zu widerrufen, informieren. Sie können dafür das beigefügte Muster-Widerrufsformular verwenden, das jedoch nicht vorgeschrieben ist.',
   ...(q.shared?['Sie können Ihr Widerrufsrecht auch online '+(q.job?'':'in Ihrem Kundenbereich ')+'ausüben, mit dem Link, den wir Ihnen geschickt haben, über die Schaltfläche „Vertrag hier widerrufen“. Wenn Sie diese Online-Funktion nutzen, übermitteln wir Ihnen unverzüglich auf einem dauerhaften Datenträger (z. B. per E-Mail) eine Eingangsbestätigung mit dem Inhalt Ihres Widerrufs sowie dem Datum und der Uhrzeit seines Eingangs.']:[]),
   'Zur Wahrung der Widerrufsfrist reicht es aus, dass Sie die Mitteilung über die Ausübung des Widerrufsrechts vor Ablauf der Widerrufsfrist absenden.',
   'Wenn Sie diesen Vertrag widerrufen, haben wir Ihnen alle Zahlungen, die wir von Ihnen erhalten haben, einschließlich der Lieferkosten (mit Ausnahme der zusätzlichen Kosten, die sich daraus ergeben, dass Sie eine andere Art der Lieferung als die von uns angebotene, günstigste Standardlieferung gewählt haben), unverzüglich und spätestens binnen vierzehn Tagen ab dem Tag zurückzuzahlen, an dem die Mitteilung über Ihren Widerruf dieses Vertrags bei uns eingegangen ist. Für diese Rückzahlung verwenden wir dasselbe Zahlungsmittel, das Sie bei der ursprünglichen Transaktion eingesetzt haben, es sei denn, mit Ihnen wurde ausdrücklich etwas anderes vereinbart; in keinem Fall werden Ihnen wegen dieser Rückzahlung Entgelte berechnet.',
   ...(goods?['Wir holen die Waren ab. Wir tragen die Kosten der Rücksendung der Waren. Sie müssen für einen etwaigen Wertverlust der Waren nur aufkommen, wenn dieser Wertverlust auf einen zur Prüfung der Beschaffenheit, Eigenschaften und Funktionsweise der Waren nicht notwendigen Umgang mit ihnen zurückzuführen ist.']:[]),
   'Haben Sie verlangt, dass die Dienstleistungen während der Widerrufsfrist beginnen sollen, so haben Sie uns einen angemessenen Betrag zu zahlen, der dem Anteil der bis zu dem Zeitpunkt, zu dem Sie uns von der Ausübung des Widerrufsrechts hinsichtlich dieses Vertrags unterrichten, bereits erbrachten Dienstleistungen im Vergleich zum Gesamtumfang der im Vertrag vorgesehenen Dienstleistungen entspricht.'
  ]},
  lines:(q,s)=>['(Wenn Sie den Vertrag widerrufen wollen, dann füllen Sie bitte dieses Formular aus und senden Sie es zurück.)','An: '+us(s,''),
   'Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über den Kauf der folgenden Waren (*)/die Erbringung der folgenden Dienstleistung (*): Angebot '+(quoteNumber(q)?quoteNumber(q)+', ':'')+'„'+q.label+'“',
   'Bestellt am (*)/erhalten am (*)\u00a0:','Name des/der Verbraucher(s)\u00a0:','Anschrift des/der Verbraucher(s)\u00a0:','Unterschrift des/der Verbraucher(s) (nur bei Mitteilung auf Papier)\u00a0:','Datum\u00a0:','(*) Unzutreffendes streichen.'],
  terms:{day:d=>dated('de',d),fee:(sum,until)=>'Preis dieses Angebots: '+sum+'. Gültig bis '+until+'.',free:until=>'Kostenloses Angebot, gültig bis '+until+'.',
   timing:'Ausführung: ',deposit:(rate,sum,later)=>'Anzahlung'+(later?'':' bei Auftragserteilung')+': '+rate+'\u00a0%, das sind '+sum+(later?', zahlbar ab dem achten Tag nach der Unterschrift':'')+'.',
   urgent:'Vom Kunden angeforderte Notfallreparatur. Für Arbeiten und Teile, die für den Notfall unbedingt nötig sind, hat ein Verbraucher kein Widerrufsrecht (französisches Verbrauchergesetzbuch, Artikel L221-28, 8°).',
   hold:sum=>'Vor der Abfahrt werden '+sum+' auf der Karte des Kunden reserviert, ohne Abbuchung. Der reservierte Betrag wird nach Abschluss der Arbeit eingezogen oder freigegeben.',
   franchise:legalFree.de,reverse:owedByClient.de,pay:'Zahlung: ',card:'mit Karte, nach Abschluss der Arbeit',waste:'Bauabfälle: ',
   only:rate=>'Arbeiten zu '+rate+': ',certificate:(name,saving)=>'Ich, '+name+', bestätige mit meiner Unterschrift, dass die ausgeführten Arbeiten Wohnräume betreffen, die seit mehr als zwei Jahren fertiggestellt sind, und dass sie innerhalb von höchstens zwei Jahren weder zur Errichtung eines neuen Gebäudes im Sinne von Artikel 257 des französischen Steuergesetzbuchs (CGI) führen noch die Geschossfläche der bestehenden Räume um mehr als 10\u00a0% vergrößern'+(saving?'. Es handelt sich um Arbeiten zur energetischen Sanierung':'')+'.',
   insurance:'Betriebshaftpflichtversicherung: ',mediator:'Verbraucherschlichtungsstelle: ',
   agreed:(day,signer)=>'Einverstanden, am '+day+' · '+signer,order:'Bestellnummer des Kunden: ',early:'Auf Wunsch des Kunden beginnt die Leistung vor Ablauf der vierzehntägigen Widerrufsfrist. Ihm ist bekannt, dass er dieses Recht verliert, sobald die Leistung vollständig erbracht ist.',
   written:'Zustimmung schriftlich erteilt, vom Betrieb aufbewahrt.',link:'Online angenommen, mit dem vom Betrieb geschickten Link.',remote:(to,day,time)=>'Aus der Ferne unterschrieben, nach einem an '+to+' geschickten und am '+day+' um '+time+' eingegebenen Code.',
   proof:(day,time,restored)=>'Zustimmung von Arwetowa am '+day+' um '+time+' aufgezeichnet'+(restored&&', am '+restored+' aus einer Sicherung wiederhergestellt')+'.',print:'Prüfsumme: '}},
 en:{name:'Quote',note:'Translation for information. Only the French text is binding.',left:'* Not translated.',dated:day=>'Issued on '+day,firm:'Business',client:'Client',place:'Place: ',home:'at the client’s address',workshop:'at our premises',remote:'remotely',
  item:'Description',qty:'Quantity',price:'Unit price',gross:'Unit price incl. VAT',vat:'VAT',total:'Total',tax:(rate,sum)=>'VAT '+rate+' on '+sum,net:'Total excl. VAT',all:'Total incl. VAT',rights:'Right of withdrawal',form:'Withdrawal form',
  early:'I ask for the service to begin before the end of the fourteen-day withdrawal period. I know that I lose this right once the service has been fully performed.',
  notice:(q,s)=>{const goods=q.withdrawal==='goods';return [
   'You have the right to withdraw from this contract within 14 days without giving any reason.',
   'The withdrawal period will expire after 14 days from the day '+(goods?'on which you acquire, or a third party other than the carrier and indicated by you acquires, physical possession of the goods.':'of the conclusion of the contract.'),
   'To exercise the right of withdrawal, you must inform us ('+us(s,s.phone??'')+') of your decision to withdraw from this contract by an unequivocal statement (e.g. a letter sent by post or e-mail). You may use the attached model withdrawal form, but it is not obligatory.',
   ...(q.shared?['You can also exercise your right of withdrawal online '+(q.job?'':'in your client area ')+'with the link we sent you, using the button “Withdraw from contract here”. If you use this online function, we will communicate to you without undue delay an acknowledgement of receipt of the withdrawal on a durable medium (e.g. by e-mail), including its content and the date and time of its submission.']:[]),
   'To meet the withdrawal deadline, it is sufficient for you to send your communication concerning your exercise of the right of withdrawal before the withdrawal period has expired.',
   'If you withdraw from this contract, we shall reimburse to you all payments received from you, including the costs of delivery (with the exception of the supplementary costs resulting from your choice of a type of delivery other than the least expensive type of standard delivery offered by us), without undue delay and in any event not later than 14 days from the day on which we are informed about your decision to withdraw from this contract. We will carry out such reimbursement using the same means of payment as you used for the initial transaction, unless you have expressly agreed otherwise; in any event, you will not incur any fees as a result of such reimbursement.',
   ...(goods?['We will collect the goods. We will bear the cost of returning the goods. You are only liable for any diminished value of the goods resulting from the handling other than what is necessary to establish the nature, characteristics and functioning of the goods.']:[]),
   'If you requested to begin the performance of services during the withdrawal period, you shall pay us an amount which is in proportion to what has been provided until you have communicated us your withdrawal from this contract, in comparison with the full coverage of the contract.'
  ]},
  lines:(q,s)=>['(Complete and return this form only if you wish to withdraw from the contract.)','To: '+us(s,''),
   'I/We (*) hereby give notice that I/We (*) withdraw from my/our (*) contract of sale of the following goods (*)/for the provision of the following service (*): quote '+(quoteNumber(q)?quoteNumber(q)+', ':'')+'“'+q.label+'”',
   'Ordered on (*)/received on (*)\u00a0:','Name of consumer(s)\u00a0:','Address of consumer(s)\u00a0:','Signature of consumer(s) (only if this form is notified on paper)\u00a0:','Date\u00a0:','(*) Delete as appropriate.'],
  terms:{day:d=>dated('en',d),fee:(sum,until)=>'Price of this quote: '+sum+'. Valid until '+until+'.',free:until=>'Free quote, valid until '+until+'.',
   timing:'Timing: ',deposit:(rate,sum,later)=>'Deposit'+(later?'':' on ordering')+': '+rate+'\u00a0%, that is '+sum+(later?', payable from the eighth day after signing':'')+'.',
   urgent:'Emergency repair requested by the client. A consumer has no withdrawal period for the work and parts strictly necessary for the emergency (French Consumer Code, article L221-28, 8°).',
   hold:sum=>'Before departure, '+sum+' is held on the client’s card, without being charged. The amount held is collected once the work is finished, or released.',
   franchise:legalFree.en,reverse:owedByClient.en,pay:'Payment: ',card:'by card, once the work is finished',waste:'Site waste: ',
   only:rate=>'Work at '+rate+': ',certificate:(name,saving)=>'I, the undersigned '+name+', certify that the work concerns residential premises completed more than two years ago, and that over a period of two years at most it will neither contribute to the production of a new building within the meaning of article 257 of the French Tax Code (CGI) nor increase the floor area of the existing premises by more than 10\u00a0%'+(saving?'. The work is energy renovation work':'')+'.',
   insurance:'Professional insurance: ',mediator:'Consumer mediator: ',
   agreed:(day,signer)=>'Agreed, on '+day+' · '+signer,order:'Client’s purchase order: ',early:'At the client’s request, the service begins before the end of the fourteen-day withdrawal period. The client knows that this right is lost once the service has been fully performed.',
   written:'Agreement given in writing, kept by the business.',link:'Accepted online, with the link sent by the business.',remote:(to,day,time)=>'Signed remotely, after a code sent to '+to+' and typed on '+day+' at '+time+'.',
   proof:(day,time,restored)=>'Agreement recorded by Arwetowa on '+day+' at '+time+(restored&&', restored from a backup on '+restored)+'.',print:'Fingerprint: '}}
};
// « Véhicule : Renault Clio, AB-123-CD, 84 000 km au compteur » (« followed.ts »). Un nom propre ne se traduit pas, les mots autour, oui. Un texte écrit à la main reste tel quel.
const followedNames:Record<Tongue,Record<string,string>>={de:{Véhicule:'Fahrzeug',Appareil:'Gerät',Élément:'Bauteil',Animal:'Tier'},en:{Véhicule:'Vehicle',Appareil:'Appliance',Élément:'Item',Animal:'Animal'}};
export function objectIn(tongue:Tongue,text:string){
 const [,name='',rest='']=text.match(/^(\S+)\s:\s(.*)$/)??[],de=tongue==='de';
 if(!Object.hasOwn(followedNames[tongue],name))return text;
 return followedNames[tongue][name]+': '+rest.replace(/, nº /,de?', Nr. ':', no. ').replace(/, réf\. /,de?', Ref. ':', ref. ').replace(/, (\d[\d\s]*km) au compteur$/,de?', Kilometerstand $1':', odometer reading $1');
}
const or=(text:string,also='')=>also||(text&&text+' *');
// Le devis avec les mots du client à la place des siens. Un astérisque marque ce qui est resté en français.
export const spoken=(q:Quote):Quote=>({...q,label:or(q.label,q.also?.label),timing:or(q.timing,q.also?.timing),waste:or(q.waste,q.also?.waste),note:or(q.note,q.also?.note),lines:q.lines.map(l=>({...l,label:or(l.label,l.also)}))});
// Tout ce qu'une feuille traduite montre, à l'écran comme dans le PDF.
export function translation(q:Quote,s:Seller,buyer:string){
 if(!q.tongue)return null;
 const w=sheets[q.tongue],t=spoken(q),taxed=!untaxed(s,q),{net,gross,byRate}=sums(q.lines),{terms}=w,all=quoteTerms(t,s,buyer,terms);
 return {w,taxed,tongue:q.tongue,title:w.name+' '+quoteNumber(q),label:t.label,object:q.object?objectIn(q.tongue,q.object):'',dated:w.dated(terms.day(q.date)),place:w.place+(q.place==='onsite'?q.address.replace(/\s*\n\s*/g,', ')||w.home:q.place==='workshop'?w.workshop:w.remote),
  lines:t.lines.map(l=>({label:l.label,qty:counted(q.tongue!,l),unit:unitPrice(l.unit),rate:taxed?rateText(l.rate):'',total:euros(amounts(l).gross)})),
  totals:taxed?[{label:w.net,value:euros(net)},...[...byRate].map(([rate,part])=>({label:w.tax(rateText(rate),euros(part.net)),value:euros(part.tax)})),{label:w.all,value:euros(gross),strong:true}]:[{label:q.reverse?w.net:w.total,value:euros(gross),strong:true}],
  terms:all,agreed:q.accepted?agreementText(q,terms):[],rights:q.withdrawal?w.notice(t,s):[],form:q.withdrawal?w.lines(t,s):[],partial:[t.label,...all,...t.lines.map(l=>l.label)].some(text=>text.endsWith(' *'))};
}
export type Translation=NonNullable<ReturnType<typeof translation>>;
export type {Parties};
export const firmLines=(s:Seller,w:Pick<Sheet,'vat'>)=>[legalName(s),s.address,'SIREN '+s.siren,s.vatId?w.vat+' '+s.vatId:'',s.phone??'',s.email].filter(Boolean);

// L'essentiel d'une facture dans la langue du client : ce que c'est, combien, jusqu'à quand et comment. La facture elle-même est en français.
const gist:Record<Tongue,{note:string;names:Record<'invoice'|'deposit'|'credit',string>;of:(day:string)=>string;about:(number:string,day:string)=>string;pay:(sum:string,until:string)=>string;taken:(sum:string,day:string)=>string;back:(sum:string)=>string;less:(sum:string)=>string;vat:(sum:string)=>string}>={
 de:{note:'Auf Deutsch, zur Information. Verbindlich ist allein der französische Text.',names:{invoice:'Rechnung',deposit:'Anzahlungsrechnung',credit:'Gutschrift'},of:day=>' vom '+day,about:(number,day)=>' zur Rechnung '+number+' vom '+day,
  pay:(sum,until)=>'Zu zahlen: '+sum+', bis '+until+'.',taken:(sum,day)=>'Anzahlung: '+sum+', bezahlt am '+day+'.',back:sum=>'Betrag der Gutschrift: '+sum+'.',less:sum=>'Bereits abgezogen: '+sum+'.',vat:sum=>'Darin enthaltene MwSt.: '+sum+'.'},
 en:{note:'In English, for information. Only the French text is binding.',names:{invoice:'Invoice',deposit:'Deposit invoice',credit:'Credit note'},of:day=>' of '+day,about:(number,day)=>' for invoice '+number+' of '+day,
  pay:(sum,until)=>'To pay: '+sum+', by '+until+'.',taken:(sum,day)=>'Deposit: '+sum+', paid on '+day+'.',back:sum=>'Amount credited: '+sum+'.',less:sum=>'Already deducted: '+sum+'.',vat:sum=>'VAT included: '+sum+'.'}
};
export function billWords(b:Bill):string[]{
 const {draft:d,issuer:s}=b;if(!d.tongue)return [];
 const w=gist[d.tongue],day=(at:string)=>dated(d.tongue!,at),credit=b.kind==='credit',less=prepaid(b),whole=sums(d.lines),sum=euros(whole.gross-less.gross);
 return [w.note,w.names[credit?'credit':b.deposit?'deposit':'invoice']+' '+b.number+w.of(day(b.day))+(credit?w.about(b.original,day(b.originalDay||b.day)):'')+'.',
  ...(d.object?[objectIn(d.tongue,d.object)]:[]),credit?w.back(sum):b.deposit?w.taken(sum,day(b.deposit.day)):w.pay(sum,day(d.due)),
  ...(less.gross&&!credit?[w.less(euros(less.gross))]:[]),
  s.tax==='franchise'?legalFree[d.tongue](b.day):d.reverse?owedByClient[d.tongue]:w.vat(euros(whole.tax-less.tax)),
  ...(credit||b.deposit?[]:[sheets[d.tongue].terms.pay+s.instructions]),...certified(b,sheets[d.tongue].terms)];
}
