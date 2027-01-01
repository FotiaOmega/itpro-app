import {csv} from './activity';
import {addMonths} from './dates';
import {currentBills,emptyBook,operations,prepaid,type Bill} from './invoicing';
import {rateText,sums} from './lines';
import {shift,type Person,type Store} from './model';
import {euro,live} from './payments';

// La facture électronique, d'après les règles de l'administration relues le 1er janvier 2027 :
// calendrier, impots.gouv.fr « Je découvre la facturation électronique » ; ventes, BOI-TVA-DECLA-20-30-50-20 et -30 ; encaissements, BOI-TVA-DECLA-20-30-60 (30 septembre 2026) ;
// périodes et délais, code général des impôts, annexe IV, articles 41 septies M et P. Une règle qui change se relit ici avant de changer un écran.
// Arwetowa n'est pas une plateforme agréée : elle prépare, et l'artisan transmet par la sienne.
export const receiving='2026-09-01',sending='2027-09-01';
export const officialList='https://www.impots.gouv.fr/je-consulte-la-liste-des-plateformes-agreees';

// Par où part un document. Un particulier n'en reçoit pas : sa vente se déclare dans un total du jour, sans son nom.
export const channels={pro:'À ta plateforme agréée, qui la remet à celle de ton client',public:'À Chorus Pro',etranger:'À ton client, puis ses montants à l’administration par ta plateforme',particulier:'À ton client, et dans tes totaux du jour'} as const;
export type Channel=keyof typeof channels;
export const channelOf=({draft:{business,buyerVat}}:Pick<Bill,'draft'>,person?:Pick<Person,'sector'>):Channel=>!business?'particulier':person?.sector==='public'?'public':/^(?!FR)[A-Z]{2}/.test(buyerVat)?'etranger':'pro';

// Ce que l'entreprise déclare à chaque période. Une franchise en base suit les bimestres de l'année : janvier et février, mars et avril…
export const paces={mois:'Chaque mois',trimestre:'Chaque trimestre'} as const;
export type Pace=keyof typeof paces|'franchise';
export type Period={from:string;until:string;opens:string;due:string};
const first=(day:string)=>day.slice(0,8)+'01',last=(day:string)=>addMonths(day.slice(0,8)+'31',0),tenDays=(from:string,until:string):Period=>({from,until,opens:shift(until,1),due:shift(until,10)});
const monthly=(day:string)=>tenDays(first(day),last(day));
function pairs(day:string):Period{
 const from=addMonths(first(day),Number(day.slice(5,7))%2?0:-1),after=addMonths(from,2).slice(0,8);
 return {from,until:shift(after+'01',-1),opens:after+'25',due:after+'30'};
}
function tenths(day:string):Period{
 const at=Number(day.slice(8)),month=day.slice(0,8);
 return at<=10?tenDays(month+'01',month+'10'):at<=20?tenDays(month+'11',month+'20'):tenDays(month+'21',last(day));
}
const back=(make:(day:string)=>Period,day:string,count:number)=>{const list=[make(day)];while(list.length<count)list.push(make(shift(list.at(-1)!.from,-1)));return list};
// Les dernières périodes, celle d'aujourd'hui d'abord. Les ventes et l'argent reçu n'ont pas toujours le même rythme.
export function periods(pace:Pace,day:string,count=4):{sales:Period[];money:Period[]}{
 const sales=back(pace==='franchise'?pairs:pace==='mois'?tenths:monthly,day,count);
 return {sales,money:back(pace==='franchise'?pairs:monthly,day,count)};
}

