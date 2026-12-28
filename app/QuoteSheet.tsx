'use client';
import {ChevronDown} from 'lucide-react';
import {PaperHead} from './paper';
import {agreementText,earlyRequest,quoteTerms,type Parties} from './quotes';
import {amounts,quantity,rateText,sums,unitPrice} from './lines';
import {legalName,type Seller} from './seller';
import {withdrawalForm,withdrawalNotice} from './withdrawal';
import {euros,pretty,type Quote} from './model';

// Le devis tel que le client le reçoit, sur l'écran de l'artisan comme sur la page du client. Il ne lit aucune autre fiche.
// À l'écran, le texte de loi est replié. Imprimé, il a sa propre feuille, et le devis la place de signer.
export function QuoteSheet({q,issuer:s,buyer,address,logo,name,place,sample=false}:Parties&{q:Quote;issuer:Seller;logo:string;name:string;place:string;sample?:boolean}){
 const taxed=s.tax==='tva',t=sums(q.lines),ttc=taxed?' TTC':'';
 const rights=q.withdrawal&&<>{withdrawalNotice(q,s).map((line,i)=><p key={i}>{line}</p>)}
  <div className="tear-off"><h3>Formulaire de rétractation</h3>{withdrawalForm(q,s).map((line,i)=><p key={i}>{line}</p>)}</div></>;
 return <article className="bill-paper" data-help="quote.paper">
  {sample&&<p className="sample">EXEMPLE</p>}
  <PaperHead issuer={s} image={logo} title={name}/>
  <div className="bill-parties">
   <div><small>Entreprise</small><b>{legalName(s)}</b><div>{s.address}</div>{'SIREN '+s.siren}{s.vatId&&<div>{'TVA '+s.vatId}</div>}<div>{s.phone}</div><div>{s.email}</div></div>
   <div><small>Client</small><b>{buyer}</b><div>{address}</div></div>
  </div>
  <p><b>{q.label}</b><br/>{'Devis du '+pretty(q.date)}<br/>{'Lieu\u00a0: '+place}</p>
  {q.lines.map((l,i)=><div className="bill-line" key={i}><div className="grow">{l.label}
   <small>{quantity(l,'unité')+' × '+unitPrice(l.unit)+ttc+(taxed?' · TVA '+rateText(l.rate):'')}</small></div><b>{euros(amounts(l).gross)+ttc}</b></div>)}
  {taxed&&<><div className="bill-line"><span>Total HT</span><b>{euros(t.net)}</b></div>
  {[...t.byRate].map(([r,v])=><div className="bill-line" key={r}><span>{'TVA '+rateText(r)+' sur '+euros(v.net)}</span><b>{euros(v.tax)}</b></div>)}</>}
  <div className="billtotal">{'Total'+ttc}<b>{euros(t.gross)}</b></div>
  <div className="bill-terms">{quoteTerms(q,s,buyer).map((line,i)=><p key={i}>{line}</p>)}</div>
  {q.accepted?<div className="agreed">{agreementText(q).map((line,i)=>i?<small key={i}>{line}</small>:<b key={i}>{line}</b>)}
   {q.signature&&<svg viewBox="0 0 500 170" role="img" aria-label={'Signature de '+q.signer}><path d={q.signature} stroke="#132551" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>}</div>
  :<div className="only-paper sign-here">{q.withdrawal&&<p><span/>{earlyRequest}</p>}
   <div><b>Pour l’entreprise</b><small>Date et signature&nbsp;:</small></div><div><b>Pour le client</b><small>Date, signature et mention «&nbsp;Bon pour accord&nbsp;»&nbsp;:</small></div></div>}
  {rights&&<><details className="fold withdrawal not-paper"><summary data-help="quote.rights">Droit de rétractation et formulaire<ChevronDown size={18}/></summary><div>{rights}</div></details>
   <section className="withdrawal only-paper"><h3>Droit de rétractation</h3>{rights}</section></>}
 </article>
}
