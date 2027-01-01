import {cells,decode,FileError} from './importing';
import type {Book} from './invoicing';
import {normalized,type Store,type Visit} from './model';
import {balance,live,type Payment} from './payments';
import {liveCharges,type Charge} from './recurring';
import {outgoings} from './spending';

// Le relevé de la banque, lu sur l'appareil. Il n'est ni enregistré, ni envoyé : il sert à trouver ce qui manque dans Arwetowa.
export type BankLine={date:string;label:string;amount:number};
export type Statement={lines:BankLine[];skipped:number};
// « name » : le fichier choisi.
export type Held=Statement&{name:string};
export const statementLimit=5_000_000;
const real=(y:string,m:string,d:string)=>{const day=(y.length===2?'20'+y:y)+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0'),at=new Date(day+'T12:00:00Z');return !Number.isNaN(+at)&&at.toISOString().slice(0,10)===day?day:''};
function dateOf(text:string){
 const t=text.trim(),fr=/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/.exec(t),iso=/^(\d{4})[/-]?(\d{2})[/-]?(\d{2})/.exec(t);
 return fr?real(fr[3],fr[2],fr[1]):iso?real(iso[1],iso[2],iso[3]):'';
}
// « 1 234,56 », « 1.234,56 », « 1,234.56 », « −45,90 € » : le dernier signe suivi d'un ou deux chiffres sépare les centimes.
function amountOf(text:string){
 const t=text.replace(/[\s\u00a0\u202f'€]|EUR/g,'').replace(/^[−–]/,'-'),m=/^([+-]?)(\d[\d.,]*)$/.exec(t);
 if(!m)return NaN;
 const cut=/[.,](\d{1,2})$/.exec(m[2]),whole=(cut?m[2].slice(0,cut.index):m[2]).replace(/[.,]/g,'');
 return (m[1]==='-'?-1:1)*(Number(whole)*100+Number((cut?.[1]??'').padEnd(2,'0')));
}
function openStatement(text:string):Statement{
 const field=(block:string,name:string)=>new RegExp('<'+name+'>([^<\\r\\n]*)','i').exec(block)?.[1].trim()??'';
 const read=text.split(/<STMTTRN>/i).slice(1).map(block=>({date:dateOf(field(block,'DTPOSTED')),label:[field(block,'NAME'),field(block,'MEMO')].filter(Boolean).join(' · ').slice(0,160),amount:amountOf(field(block,'TRNAMT'))}));
 const lines=read.filter(l=>l.date&&l.amount);
 return {lines,skipped:read.length-lines.length};
}
const has=(...words:string[])=>(title:string)=>words.some(w=>title.includes(w));
const isLabel=has('libelle','description','intitule','designation','detail','communication','contrepartie','motif'),isOut=has('debit','sortie'),isIn=has('credit','entree'),isAmount=has('montant','amount','somme');
export function readStatement(bytes:Uint8Array):Statement{
 const text=decode(bytes);
 if(/<STMTTRN>/i.test(text)){const read=openStatement(text);if(read.lines.length)return read}
 for(const sign of [';','\t',',','|']){
  const {rows}=cells(text,sign),at=rows.slice(0,40).findIndex(row=>{const t=row.map(normalized);return t.some(has('date'))&&(t.some(isAmount)||t.some(isOut)&&t.some(isIn))});
  if(at<0)continue;
  const titles=rows[at].map(c=>normalized(c).trim()),find=(test:(t:string)=>boolean)=>titles.findIndex(t=>!t.includes('date')&&test(t));
  const day=[titles.findIndex(t=>t.includes('date')&&t.includes('operation')),titles.findIndex(t=>t.includes('date')&&!t.includes('valeur')),titles.findIndex(t=>t.includes('date'))].find(i=>i>=0)!;
  const out=find(isOut),into=find(isIn),sum=find(isAmount),labels=titles.flatMap((t,i)=>i!==day&&isLabel(t)?[i]:[]),two=out>=0&&into>=0;
  const body=rows.slice(at+1).filter(row=>row.some(c=>c.trim())),lines=body.flatMap((row):BankLine[]=>{
   const date=dateOf(row[day]??''),spent=two?amountOf(row[out]??''):NaN,got=two?amountOf(row[into]??''):NaN,amount=two?(spent?-Math.abs(spent):0)+(got||0):amountOf(row[sum]??'');
   return date&&amount?[{date,amount,label:[...new Set(labels.map(i=>(row[i]??'').replace(/\s+/g,' ').trim()).filter(Boolean))].join(' · ').slice(0,160)||'Sans libellé'}]:[];
  });
  if(lines.length)return {lines,skipped:body.length-lines.length};
 }
 throw new FileError('Aucune colonne de dates et de montants dans ce fichier. Sur le site de ta banque, télécharge ton relevé au format CSV ou OFX, puis choisis ce fichier.');
}

// « noted » : déjà dans Arwetowa. « job » : le montant exact d'un travail encore à payer. « charge » : une charge fixe attendue ces jours-là.
// « in » et « out » : rien n'y ressemble, à l'artisan de dire ce que c'est.
export type Found={line:BankLine;is:'noted'|'job'|'charge'|'in'|'out';jobs?:Visit[];charge?:Charge};
const apart=(a:string,b:string)=>Math.abs(Date.parse(a)-Date.parse(b))/86_400_000;
export function compared(lines:BankLine[],rows:Store,book:Book):{list:Found[];missing:Payment[]}{
 const payments=live(rows.payments),costs=outgoings(rows),used=new Set<unknown>(),open=rows.visits.filter(v=>v.state==='fini').map(v=>({v,owed:balance(rows,v,book.docs).owed})).filter(o=>o.owed>0);
 // Le plus proche dans le temps, à sept jours près, et chacun une seule fois.
 const take=<T extends {amount:number}>(list:T[],amount:number,date:string,of:(x:T)=>string)=>{const [best]=list.filter(x=>x.amount===amount&&!used.has(x)&&apart(of(x),date)<=7).sort((a,b)=>apart(of(a),date)-apart(of(b),date));if(best)used.add(best);return best};
 const list=lines.map((line):Found=>{
  const {amount,date}=line;
  if(take(payments,amount,date,p=>p.day)||amount<0&&take(costs,-amount,date,o=>o.date))return {line,is:'noted'};
  if(amount>0){const jobs=open.filter(o=>o.owed===amount).map(o=>o.v);return jobs.length?{line,is:'job',jobs}:{line,is:'in'}}
  const charge=liveCharges(rows,date).find(c=>c.amount===-amount&&!used.has(c)&&apart(c.next,date)<=10);
  if(charge)used.add(charge);
  return charge?{line,is:'charge',charge}:{line,is:'out'};
 });
 // Ce qui est noté et que la banque ne montre pas : un chèque refusé, un virement jamais parti. Les cinq derniers jours sont peut-être en route.
 const days=lines.map(l=>l.date).sort(),first=days[0]??'',last=days.at(-1)??'',late=(p:Payment)=>apart(p.day,last)>5||p.day>last;
 return {list,missing:payments.filter(p=>!used.has(p)&&p.method!=='Espèces'&&p.method!=='Autre'&&p.day>=first&&p.day<=last&&late(p))};
}