type Span=Pick<Period,'from'|'until'>;
const inside=(day:string,{from,until}:Span)=>day>=from&&day<=until;
export type DaySales={day:string;nature:typeof operations[number];rate:number;net:number;tax:number;count:number};
// Les ventes aux particuliers : un total par jour, par nature et par taux. Le jour est celui de la facture, et un avoir se retire à sa propre date.
export function dailySales(docs:Bill[],span:Span):DaySales[]{
 const totals=new Map<string,DaySales>();
 for(const b of docs){
  if(b.draft.business||!inside(b.day,span))continue;
  const before=prepaid(b).byRate,sign=b.kind==='credit'?-1:1;
  for(const [rate,part] of sums(b.draft.lines).byRate){
   const net=sign*(part.net-(before.get(rate)?.net??0)),tax=sign*(part.tax-(before.get(rate)?.tax??0)),nature=b.draft.operation,key=[b.day,nature,rate].join();
   if(!net&&!tax)continue;
   const old=totals.get(key)??{day:b.day,nature,rate,net:0,tax:0,count:0};
   totals.set(key,{...old,net:old.net+net,tax:old.tax+tax,count:old.count+1});
  }
 }
 return [...totals.values()].sort((a,b)=>a.day.localeCompare(b.day)||operations.indexOf(a.nature)-operations.indexOf(b.nature)||b.rate-a.rate);
}
export type DayMoney={day:string;rate:number;gross:number;tax:number;count:number};
// L'argent reçu des particuliers, le jour où il arrive, réparti par taux. Une vente de biens n'y est pas : sa TVA est due à la livraison, pas au paiement.
export function dailyMoney(rows:Store,docs:Bill[],span:Span):DayMoney[]{
 const about=new Map([...rows.visits,...rows.quotes].map(r=>[r.id,r.clientId])),pros=new Set(rows.people.filter(p=>p.plan==='Professionnel').map(p=>p.id)),bills=new Map([...docs.filter(b=>b.deposit).map(b=>[b.draft.visitId,b] as const),...currentBills({...emptyBook(),docs})]),totals=new Map<string,DayMoney>();
 for(const p of live(rows.payments)){
  const bill=bills.get(p.target)?.draft,{gross:whole,byRate}=sums(p.lines);
  if(!inside(p.day,span)||!whole||(bill?bill.business||bill.operation===operations[1]:pros.has(about.get(p.target)??'')))continue;
  let left=p.amount;const parts=[...byRate];
  parts.forEach(([rate,part],i)=>{
   // Le dernier taux prend les centimes restants : la somme des taux est l'argent reçu, exactement.
   const gross=i===parts.length-1?left:Math.round(p.amount*part.gross/whole),key=p.day+','+rate,old=totals.get(key)??{day:p.day,rate,gross:0,tax:0,count:0};left-=gross;
   totals.set(key,{...old,gross:old.gross+gross,tax:old.tax+(part.gross?Math.round(gross*part.tax/part.gross):0),count:old.count+1});
  });
 }
 return [...totals.values()].sort((a,b)=>a.day.localeCompare(b.day)||b.rate-a.rate);
}

// Les clients professionnels qu'une facture électronique ne saurait pas trouver : sans SIRET, avec un travail ou un devis depuis un an.
export function gaps(rows:Pick<Store,'people'|'visits'|'quotes'>,day:string):Person[]{
 const since=shift(day,-365),busy=new Set([...rows.visits.filter(v=>v.state!=='annule'&&v.date>=since),...rows.quotes.filter(q=>!q.refused&&q.date>=since)].map(r=>r.clientId));
 return rows.people.filter(p=>p.plan==='Professionnel'&&!p.prospect&&!p.siret&&busy.has(p.id)).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
}

export const reportCsv=(sales:DaySales[],money:DayMoney[])=>{
 const rate=(n:number)=>rateText(n).replace('\u00a0',' ');
 return csv([['Type','Jour','Nature','Taux de TVA','HT EUR','TVA EUR','TTC EUR','Nombre'],...sales.map(s=>['Vente',s.day,s.nature,rate(s.rate),euro(s.net),euro(s.tax),euro(s.net+s.tax),String(s.count)]),...money.map(m=>['Encaissement',m.day,'',rate(m.rate),euro(m.gross-m.tax),euro(m.tax),euro(m.gross),String(m.count)])]);
};
