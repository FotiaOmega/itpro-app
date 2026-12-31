'use client';
import {useState,type FormEvent} from 'react';
import {Check,Info,ReceiptText} from 'lucide-react';
import {Sheet,useModules,useWork,type Panel} from './ui';
import {centsText} from './forms';
import {BuyerFields,readBuyer} from './Billing';
import {EntryLine,ModeField,method} from './PaymentsView';
import {activeModules,type Company} from './company';
import {depositBill,depositCommand,depositDue,depositOpen} from './deposits';
import {held,kept,nextEntry,paymentNumber,paymentsOf} from './payments';
import {depositOf,firstPayment,jobOf,quoteTotal} from './quotes';
import {currentBills,emptyBook,nextSeq,publicBuyer,quoteOperation,reference,type Book} from './invoicing';
import {euros,parseMoney,pretty,type Quote} from './model';

// La facture d'acompte porte l'identité légale de l'entreprise : elle est demandée avant, si elle manque.
export function depositPanel(company:Company,q:Quote,book:Book):Panel{
 const next:Panel={type:'deposit',id:q.id};
 return activeModules(company).includes('billing')&&!book.issuer?{type:'issuer',next}:next;
}
// Où en est l'acompte d'un devis accepté, avec ses lignes du journal.
export function DepositState({q}:{q:Quote}){
 const {rows}=useWork(),got=kept(rows,q.id),due=depositDue(rows,q);
 return <>{q.refused?got>0&&<p className="warning">{'Le client a versé '+euros(got)+'.'+(q.withdrawal?' S’il a changé d’avis dans son délai de rétractation, rends-lui tout dans les 14 jours.':'')+' Si tu rends cet argent, note-le depuis sa ligne.'}</p>
  :due>0?<div className="info">{got?'Acompte reçu\u00a0: '+euros(got)+' sur '+euros(depositOf(q)):'Acompte demandé\u00a0: '+euros(due)}</div>
  :got>0&&<div className="info ok"><Check/>{'Acompte reçu\u00a0: '+euros(got)}</div>}
  {paymentsOf(rows,q.id).map(p=><EntryLine key={p.seq} p={p}/>)}</>
}
export function DepositForm({id}:{id:string}){
 const {rows,getPerson,show,busy,day,depositAction,book=emptyBook()}=useWork(),has=useModules(),[error,warn]=useState('');
 const q=rows.quotes.find(r=>r.id===id),p=getPerson(q?.clientId??'');
 if(!q||!p||!depositOpen(rows,q))return <Sheet title="Acompte indisponible">Actualise les données.</Sheet>;
 const got=kept(rows,id),most=quoteTotal(q)-got,due=depositDue(rows,q),from=firstPayment(q),issuer=has('billing')?book.issuer:null;
 // Le client de la dernière facture d'acompte, ou celui qui a signé le devis.
 const buyer=book.docs.find(b=>b.deposit&&b.draft.visitId===id)?.draft??{buyer:q.buyer,address:q.buyerAddress||[p.street,p.city].filter(Boolean).join('\n'),
  business:p.plan==='Professionnel',buyerSiren:p.siret?.slice(0,9)??'',buyerVat:'',purchase:q.po??'',operation:quoteOperation(q),...publicBuyer(p)};
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  const f=new FormData(e.currentTarget),amount=parseMoney(String(f.get('amount'))),right=amount>0&&amount<=most;
  const command=depositCommand.safeParse({action:'take',seq:nextEntry(rows),quote:id,day:f.get('day'),method:method(f),amount,...(issuer&&{bill:{seq:nextSeq(book),...readBuyer(f)}})});
  warn(!right?'Indique un montant entre 0,01\u00a0€ et '+euros(most)+'.':command.success?'':'Vérifie la date et les champs de la facture.');
  if(!right||!command.success)return;
  const out=await depositAction(command.data);
  if(out)show(out.item?{type:'document',bill:out.item}:{type:'quote',id});
 }
 return <Sheet title="Encaisser un acompte" back={()=>show({type:'quote',id})}><form className="form" onSubmit={submit}>
  <div className="billtotal"><span>{p.name}</span><b>{euros(quoteTotal(q))}</b></div>
  {got>0&&<div className="info">{'Déjà reçu\u00a0: '+euros(got)+' sur '+euros(quoteTotal(q))+'.'}</div>}
  {day<from&&<p className="warning">{'Ton client a encore le droit de changer d’avis. N’encaisse rien avant le '+pretty(from)+', sauf pour une réparation urgente qu’il t’a demandée.'}</p>}
  <div className="pair"><label data-help="deposit.amount">Montant reçu (€)<input name="amount" required inputMode="decimal" defaultValue={due?centsText(due):''}/></label>
  <label data-help="deposit.day">Reçu le<input name="day" type="date" required min={q.accepted} max={day} defaultValue={day}/></label></div>
  <ModeField/>
  {issuer&&<><h3>Facture d’acompte</h3><BuyerFields d={buyer} strict/></>}
  <div className="info"><Info/><span>{issuer?'Arwetowa enregistre l’acompte et crée la facture '+reference(issuer,nextSeq(book))+' en même temps. Vérifie bien\u00a0: ni l’un ni l’autre ne se modifie ensuite.'
   :'Vérifie bien\u00a0: un acompte enregistré ne se modifie plus. Il demande une facture d’acompte\u00a0: fais-la avec ton outil de facturation.'}</span></div>
  {error&&<p className="errorblock" role="alert">{error}</p>}
  <button className="btn primary" data-help="deposit.save" disabled={busy}><Check/>Enregistrer l’acompte</button>
 </form></Sheet>
}
// Un acompte s'annule ou se rend en entier. Sa facture part avec, par un avoir.
export function UndoForm({seq}:{seq:number}){
 const {rows,day,book=emptyBook(),show,depositAction,busy}=useWork(),p=rows.payments.find(x=>x.seq===seq),q=rows.quotes.find(x=>x.id===p?.target);
 const [refund,choose]=useState(false),[error,warn]=useState('');
 if(!p||!q||!held(paymentsOf(rows,q.id)).includes(p))return <Sheet title="Acompte indisponible">Actualise les données.</Sheet>;
 const number=paymentNumber(p),job=jobOf(rows,q),final=job&&currentBills(book).get(job.id),bill=depositBill(book.docs,p),credit=bill&&nextSeq(book);
 const back=()=>show({type:'entry',seq});
 if(final)return <Sheet title={'Corriger '+number} back={back}><p className="warning">{'Cet acompte est déduit de la facture '+final.number+'. Annule d’abord cette facture par un avoir intégral, puis reviens ici.'}</p>
  <button className="btn outline full" data-help="bill.line" onClick={()=>show({type:'document',bill:final})}><ReceiptText/>{'Voir la facture '+final.number}</button></Sheet>;
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  const f=new FormData(e.currentTarget),facts={seq:nextEntry(rows),quote:q!.id,original:seq,reason:String(f.get('reason')).trim(),...(credit&&{credit})};
  const command=depositCommand.safeParse(refund?{action:'refund',...facts,day:f.get('day'),method:method(f)}:{action:'cancel',...facts});
  warn(!facts.reason?'Écris le motif.':command.success?'':'Vérifie la date et le mode de règlement.');
  if(!command.success)return;
  const out=await depositAction(command.data);
  if(out)show(out.item?{type:'document',bill:out.item}:{type:'quote',id:q!.id});
 }
 const pick=(next:boolean)=>{choose(next);warn('')};
 return <Sheet title={'Corriger '+number} back={back}><form className="form" onSubmit={submit}>
  <strong>Que s’est-il passé&nbsp;?</strong><div className="choices" data-help="undo.kind">{['Erreur de saisie','J’ai rendu l’acompte'].map((name,i)=><button type="button" key={name} aria-pressed={refund===!!i} className={refund===!!i?'selected':''} onClick={()=>pick(!!i)}>{name}</button>)}</div>
  <p className="hint">{refund?'À noter une fois l’argent vraiment rendu, et rendu en entier. Arwetowa ne rembourse pas le client à ta place. Pour n’en rendre qu’une partie, vois avec ton comptable.'
   :'Une ligne inverse annule '+number+', au même jour. Les deux restent dans le journal. Fais pareil pour un chèque refusé par la banque.'}</p>
  {bill&&<div className="info"><Info/><span>{'En même temps, l’avoir '+reference(book.issuer??bill.issuer,credit!)+' annule la facture '+bill.number+'.'}</span></div>}
  {refund&&<><div className="billtotal"><span>Montant rendu</span><b>{euros(p.amount)}</b></div><div className="pair"><label data-help="correct.day">Rendu le<input name="day" type="date" required min={p.day} max={day} defaultValue={day}/></label><ModeField/></div></>}
  <label data-help="correct.reason">Motif<input name="reason" required maxLength={300} placeholder={refund?'Ex. commande annulée':'Ex. mauvais montant'}/>{bill&&<small>Ton client le lira sur l’avoir.</small>}</label>
  {error&&<p className="errorblock" role="alert">{error}</p>}
  <button className="btn primary" data-help="undo.save" disabled={busy}><Check/>{refund?'Enregistrer le remboursement':'Annuler '+number}</button>
 </form></Sheet>
}
