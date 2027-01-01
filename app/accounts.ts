import {csv} from './activity';
import {makePDF} from './billPdf';
import type {Company} from './company';
import {addMonths} from './dates';
import {billFile,bookCsv,type Book} from './invoicing';
import {rateText,sums} from './lines';
import type {Logos} from './logo';
import {pretty,type Store} from './model';
import {balance,euro,live,moment,paymentNumber} from './payments';
import {outgoings} from './spending';
import type {Packed} from './zip';

// Le dossier d'une période pour le comptable : recettes, achats, factures et TVA. Il se fabrique sur l'appareil, comme « Emporter mes fiches ».
// « 2027-03 » : un mois. « 2027-T1 » : un trimestre. « 2027 » : une année.
export function spanDays(period:string):[string,string]{
 const [year,part]=period.split('-');
 if(!part)return [year+'-01-01',year+'-12-31'];
 const quarter=part.startsWith('T'),first=year+'-'+(quarter?String(Number(part[1])*3-2).padStart(2,'0'):part);
 return [first+'-01',addMonths((quarter?addMonths(first+'-01',2):first+'-01').slice(0,8)+'31',0)];
}
type All={rows:Store;company:Company;book:Book;logos?:Logos};
export async function accounts({rows,company,book,logos={}}:All,period:string,{at}:{at:string}):Promise<{files:Packed[];failed:string[]}>{
 const [from,to]=spanDays(period),inside=(day:string)=>day>=from&&day<=to,taxed=book.issuer?.tax==='tva',encoder=new TextEncoder(),text=(name:string,data:string):Packed=>({name,data:encoder.encode(data)});
 const people=new Map(rows.people.map(p=>[p.id,p.name])),about=new Map([...rows.visits,...rows.quotes].map(r=>[r.id,r])),jobs=new Map(rows.visits.map(v=>[v.id,v]));
 const taken=live(rows.payments).filter(p=>inside(p.day)).sort((a,b)=>a.day.localeCompare(b.day)||a.seq-b.seq),bought=outgoings(rows).filter(o=>inside(o.date)).reverse(),docs=book.docs.filter(b=>inside(b.day)).reverse();
 const share=(p:typeof taken[number])=>{const s=sums(p.lines);return s.gross?Math.round(p.amount*(s.gross-s.net)/s.gross):0},taxOf=(o:typeof bought[number])=>o.row.kind==='expense'?o.row.tax??0:0;
 const files=[
  text('recettes.csv',csv([['Date','Référence','Client','Objet','Mode','TTC EUR','HT EUR','TVA EUR'],...taken.map(p=>{const v=about.get(p.target),tax=share(p);return [p.day,p.doc||paymentNumber(p),people.get(v?.clientId??'')??'',v?.label??p.lines[0].label,p.method,euro(p.amount),euro(p.amount-tax),euro(tax)]})])),
  text('achats.csv',csv([['Date','Libellé','Catégorie','TTC EUR','Dont TVA EUR','HT EUR','Travail concerné'],...bought.map(o=>[o.date,o.label,o.category,euro(o.amount),euro(taxOf(o)),euro(o.amount-taxOf(o)),jobs.get(o.row.visitId??'')?.label??''])])),
  text('factures.csv',bookCsv(docs,id=>{const v=jobs.get(id);return v?balance(rows,v,book.docs).settled?.day??'':''}))
 ];
 if(taxed){
  const rates=new Map<number,{net:number;tax:number}>();
  for(const p of taken){const s=sums(p.lines);for(const [rate,part] of s.byRate){const old=rates.get(rate)??{net:0,tax:0};rates.set(rate,{net:old.net+p.amount*part.net/s.gross,tax:old.tax+p.amount*part.tax/s.gross})}}
  const collected=[...rates.values()].reduce((n,r)=>n+r.tax,0),paid=bought.reduce((n,o)=>n+taxOf(o),0);
  files.push(text('tva.csv',csv([['Taux','Base HT EUR','TVA EUR'],...[...rates].sort((a,b)=>b[0]-a[0]).map(([rate,{net,tax}])=>[rate?rateText(rate).replace('\u00a0',' '):'Autoliquidation, TVA due par le client',euro(net),euro(tax)]),['TVA payée sur les achats','',euro(paid)],['Reste à reverser','',euro(collected-paid)]])));
 }
 const failed:string[]=[];
 for(const b of docs)try{files.push({name:'factures/'+billFile(b)+'.pdf',data:new Uint8Array(await makePDF(b,logos[b.issuer.logo??'']))})}catch{failed.push(billFile(b))}
 return {failed,files:[text('LISEZ-MOI.txt','\ufeff'+[company.name+', du '+pretty(from)+' au '+pretty(to),'Dossier préparé avec Arwetowa le '+moment(at)+'.','',
  'recettes.csv\u00a0: l’argent reçu, à la date où il est arrivé. Une saisie annulée n’y est pas.','achats.csv\u00a0: les dépenses et les tickets des véhicules, à leur date.','factures.csv\u00a0: les factures et les avoirs émis dans la période, avec leur PDF dans le dossier factures.',
  ...(taxed?['tva.csv\u00a0: la TVA de l’argent reçu et celle des achats notés. Elle suit les encaissements\u00a0: à corriger si l’entreprise a choisi les débits.']:[]),
  '','Les montants sont en euros. Une date s’écrit année-mois-jour.','Ce dossier contient des noms de clients et n’est pas protégé par un mot de passe.',...failed.map(name=>'Pas de PDF pour '+name+'\u00a0: imprime cette facture depuis Arwetowa.'),''].join('\r\n')),...files]};
}
