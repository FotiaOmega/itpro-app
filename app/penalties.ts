import {billTotal,type Bill} from './invoicing';
import {shift,type Store,type Visit} from './model';
import {live,paymentsOf} from './payments';

// Ce que coûte un retard de paiement. Entre professionnels, la loi le fixe dès le lendemain de l'échéance, sans rappel : le taux écrit sur nos factures, et 40 euros
// par facture (code de commerce, L441-10 et D441-5). Un particulier ne doit que l'intérêt légal, à partir de la mise en demeure reçue (code civil, 1231-6 et 1344-1).
// Les taux ne s'inventent pas. Ils changent chaque semestre : un semestre absent d'ici ne se calcule pas, et l'écran le dit.
// « legal » : le taux de l'intérêt légal, colonne « autres cas », celle d'un créancier professionnel. « bce » : le taux de refinancement en vigueur au premier jour du semestre.
// En centièmes de point : 262 pour 2,62 %. Relevés le 31 décembre 2026 : arrêtés publiés au Journal officiel (service-public.gouv.fr, F783) et Banque de France (Webstat).
export const checkedOn='2026-12-31';
export const semesters:Record<string,{legal:number;bce:number}>={'2026-1':{legal:262,bce:215},'2026-2':{legal:275,bce:240},'2027-1':{legal:333,bce:290}};
export const fixedFee=4000;
const above=1000,yearDays=365;

const semesterOf=(day:string)=>day.slice(0,4)+(day.slice(5,7)<'07'?'-1':'-2'),lastDay=(id:string)=>id.slice(0,4)+(id.endsWith('1')?'-06-30':'-12-31');
export const latest=()=>lastDay(Object.keys(semesters).at(-1)!);
export const semesterName=(id:string)=>(id.endsWith('1')?'premier':'second')+' semestre '+id.slice(0,4);
const between=(from:string,to:string)=>Math.round((Date.parse(to)-Date.parse(from))/86_400_000);

// Ce qui reste dû après chaque mouvement, à partir du jour de la facture. Une ligne annulée n'a jamais existé, et l'argent rendu est un geste : il ne se réclame pas.
export type Step={day:string;owed:number};
export function owedSteps(rows:Pick<Store,'payments'>,v:Visit,docs:Bill[],bill:Bill):Step[]{
 const cuts=[...live(paymentsOf(rows,v.id)).filter(p=>p.amount>0).map(p=>({day:p.day,cut:p.amount})),...docs.filter(c=>c.kind==='credit'&&c.left&&c.original===bill.number).map(c=>({day:c.day,cut:billTotal(c)}))].sort((a,b)=>a.day.localeCompare(b.day));
 const steps:Step[]=[{day:bill.day,owed:billTotal(bill)}];
 for(const {day,cut} of cuts){
  const last=steps.at(-1)!,owed=Math.max(0,last.owed-cut);
  if(day<=last.day)last.owed=owed;else steps.push({day,owed});
 }
 return steps;
}
export type Part={from:string;to:string;days:number;rate:number;base:number;amount:number};
export type Late={parts:Part[];interest:number;fixed:number;total:number;missing:string[]};
// « notice » : le jour où le particulier a reçu la mise en demeure. « day » : le jour du décompte, compris.
// Un règlement compte à partir du lendemain : le jour où il arrive est encore un jour de retard. Les intérêts ne portent pas intérêt.
export function lateFees({steps,due,business,notice,day}:{steps:Step[];due:string;business:boolean;notice:string;day:string}):Late{
 const none:Late={parts:[],interest:0,fixed:0,total:0,missing:[]};
 if(!business&&!notice)return none;
 const first=shift(business||notice<due?due:notice,1),parts:Part[]=[],missing=new Set<string>();
 let fixed=0;
 for(let from=first;from<=day;){
  const base=steps.findLast(s=>s.day<from)?.owed??0,next=steps.find(s=>s.day>=from),id=semesterOf(from),known=semesters[id];
  const to=[day,lastDay(id),...(next?[next.day]:[])].sort()[0];
  if(base){
   if(business)fixed=fixedFee;
   if(known){const rate=business?known.bce+above:known.legal,days=between(from,to)+1;parts.push({from,to,days,rate,base,amount:Math.round(base*rate*days/(yearDays*10_000))})}else missing.add(id);
  }
  from=shift(to,1);
 }
 const interest=parts.reduce((n,p)=>n+p.amount,0);
 return {parts,interest,fixed,total:interest+fixed,missing:[...missing]};
}
