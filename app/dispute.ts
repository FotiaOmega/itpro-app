import {daysApart,siteOf} from './activity';
import {signature,type Company} from './company';
import {billName,billTotal,currentBills,type Bill,type Book} from './invoicing';
import {abouts,ways,type Row} from './kinds';
import {euros,pretty,quoteNumber,today,type Quote,type Store,type Visit} from './model';
import {parisTime} from './paris';
import {deviceName} from './traces';
import {actions,balance,paymentNumber,paymentsOf} from './payments';
import {fixedFee,lateFees,owedSteps,type Late} from './penalties';
import {agreementText,quoteTotal} from './quotes';
import type {Photo} from './photos';
import type {Seller} from './seller';
import {jobFor} from './words';

// Le dossier d'un litige. Il ne juge rien : il remet dans l'ordre ce que les fiches ont gardé, calcule ce que la loi fixe, et propose un courrier type.
export type Dispute=Row<'dispute'>;
export type Counsel=Row<'counsel'>;

// Un fait de la frise. « time » : l'heure de Paris, vide quand la fiche ne garde que le jour. « ids » : ce qu'il montre, pour pouvoir l'écarter.
// « proof » : le détail technique d'un accord, pour le PDF. L'écran ne le montre pas.
export type Fact={day:string;time:string;proof?:string;kind:'quote'|'job'|'photo'|'talk'|'bill'|'money'|'letter';title:string;text:string;ids:string[];last?:boolean};
const parisDay=(at:string)=>today(new Date(at)),lines=(...all:(string|false|undefined)[])=>all.filter(Boolean).join('\n');

export const disputeFor=(rows:Store,visit:string)=>rows.more.dispute.find(d=>d.visitId===visit);
const billOf=(book:Book,visit:string)=>currentBills(book).get(visit);
export function timeline({rows,book,photos,company,dispute}:{rows:Store;book:Book;photos:Photo[];company:Company;dispute:Dispute}):Fact[]{
 const v=rows.visits.find(x=>x.id===dispute.visitId),skip=new Set(dispute.skip),facts:Fact[]=[],add=(day:string,kind:Fact['kind'],title:string,text='',more:Partial<Fact>={})=>facts.push({day,time:'',kind,title,text,ids:[],...more});
 if(!v)return [];
 const quotes=rows.quotes.filter(q=>q.id===v.quote||q.job===v.id),own=book.docs.filter(b=>b.draft.visitId===v.id),bill=billOf(book,v.id),start=[v.date,...quotes.map(q=>q.date)].sort()[0];
 for(const q of quotes)tellQuote(q,add);
 const job=jobFor(company.trade),site=siteOf(v,rows.quotes,rows.people.find(p=>p.id===v.clientId));
 add(v.date,'job',job.name[0].toUpperCase()+job.name.slice(1),lines(v.label,site.join(', ')),{time:v.time});
 if(v.state==='fini'&&(v.work||v.signature))add(v.date,'job',v.signature?'Compte rendu signé par '+v.signer:'Compte rendu écrit, sans signature',v.work,{last:true});
 // Les photos d'un même moment et d'un même jour se lisent ensemble, à l'heure de la première.
 const sets=new Map<string,Photo[]>(),when={before:'avant',during:'pendant',after:'après'};
 for(const p of photos)if(p.visit===v.id&&!skip.has(p.id))sets.set(parisDay(p.at)+p.when,[...sets.get(parisDay(p.at)+p.when)??[],p]);
 for(const list of sets.values()){
  const [first,...rest]=list.sort((a,b)=>a.at.localeCompare(b.at)),last=rest.at(-1);
  add(parisDay(first.at),'photo',list.length+(rest.length?' photos ':' photo ')+when[first.when]+' les travaux',last?'Prises entre '+parisTime(first.at)+' et '+parisTime(last.at)+'.':'Prise à '+parisTime(first.at)+'.',{time:parisTime(first.at),ids:list.map(p=>p.id)});
 }
 for(const f of rows.more.feed)if(f.visitId===v.id)add(f.date,'talk','Nouvelle donnée au client',f.text);
 // Les échanges d'un client ne disent pas toujours de quel travail ils parlent : ceux d'avant ce chantier n'y sont pas, et l'artisan écarte les autres.
 for(const e of rows.more.exchange)if(e.clientId===v.clientId&&e.date>=start&&!skip.has(e.id))add(e.date,'talk',ways[e.way],e.notes,{time:e.time,ids:[e.id]});
 for(const a of rows.more.ask)if(a.clientId===v.clientId&&a.date>=start&&!skip.has(a.id)&&a.about!=='accord'&&a.about!=='besoin')add(a.date,'talk',a.from==='client'?abouts[a.about]+' du client':'Réponse de l’entreprise',a.text,{time:a.time,ids:[a.id]});
 for(const b of own)add(b.day,'bill',billName(b)+' '+b.number,b.kind==='credit'?b.reason:lines(euros(billTotal(b))+(b.deposits?.length?', acomptes déduits':'')+', à payer avant le '+pretty(b.draft.due)+'.'));
 if(bill)add(bill.draft.due,'bill','Échéance de la facture '+bill.number);
 for(const p of [...paymentsOf(rows,v.id),...(v.quote?paymentsOf(rows,v.quote):[])])add(p.day,'money',(p.action==='take'?actions.take:actions[p.action])+' '+paymentNumber(p),lines(euros(Math.abs(p.amount))+(p.method?', '+p.method:'')+'.',p.reason));
 if(dispute.sent)add(dispute.sent,'letter','Mise en demeure envoyée',dispute.tracking?'Recommandé n° '+dispute.tracking+'.':'');
 if(dispute.received)add(dispute.received,'letter','Mise en demeure reçue');
 if(dispute.passed)add(dispute.passed,'letter','Dossier transmis',rows.more.counsel.find(c=>c.id===dispute.counselId)?.label??'');
 return facts.map((f,i)=>({f,i})).sort((a,b)=>a.f.day.localeCompare(b.f.day)||Number(!!a.f.last)-Number(!!b.f.last)||a.f.time.localeCompare(b.f.time)||a.i-b.i).map(({f})=>f);
}
type Add=(day:string,kind:Fact['kind'],title:string,text?:string,more?:Partial<Fact>)=>void;
function tellQuote(q:Quote,add:Add){
 const number=quoteNumber(q),name=q.job?'Travaux en plus, devis '+number:'Devis '+number,{proof}=q;
 if(!q.job)add(q.date,'quote',name+' établi',lines(q.label+', '+euros(quoteTotal(q))+'.','Valable jusqu’au '+pretty(q.until)+'.'));
 if(q.chased)add(q.chased,'quote',name+' relancé');
 if(q.accepted){
  const [,...all]=agreementText(q),said=all.filter(line=>!line.startsWith('Empreinte')),{device='',hash=''}=proof??{};
  add(q.accepted,'quote',q.job?'Travaux en plus acceptés par '+q.signer+', devis '+number:'Devis '+number+' accepté par '+q.signer,
   lines(q.label+', '+euros(quoteTotal(q))+'.',...said,device&&'Appareil\u00a0: '+deviceName(device),proof?.ip&&'Adresse internet\u00a0: '+proof.ip),
   // Un accord écrit se note parfois le lendemain : son heure n'est alors pas celle de l'enregistrement.
   {time:proof&&!proof.restored&&parisDay(proof.at)===q.accepted?parisTime(proof.at):'',proof:lines(hash&&'Empreinte\u00a0: '+hash,device&&device!==deviceName(device)&&'Navigateur\u00a0: '+device)});
 }
 if(q.refused)add(q.refused,'quote',name+(q.accepted?' abandonné par le client':' refusé par le client'));
}

