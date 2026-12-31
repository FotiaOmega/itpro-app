'use client';
import {useState} from 'react';
import {Check,Download,FileCheck2,FolderDown,Landmark,Plus} from 'lucide-react';
import {compared,readStatement,statementLimit,type BankLine,type Found} from './bank';
import {forecast,lowest,monthsOf} from './forecast';
import {FileError} from './importing';
import {emptyBook} from './invoicing';
import {cap,euros,newExpense,parseMoney,pretty,shortDate,today} from './model';
import {paymentNumber} from './payments';
import {lockOf} from './plans';
import {Empty,Long,Notice,Sheet,useRole,useWork,type Message} from './ui';

// Deux lignes peuvent être identiques : leur place les distingue.
const placed=<T,>(list:T[])=>list.map((item,at)=>({item,at}));
const month=(m:string)=>cap(pretty(m+'-01',{month:'long',year:'numeric'}));
export function ForecastSheet(){
 const {rows,company,book=emptyBook(),day,rights}=useWork(),[typed,type]=useState(''),lock=lockOf(rights,'forecast'),list=lock?[]:forecast(rows,company,book,day),n=typed.trim()?parseMoney(typed.replace(/^-/,'')):0,start=Number.isFinite(n)?typed.trim().startsWith('-')?-n:n:NaN,low=lowest(list,start||0);
 return <Sheet title="Prévision sur trois mois">{lock?<p className="info" role="status">{lock}</p>:<><div className="form"><label data-help="forecast.start">Argent sur ton compte aujourd’hui (€)<input inputMode="decimal" maxLength={12} value={typed} placeholder="0,00" onChange={e=>type(e.target.value)}/></label><p className="hint">Ce montant n’est pas enregistré.</p></div>
  {!Number.isFinite(start)&&<Notice message={{text:'Écris un montant, comme 1 250,00.',error:true}}/>}
  {list.length>0&&Number.isFinite(start)&&<><p className={low.balance<0?'warning':'info'} role="status" data-help="forecast.low">{low.date?'Au plus bas\u00a0: '+euros(low.balance)+' le '+pretty(low.date)+'.':'Tu ne descends jamais sous le montant d’aujourd’hui.'}</p>
   <table className="plain"><thead><tr><th>Mois</th><th>Entre</th><th>Sort</th><th>À la fin</th></tr></thead><tbody>{monthsOf(list,start).map(m=><tr key={m.month}><td>{month(m.month)}</td><td>{euros(m.inflow)}</td><td>{euros(m.out)}</td><td className={m.end<0?'alert-text':''}>{euros(m.end)}</td></tr>)}</tbody></table></>}
  <h3>Ce qui est compté</h3><Long items={placed(list)}>{({item:f,at})=><div className="clientline" key={at}><span className="grow"><b>{f.label}</b><small>{shortDate(f.date)}</small></span><strong className={f.amount<0?'alert-text':''}>{(f.amount<0?'− ':'+ ')+euros(Math.abs(f.amount))}</strong></div>}</Long>
  {!list.length&&<Empty title="Rien de prévu sur trois mois" icon={Landmark}>Planifie des travaux, note tes contrats et tes charges fixes&nbsp;: la prévision se remplit toute seule.</Empty>}
  <p className="hint">Les achats que tu n’as pas encore notés n’y sont pas. Un travail terminé est attendu trente jours après, ou à l’échéance de sa facture.</p></>}</Sheet>
}
const words:Record<Found['is'],string>={noted:'Déjà noté',job:'À noter',charge:'Charge fixe',in:'Entrée inconnue',out:'Sortie inconnue'};
export function BankSheet(){
 const {rows,book=emptyBook(),statement,holdStatement,show,busy}=useWork(),[info,tell]=useState<Message|null>(null),[all,see]=useState(false);
 async function read(file?:File){
  if(!file)return;
  tell(null);
  try{if(file.size>statementLimit)throw new FileError('Ce fichier dépasse 5\u00a0Mo. Télécharge une période plus courte.');holdStatement?.({...readStatement(new Uint8Array(await file.arrayBuffer())),name:file.name})}
  catch(e){tell({text:e instanceof FileError?e.message:'Lecture impossible. Choisis de nouveau ce fichier.',error:true})}
 }
 const found=statement&&compared(statement.lines,rows,book),left=found?.list.filter(f=>f.is!=='noted')??[],shown=all?found?.list??[]:left;
 return <Sheet title="Rapprocher ma banque"><div className="form"><p className="hint">Choisis le relevé téléchargé sur le site de ta banque, au format CSV ou OFX. Il se lit sur ton appareil&nbsp;: il n’est ni enregistré, ni envoyé.</p>
  <label data-help="bank.file">Relevé de ta banque<input type="file" accept=".csv,.ofx,.txt,text/csv" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';void read(file)}}/></label></div><Notice message={info}/>
  {statement&&found&&<><p className={left.length?'info':'info ok'} role="status">{left.length?left.length+(left.length>1?' lignes à regarder':' ligne à regarder')+' sur '+found.list.length+'.':'Tout est déjà noté\u00a0: '+found.list.length+(found.list.length>1?' lignes.':' ligne.')}{statement.skipped>0&&' '+statement.skipped+(statement.skipped>1?' lignes n’ont pas pu être lues.':' ligne n’a pas pu être lue.')}</p>
   <div className="tabs" data-help="bank.tabs">{['À regarder','Tout le relevé'].map((name,i)=><button key={name} className={all===!!i?'on':''} aria-pressed={all===!!i} onClick={()=>see(!!i)}>{name}</button>)}</div>
   <Long key={String(all)} items={placed(shown)}>{({item,at})=><LineOf key={at} f={item} busy={busy} show={show}/>}</Long>
   {found.missing.length>0&&<div data-help="bank.missing"><h3>Notés ici, absents du relevé</h3><p className="hint">Un chèque refusé, un virement jamais arrivé&nbsp;? Un paiement par carte arrive souvent groupé, moins les frais.</p>{found.missing.map(p=><button key={p.seq} className="clientline" data-help="entry.line" onClick={()=>show({type:'entry',seq:p.seq})}><span className="grow"><b>{paymentNumber(p)+' · '+p.method}</b><small>{shortDate(p.day)}</small></span><strong>{euros(p.amount)}</strong></button>)}</div>}</>}</Sheet>
}
function LineOf({f:{line,is,jobs,charge},busy,show}:{f:Found;busy:boolean;show:ReturnType<typeof useWork>['show']}){
 const {may,can}=useRole(),note=({label,amount,date}:BankLine)=>({...newExpense(date),label:label.slice(0,120),amount:-amount});
 return <div className="bank-line"><div className="clientline"><span className="grow"><b>{line.label}</b><small>{shortDate(line.date)}<em>·</em>{words[is]}</small></span><strong className={line.amount<0?'':'good-text'}>{(line.amount<0?'− ':'+ ')+euros(Math.abs(line.amount))}</strong></div>
  {may('money')&&jobs?.slice(0,3).map(v=><button key={v.id} className="btn outline compact" data-help="bank.job" disabled={busy} onClick={()=>show({type:'payment',row:v})}><Check/>{v.label}</button>)}
  {charge&&<button className="btn outline compact" data-help="bank.charge" onClick={()=>show({type:'card',kind:'charge',id:charge.id})}><Check/>{charge.label}</button>}
  {is==='out'&&can('expense')&&<button className="btn outline compact" data-help="bank.expense" onClick={()=>show({type:'expense',row:note(line)})}><Plus/>Noter la dépense</button>}</div>
}
export function AccountsSheet(){
 const {rows,company,book=emptyBook(),logos,day}=useWork(),year=Number(day.slice(0,4)),[span,pick]=useState<'month'|'quarter'|'year'>('month'),before=today(new Date(Date.parse(day.slice(0,7)+'-01T12:00:00Z')-86_400_000)),[period,choose]=useState(before.slice(0,7)),[ready,set]=useState<{url:string;name:string;failed:string[]}|null>(null),[info,tell]=useState<Message|null>(null),[working,work]=useState(false);
 const list=span==='month'?Array.from({length:18},(_,i)=>{const at=new Date(Date.UTC(year,Number(day.slice(5,7))-1-i,1)).toISOString().slice(0,7);return [at,month(at)]}):span==='quarter'?Array.from({length:8},(_,i)=>{const n=year*4+Math.floor((Number(day.slice(5,7))-1)/3)-i;return [Math.floor(n/4)+'-T'+(n%4+1),(n%4+1)+(n%4?'e':'er')+' trimestre '+Math.floor(n/4)]}):Array.from({length:5},(_,i)=>[String(year-i),String(year-i)]);
 const chosen=list.some(([id])=>id===period)?period:list[span==='year'?0:1][0];
 async function prepare(){
  tell(null);work(true);
  try{const at=new Date().toISOString(),[{accounts},{zip}]=await Promise.all([import('./accounts'),import('./zip')]),{files,failed}=await accounts({rows,company,book,logos},chosen,{at});set({url:URL.createObjectURL(new Blob(zip(files,at),{type:'application/zip'})),name:'Arwetowa-comptable-'+chosen+'.zip',failed})}
  catch{tell({text:'Impossible de préparer le dossier. Réessaie.',error:true})}finally{work(false)}
 }
 return <Sheet title="Dossier pour mon comptable">{ready?<div className="file-ready"><FileCheck2 size={30}/><h3>Dossier prêt</h3><p>{ready.name}</p><a className="btn primary full" data-help="accounts.download" href={ready.url} download={ready.name}><Download/>Télécharger le dossier</a>{ready.failed.length>0&&<p className="warning" role="alert">{'Pas de PDF pour '+ready.failed.join(', ')+'. Imprime ces factures depuis Arwetowa.'}</p>}<small>Il contient des noms de clients et n’est pas protégé par un mot de passe.</small></div>
  :<div className="form"><p className="hint">Recettes, achats, factures avec leur PDF{book.issuer?.tax==='tva'?' et TVA par taux':''}, pour la période de ton choix.</p>
   <div className="choices" data-help="accounts.span">{([['month','Un mois'],['quarter','Un trimestre'],['year','Une année']] as const).map(([id,name])=><button key={id} type="button" className={span===id?'selected':''} aria-pressed={span===id} onClick={()=>pick(id)}>{name}</button>)}</div>
   <label data-help="accounts.period">Période<select value={chosen} onChange={e=>choose(e.target.value)}>{list.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
   <Notice message={info}/><button type="button" className="btn primary full" data-help="accounts.make" disabled={working} onClick={()=>void prepare()}><FolderDown/>{working?'Préparation…':'Préparer le dossier'}</button></div>}</Sheet>
}
