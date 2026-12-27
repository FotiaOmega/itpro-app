'use client';
import {useState,type FormEvent} from 'react';
import {Info} from 'lucide-react';
import {centsText} from './forms';
import {billTotal,currentBills,emptyBook,nextSeq,reference} from './invoicing';
import {rateText,sums} from './lines';
import {euros,parseMoney} from './model';
import {lowered,rebateProblem,rest} from './rebate';
import {Sheet,useMoney,useWork} from './ui';

// Baisser une facture déjà émise, par un avoir partiel. « amount » : l'argent déjà rendu au client, qui attend son avoir.
export function RebateForm({id,amount=0}:{id:string;amount?:number}){
  const {rows,day,book=emptyBook(),show,billAction,busy}=useWork(),money=useMoney();
  const v=rows.visits.find(x=>x.id===id),bill=currentBills(book).get(id),left=bill?rest(bill,book.docs):[];
  const [typed,type]=useState<Record<number,string>>(()=>left.length===1&&amount?{[left[0].rate]:centsText(amount)}:{});
  const [checked,confirm]=useState(false),[error,warn]=useState('');
  if(!v||!bill||!left.length)return <Sheet title="Facture indisponible">Actualise les données.</Sheet>;
  const several=sums(bill.draft.lines).byRate.size>1,seq=nextSeq(book),number=reference(bill.issuer,seq);
  const shares=left.map(({rate})=>({rate,amount:typed[rate]?.trim()?parseMoney(typed[rate]):0})).filter(s=>s.amount!==0);
  const problem=rebateProblem(bill,book.docs,shares),sum=shares.reduce((n,s)=>n+s.amount,0),asked=billTotal(lowered(bill,book.docs));
  const {due,paid}=money(v),back=paid-(due-sum);
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const reason=String(new FormData(e.currentTarget).get('reason')).trim(),wrong=problem||(reason?'':'Écris le motif.');
    warn(wrong);
    if(wrong||!checked)return;
    const item=await billAction({action:'rebate',visitId:id,visitRev:v!.rev,invoiceId:bill!.id,day,seq,reason,confirmed:true,amounts:shares});
    if(item?.kind==='credit')show({type:'document',bill:item});
  }
  return <Sheet title="Baisser le montant" back={()=>show({type:'document',bill})}><form className="form" onSubmit={submit}>
    <p className="hint">{'La facture '+bill.number+' ne change plus. Burodepoche fait un avoir\u00a0: un document pour ton client, qui enlève une somme de cette facture.'}</p>
    {amount>0&&left.length>1&&<div className="info"><Info/><span>{'Tu as rendu '+euros(amount)+' à ton client\u00a0: répartis cette somme entre les taux.'}</span></div>}
    {left.map(({rate,amount:most})=><label data-help="rebate.amount" key={rate}>{'Somme à enlever'+(rate?' TTC':'')+(several?', taux de '+rateText(rate):'')+' (€)'}
      <input inputMode="decimal" required={!several} value={typed[rate]??''} onChange={e=>{type({...typed,[rate]:e.target.value});confirm(false);warn('')}}/><small>{'Au plus '+euros(most)+'.'}</small></label>)}
    <label data-help="rebate.reason">Motif, écrit sur l’avoir<input name="reason" required maxLength={300} placeholder="Ex. geste commercial, heure comptée en trop"/></label>
    {!problem&&<><div className="billtotal" role="status"><span>{'La facture passe de '+euros(asked)+' à'}</span><b>{euros(asked-sum)}</b></div>
      {back>0&&<div className="info"><Info/><span>{'Ton client a déjà payé '+euros(paid)+'\u00a0: il faudra lui rendre '+euros(back)+', puis le noter. Burodepoche ne rembourse pas à ta place.'}</span></div>}</>}
    <label className="check" data-help="rebate.check"><input type="checkbox" checked={checked} onChange={e=>confirm(e.target.checked)}/>J’ai vérifié la somme et le motif. Cet avoir ne pourra plus changer.</label>
    {error&&<p className="errorblock" role="alert">{error}</p>}
    <button className="btn primary" data-help="rebate.save" disabled={!checked||busy}>{'Émettre l’avoir '+number}</button>
  </form></Sheet>
}