// Ce que le client doit aujourd'hui : le reste de la facture, les pénalités de la loi, et leur total. Rien sans facture.
export type Claim={visit:Visit;bill:Bill;owed:number;business:boolean;late:Late;all:number};
export function claimOf(rows:Store,book:Book,dispute:Pick<Dispute,'visitId'|'received'>,day:string):Claim|null{
 const visit=rows.visits.find(v=>v.id===dispute.visitId),bill=visit&&billOf(book,visit.id);
 if(!visit||!bill)return null;
 const {owed}=balance(rows,visit,book.docs),{business}=bill.draft,late=lateFees({steps:owedSteps(rows,visit,book.docs,bill),due:bill.draft.due,business,notice:dispute.received,day});
 return {visit,bill,owed,business,late,all:owed+late.total};
}
// Les travaux pour qui un dossier peut s'ouvrir : une facture échue, un reste à payer, et pas encore de dossier.
export const disputable=(rows:Store,book:Book,day:string)=>rows.visits.flatMap(visit=>{
 const bill=billOf(book,visit.id),{owed}=balance(rows,visit,book.docs);
 return bill&&owed>0&&bill.draft.due<day&&!disputeFor(rows,visit.id)?[{visit,bill,owed,late:daysApart(day,bill.draft.due)}]:[];
}).sort((a,b)=>b.late-a.late);

