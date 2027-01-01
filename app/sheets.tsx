import {ChevronDown} from 'lucide-react';
import {billName,billTotal,certified,creditText,deductedName,placeLine,terms,totalName,type Bill} from './invoicing';
import {amounts,quantity,rateText,sums,unitPrice} from './lines';
import {euros,pretty,type Quote} from './model';
import {agreementText,earlyRequest,quoteTerms} from './quotes';
import {billWords,firmLines,type Translation} from './quoteWords';
import {headName,legalName,untaxed,type Seller} from './seller';
import {withdrawalForm,withdrawalNotice} from './withdrawal';

// Un devis et une facture à lire, sans rien savoir de l'application : l'artisan les voit dans ses fiches, et son client dans son espace.
// eslint-disable-next-line @next/next/no-img-element -- l'image est déjà dans la page, il n'y a rien à charger
export const LogoImage=({image,alt=''}:{image:string;alt?:string})=><img className="logo" src={image} alt={alt}/>;
// L'en-tête dit le nom que les clients connaissent, avec le logo s'il y en a un. Le nom légal est dans le bloc de l'entreprise.
export function PaperHead({issuer,image,title}:{issuer:Seller;image:string;title:string}){
 return <div className="section-title"><div className="letterhead">{image&&<LogoImage image={image}/>}<strong>{headName(issuer)}</strong></div><h2>{title}</h2></div>
}
// Le devis tel que le client le reçoit. À l'écran, le texte de loi est replié. Imprimé, il a sa propre feuille, et le devis la place de signer.
export function QuoteSheet({q,title,issuer:s,buyer,address,image,where,sample=false}:{q:Quote;title:string;issuer:Seller;buyer:string;address:string;image:string;where:string;sample?:boolean}){
 const taxed=!untaxed(s,q),t=sums(q.lines),ttc=taxed?' TTC':q.reverse?' HT':'';
 const rights=q.withdrawal&&<>{withdrawalNotice(q,s).map((line,i)=><p key={i}>{line}</p>)}
  <div className="tear-off"><h3>Formulaire de rétractation</h3>{withdrawalForm(q,s).map((line,i)=><p key={i}>{line}</p>)}</div></>;
 return <article className="bill-paper paper" data-help="quote.paper">
  {sample&&<p className="sample">EXEMPLE</p>}
  <PaperHead issuer={s} image={image} title={title}/>
  <div className="bill-parties">
   <div><small>Entreprise</small><b>{legalName(s)}</b><div>{s.address}</div>{'SIREN '+s.siren}{s.vatId&&<div>{'TVA '+s.vatId}</div>}<div>{s.phone}</div><div>{s.email}</div></div>
   <div><small>Client</small><b>{buyer}</b><div>{address}</div></div>
  </div>
  <p><b>{q.label}</b><br/>{'Devis du '+pretty(q.date)}<br/>{'Lieu\u00a0: '+where}{q.object&&<><br/>{q.object}</>}</p>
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
// Le même devis dans la langue du client. Le français reste le document : cette feuille le dit en premier.
export function OtherSheet({t,issuer:s,buyer,address}:{t:Translation;issuer:Seller;buyer:string;address:string}){
 const {w}=t,[legal,...firm]=firmLines(s,w);
 return <article className="bill-paper paper" data-help="tongue.paper" lang={t.tongue}>
  <div className="section-title"><strong>{headName(s)}</strong><h2>{t.title}</h2></div>
  <p className="paper-note">{w.note+(t.partial?' '+w.left:'')}</p>
  <div className="bill-parties"><div><small>{w.firm}</small><b>{legal}</b>{firm.map((line,i)=><div key={i}>{line}</div>)}</div><div><small>{w.client}</small><b>{buyer}</b><div>{address}</div></div></div>
  <p><b>{t.label}</b><br/>{t.dated}<br/>{t.place}{t.object&&<><br/>{t.object}</>}</p>
  {t.lines.map((l,i)=><div className="bill-line" key={i}><div className="grow">{l.label}<small>{l.qty+' × '+l.unit+(l.rate?' · '+w.vat+' '+l.rate:'')}</small></div><b>{l.total}</b></div>)}
  {t.totals.map((x,i)=>x.strong?<div className="billtotal" key={i}>{x.label}<b>{x.value}</b></div>:<div className="bill-line" key={i}><span>{x.label}</span><b>{x.value}</b></div>)}
  <div className="bill-terms">{t.terms.map((line,i)=><p key={i}>{line}</p>)}</div>
  {t.agreed.length>0&&<div className="agreed">{t.agreed.map((line,i)=>i?<small key={i}>{line}</small>:<b key={i}>{line}</b>)}</div>}
  {t.rights.length>0&&<details className="fold withdrawal"><summary data-help="quote.rights">{w.rights}<ChevronDown size={18}/></summary><div>{t.rights.map((line,i)=><p key={i}>{line}</p>)}<div className="tear-off"><h3>{w.form}</h3>{t.form.map((line,i)=><p key={i}>{line}</p>)}</div></div></details>}
 </article>
}
export function BillSheet({bill:b,draft=false,image}:{bill:Bill;draft?:boolean;image:string}){
 const d=b.draft,s=b.issuer,t=sums(d.lines),credit=b.kind==='credit',factor=credit?-1:1,money=(n:number)=>euros(n*factor||0),{deposits=[]}=b;
 return <article className="bill-paper paper" data-help="bill.paper">
  <PaperHead issuer={s} image={image} title={draft?'BROUILLON':billName(b)+' '+b.number}/>
  <div className="bill-parties">
   <div><small>Émetteur</small><b>{legalName(s)}</b><div>{s.address}</div>SIREN {s.siren}{s.vatId&&<div>TVA {s.vatId}</div>}<div>{s.email}</div></div>
   <div><small>Client</small><b>{d.buyer}</b><div>{d.address}</div>{d.buyerSiren&&<div>SIREN {d.buyerSiren}</div>}{d.buyerVat&&<div>TVA {d.buyerVat}</div>}</div>
  </div>
  <p>{d.operation}<br/>Émission le {pretty(b.day)} · {b.deposit?'Acompte reçu le '+pretty(b.deposit.day)+' · '+b.deposit.method:'Prestation ou livraison le '+pretty(b.serviceDay)}
  {credit?<><br/>{creditText(b)}</>:!b.deposit&&<><br/>Échéance le {pretty(d.due)}</>}
  {d.purchase&&<><br/>Commande {d.purchase}</>}{d.delivery&&<><br/>{placeLine(d)}</>}{d.object&&<><br/>{d.object}</>}</p>
  {d.lines.map((l,i)=><div className="bill-line" key={i}><div className="grow">{l.label}{l.also&&<span className="told-line" lang={d.tongue}>{l.also}</span>}
  <small>{quantity({...l,qty:l.qty*factor})} × {unitPrice(amounts(l).unitNet)} HT{d.reverse?'':' · TVA '+rateText(l.rate)}</small></div>
  <b>{money(amounts(l).net)} HT</b></div>)}
  {(!d.reverse||deposits.length>0)&&<div className="bill-line"><span>Total HT</span><b>{money(t.net)}</b></div>}
  {!d.reverse&&[...t.byRate].map(([r,v])=><div className="bill-line" key={r}><span>TVA {rateText(r)} sur {money(v.net)}</span><b>{money(v.tax)}</b></div>)}
  {deposits.length>0&&!d.reverse&&<div className="bill-line"><span>Total TTC</span><b>{money(t.gross)}</b></div>}
  {deposits.map((x,i)=><div className="bill-line" key={i}><span>{deductedName(x)}</span><b>{money(-sums(x.lines).gross)}</b></div>)}
  <div className="billtotal">{totalName(b)}<b>{money(billTotal(b))}</b></div>
  <div className="bill-terms">{terms(b).map((line,i)=><p key={i}>{line}</p>)}</div>
  {certified(b).length>0&&<div className="only-paper sign-here"><div><b>Pour la TVA réduite</b><small>Date et signature du client&nbsp;:</small></div></div>}
  {d.tongue&&<div className="bill-terms told-bill" lang={d.tongue}>{billWords(b).map((line,i)=><p key={i}>{i?line:<b>{line}</b>}</p>)}</div>}
 </article>
}
