'use client';
import {useState,type FormEvent} from 'react';
import {Banknote,ChevronRight,CreditCard,Lock,LockOpen,MessageSquareText,TriangleAlert} from 'lucide-react';
import {duesFor,onlineOf,payDays,payMessage,payPath,type Online} from './checkout';
import {Compose} from './Compose';
import {centsText} from './forms';
import {emptyBook} from './invoicing';
import {onlineAbouts,onlineStates} from './kinds';
import {euros,parseMoney,pretty,shortDate} from './model';
import {balance} from './payments';
import {Empty,Long,Notice,Sheet,useJob,useLock,useRole,useWork,type Message} from './ui';

// Le paiement en ligne, côté artisan. Rien ne s'affiche tant qu'aucune caisse n'est branchée, sauf ce qui a déjà été payé.
const said=(o:Online,day:string)=>o.state==='bloque'?euros(o.amount)+(o.until<day?', à vérifier\u00a0: la banque a dû la libérer':', jusqu’au '+shortDate(o.until)):[euros(o.got||o.amount),onlineAbouts[o.about],shortDate(o.date),o.times>1&&'en '+o.times+'\u00a0fois pour ton client'].filter(Boolean).join(' · ');
function Line({o}:{o:Online}){
 const {show,day}=useWork(),Icon=o.state==='bloque'?Lock:o.state==='libere'?LockOpen:o.state==='apart'||o.state==='refuse'?TriangleAlert:CreditCard;
 return <button className="clientline" data-help="online.line" onClick={()=>show({type:'card',kind:'online',id:o.id})}><span className={'tile'+(o.state==='apart'||o.state==='refuse'?' warm':'')}><Icon/></span><span className="grow"><b>{onlineStates[o.state]}</b><small>{said(o,day)}</small></span><ChevronRight size={17}/></button>
}
// Sur un devis ou un travail : ce qui a été payé ou bloqué en ligne, et de quoi le demander. « targets » : ses fiches qui se paient, la plus pressée d'abord.
export function OnlineBox({targets}:{targets:string[]}){
 const {rows,book=emptyBook(),day,cashier,show}=useWork(),{may,reads}=useRole(),lock=useLock('online'),list=reads('online')?onlineOf(rows,...targets):[];
 const next=cashier&&!lock&&may('money')?targets.find(id=>duesFor(rows,book,id,day)?.dues.length):undefined;
 if(!list.length&&!next)return null;
 return <section className="subsection" data-help="online.box"><div className="section-title"><h3>Paiement en ligne</h3>{next&&<button className="link" data-help="online.new" onClick={()=>show({type:'paylink',id:next})}><CreditCard size={16}/>Faire payer</button>}</div>
  {list.map(o=><Line key={o.id} o={o}/>)}</section>
}
// Le lien ne se montre qu'une fois : la base n'en garde que l'empreinte.
export function PayLinkSheet({id,ready=''}:{id:string;ready?:string}){
 const {rows,book=emptyBook(),getPerson,company,cashier,act,day,show}=useWork(),lock=useLock('online'),found=duesFor(rows,book,id,day),p=getPerson(found?.client??''),quote=rows.quotes.some(q=>q.id===id);
 const [token,set]=useState(ready),[info,tell]=useState<Message|null>(null),[working,wait]=useState(false),back=()=>show(quote?{type:'quote',id}:{type:'detail',id});
 if(lock)return <Sheet title="Faire payer en ligne"><p className="info">{lock}</p><button className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button></Sheet>;
 const [due]=found?.dues??[];
 if(!cashier||!found||!p||!due)return <Sheet title="Rien à payer en ligne">Cette somme est déjà réglée, ou elle ne se paie pas en ligne. Actualise les données.</Sheet>;
 async function make(){wait(true);tell(null);const {data,problem}=await act<{token:string}>('/api/checkout',{action:'link',target:id},'token');wait(false);if(data)set(data.token);else if(problem)tell({text:problem,error:true})}
 if(token){
  const what={...due,doc:found.doc,label:found.label},link=(typeof location==='undefined'?'':location.origin)+payPath+'#'+token,{subject,body}=payMessage(what,company,link);
  return <Sheet title="Le lien est prêt" back={back}><Compose direct person={p} subject={subject} body={body} other={(l,t)=>l.payLetter(t,what,company,link)} note={(due.about==='urgence'?'Empreinte de carte demandée':'Paiement en ligne demandé')+'\u00a0: '+found.label}/></Sheet>
 }
 return <Sheet title="Faire payer en ligne" back={back}><h2>{found.label}</h2><ul className="plain-list">{found.dues.map(d=><li key={d.about}>{onlineAbouts[d.about]+'\u00a0: '+euros(d.amount)+(d.from>day?', à partir du '+pretty(d.from):'')}</li>)}</ul>
  <p>{due.about==='urgence'?p.name+' bloque la somme sur sa carte. Tu l’encaisses une fois le travail terminé, dans les sept jours.':p.name+' paie par carte'+(cashier.times?', en une ou plusieurs fois':'')+'. Le règlement s’inscrit tout seul dans ton journal'+(quote?', avec la facture d’acompte.':'.')}</p>
  {cashier.test&&<p className="warning">Caisse d’essai&nbsp;: aucun argent ne bouge.</p>}
  <p className="hint">{'Le lien vaut '+payDays+' jours et ne montre que cette somme.'}</p><Notice message={info}/><button className="btn primary full" data-help="online.make" disabled={working} onClick={()=>void make()}><MessageSquareText/>Préparer le lien</button></Sheet>
}
// La fiche d'un paiement : ce qui s'est passé, et ce qu'il reste à faire quand la somme est bloquée ou à vérifier.
export function OnlinePart({row:o}:{row:Online}){
 const {rows,book=emptyBook(),day,show,act,reload,cashier}=useWork(),{may}=useRole(),job=useJob(),q=rows.quotes.find(x=>x.id===o.target),v=rows.visits.find(x=>x.id===(q?.job??(q?'':o.target))),owed=v?balance(rows,v,book.docs).payable:0,most=Math.min(o.amount,owed);
 const [amount,write]=useState(''),[info,tell]=useState<Message|null>(null),[working,wait]=useState(false),sum=amount.trim()?parseMoney(amount):most,entry=o.entry?rows.payments.find(p=>p.seq===o.entry):undefined,held=o.state==='bloque'&&!o.restored&&may('money')&&!!cashier;
 async function send(body:object){wait(true);tell(null);const {problem}=await act('/api/checkout',body,'row');wait(false);if(problem)tell({text:problem,error:true});else reload()}
 function take(e:FormEvent){e.preventDefault();if(!(sum>0&&sum<=most)){tell({text:'Écris un montant entre 0,01\u00a0€ et '+euros(most)+'.',error:true});return}void send({action:'capture',id:o.id,amount:sum})}
 return <><p className="info">{said(o,day)}</p>
  {o.by==='simulation'&&<p className="warning">Paiement d’essai&nbsp;: aucun argent n’a bougé.</p>}{o.restored&&<p className="hint">Repris d’une sauvegarde&nbsp;: il se lit, et ne s’encaisse plus.</p>}
  {o.state==='apart'&&<p className="warning">Cet argent est arrivé chez ton prestataire, mais il n’est pas dans ton journal&nbsp;: le travail était déjà réglé, ou le montant a changé. Rends-le à ton client depuis ton compte chez le prestataire, ou note le règlement toi-même.</p>}
  {held&&(v?.state==='fini'&&most>0?<form className="form" onSubmit={take}><label data-help="online.sum">Montant à encaisser (€)<input inputMode="decimal" maxLength={9} placeholder={centsText(most)} value={amount} onChange={e=>{write(e.target.value);tell(null)}}/></label><button className="btn primary full" data-help="online.capture" disabled={working}><Banknote/>{'Encaisser '+euros(sum>0?sum:most)}</button></form>
   :<p className="hint">{'Tu pourras l’encaisser une fois '+job.the+' terminé'+job.e+'.'}</p>)}
  <Notice message={info}/>
  {held&&<button className="btn outline full" data-help="online.release" disabled={working} onClick={()=>void send({action:'release',id:o.id})}><LockOpen/>Libérer sa carte</button>}
  <div className="tools split">{q&&<button className="btn outline" data-help="job.quote" onClick={()=>show({type:'quote',id:q.id})}>Voir le devis</button>}{v&&<button className="btn outline" data-help="job.line" onClick={()=>show({type:'detail',id:v.id})}>{'Voir '+job.the}</button>}
   {entry&&<button className="btn outline" data-help="entry.line" onClick={()=>show({type:'entry',seq:entry.seq})}>Voir le règlement</button>}</div></>
}
// Tous les paiements en ligne, le plus récent d'abord : l'accueil y mène quand l'un d'eux attend un geste.
export function OnlinesSheet(){
 const {rows}=useWork(),list=rows.more.online.filter(o=>o.state!=='perime');
 return <Sheet title="Paiements en ligne">{list.length?<Long items={list} step={20}>{o=><Line key={o.id} o={o}/>}</Long>:<Empty title="Aucun paiement en ligne" icon={CreditCard}>Ils apparaissent ici dès qu’un client ouvre la page de paiement.</Empty>}</Sheet>
}