// La mise en demeure. Un courrier type, que l'artisan relit et corrige : il ne dit que ce que la loi fixe pour tout le monde.
export const delays={8:'huit jours',15:'quinze jours'} as const;
export type Delay=keyof typeof delays;
export function noticeText({claim:{visit,bill,owed,business,late},issuer,company,delay,day,chased}:{claim:Claim;issuer:Seller;company:Company;delay:Delay;day:string;chased:string[]}){
 const chase=chased.length?'Ma relance du '+pretty(chased.at(-1)!)+' est restée sans effet.':'',label=visit.label;
 const fees=business
  ?'S’y ajoutent de plein droit, au '+pretty(day)+', '+euros(late.interest)+' de pénalités de retard et '+euros(fixedFee)+' d’indemnité forfaitaire pour frais de recouvrement (articles L. 441-10 et D. 441-5 du code de commerce). Les pénalités courent jusqu’au paiement complet.'
  :'À partir de la réception de cette lettre, la somme due porte intérêt au taux légal (articles 1231-6 et 1344-1 du code civil).';
 return {subject:'Mise en demeure de payer la facture '+bill.number,body:[
  'Madame, Monsieur,',
  'Le '+pretty(bill.day)+', je vous ai adressé la facture '+bill.number+(label?' («\u00a0'+label+'\u00a0»)':'')+', d’un montant de '+euros(billTotal(bill))+', à payer avant le '+pretty(bill.draft.due)+'.',
  ['À ce jour, il reste '+euros(owed)+' à payer.',chase].filter(Boolean).join(' '),
  'Par cette lettre, qui vaut mise en demeure, je vous demande de payer cette somme dans un délai de '+delays[delay]+' à compter de la réception.',
  fees,
  'Pour payer\u00a0:\n'+issuer.instructions+'\nRappelez le numéro '+bill.number+'.',
  'Si vous contestez cette somme, répondez-moi par écrit dans ce délai, en disant pourquoi.'+(!business&&issuer.mediator?' Vous pouvez aussi saisir gratuitement le médiateur de la consommation\u00a0: '+issuer.mediator+'.':''),
  'Sans paiement ni réponse, je pourrai saisir la justice sans autre rappel.',
  'Veuillez agréer, Madame, Monsieur, mes salutations distinguées.',
  signature(company)
 ].join('\n\n')};
}
// Les relances déjà faites après l'échéance, pour la lettre : seulement ce que les fiches gardent.
export const chasesOf=(rows:Store,{bill,visit}:Pick<Claim,'bill'|'visit'>)=>rows.more.exchange.filter(e=>e.clientId===visit.clientId&&e.date>bill.draft.due&&e.way!=='note').map(e=>e.date).sort();

// Du plus proche au plus loin : le département de l'entreprise, sa région, puis le reste de la France. Sans adresse connue, on part de l'Alsace.
// Les régions de l'Insee, par leurs départements. L'Alsace passe devant dans le Grand Est.
const areas=['67,68','08,10,51,52,54,55,57,88','75,77,78,91,92,93,94,95','18,28,36,37,41,45','21,25,39,58,70,71,89,90','14,27,50,61,76','02,59,60,62,80','44,49,53,72,85','22,29,35,56','16,17,19,23,24,33,40,47,64,79,86,87','09,11,12,30,31,32,34,46,48,65,66,81,82','01,03,07,15,26,38,42,43,63,69,73,74','04,05,06,13,83,84','2A,2B'].map(list=>list.split(','));
const isAlsace=(d:string)=>areas[0].includes(d),isEast=(d:string)=>areas[1].includes(d)||isAlsace(d);
export function deptOf(address:string){
 const code=address.match(/\b(\d{5})\s+\p{L}/u)?.[1]??'';
 return code.startsWith('20')?(code<'20200'?'2A':'2B'):/^9[78]/.test(code)?code.slice(0,3):code.slice(0,2);
}
export function nearest<C extends Pick<Counsel,'dept'|'label'>>(list:C[],address:string):C[]{
 const home=deptOf(address)||'',rank=(d:string)=>!d?9:d===home?0:areas.some(a=>a.includes(d)&&a.includes(home))?1:isEast(home)||!home?isAlsace(d)?2:isEast(d)?3:4:4;
 return [...list].sort((a,b)=>rank(a.dept)-rank(b.dept)||a.label.localeCompare(b.label,'fr'));
}

// Une lettre partie depuis plus de quinze jours, sans suite notée : le litige revient sur l'accueil.
export const stalledDisputes=(rows:Pick<Store,'more'>,day:string)=>rows.more.dispute.filter(d=>d.state==='lettre'&&!!d.sent&&daysApart(day,d.received||d.sent)>=15);
// Ce que l'artisan envoie avec le dossier. Il relit et envoie lui-même.
export const passText=(company:Company,v:Pick<Visit,'label'>,link:string)=>({subject:company.name+' · Dossier de litige à lire',
 body:'Bonjour,\n\nJe vous transmets le dossier d’un litige avec un client, pour le travail «\u00a0'+v.label+'\u00a0». Il réunit le devis, les photos, les échanges, la facture et le décompte de ce qui est dû.\n\n'+(link?'Pour le lire, pendant trente jours\u00a0:\n'+link:'Vous le trouverez en pièce jointe.')+'\n\nPouvez-vous me dire si cette affaire est pour vous, et à quel prix\u00a0?\n\nBien cordialement,\n'+signature(company)+(company.phone?'\n'+company.phone:'')});
