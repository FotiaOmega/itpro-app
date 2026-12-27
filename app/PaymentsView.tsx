'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {Archive,Ban,Check,ChevronRight,Download,Info,ReceiptText,ShieldCheck,Undo2} from 'lucide-react';
import {Avatar,Empty,Notice,Sheet,useMoney,useWork,type Message} from './ui';
import {centsText} from './forms';
import {actions,archiveCsv,archiveMissing,brokenAt,closures,detail,held,kept,live,moment,lastTake,nextEntry,paymentNumber,paymentsOf,readArchive,yearList,type Payment} from './payments';
import {amounts,quantity,rateText,rates} from './lines';
import {billTotal,currentBills,emptyBook,legalName} from './invoicing';
import {lowered,rebatesOf} from './rebate';
import {depositBill} from './deposits';
import {cap,euros,modes,parseMoney,pretty,quoteNumber,shortDate,today,total,type Quote,type Visit} from './model';
import {download} from './activity';

const looks={take:{tile:'mint',icon:Check},refund:{tile:'peach',icon:Undo2},cancel:{tile:'purple',icon:Ban},archive:{tile:'lightblue',icon:Archive}} as const;
export const signed=(cents:number)=>cents<0?'−\u00a0'+euros(-cents):euros(cents);
const scope=(period:string)=>period?'Année '+period:'Depuis le début';
const plural=(n:number,word:string)=>n+' '+word+(n>1?'s':'');
// L'argent reçu pour un devis est un acompte.
const entryName=(p:Payment,q?:Quote)=>q&&p.action==='take'?'Acompte':actions[p.action];
// Une ligne du journal. « full » nomme le client et le travail, pour une liste qui mélange plusieurs fiches.
export function EntryLine({p,full=false}:{p:Payment;full?:boolean}){
 const {rows,day,getPerson,show}=useWork(),{tile,icon:Icon}=looks[p.action];
 const q=rows.quotes.find(x=>x.id===p.target),row=full?q??rows.visits.find(x=>x.id===p.target):undefined,name=row&&getPerson(row.clientId)?.name;
 const when=p.day.slice(0,4)===day.slice(0,4)?shortDate(p.day):pretty(p.day);
 const facts=[paymentNumber(p),name&&(q||p.action!=='take')&&entryName(p,q),when,p.method,row?.label,p.action==='archive'&&scope(p.reason)];
 return <button className="dueline" data-help="entry.line" onClick={()=>show({type:'entry',seq:p.seq})}><span className={'tile '+tile}><Icon/></span>
  <div className="grow"><b>{name??entryName(p,q)}</b><small>{facts.filter(Boolean).join('\u00a0· ')}</small></div>
  {p.action!=='archive'&&<strong>{signed(p.amount)}</strong>}</button>
}
// Où en est l'argent d'un travail : réglé, en partie, rendu ou à rendre. « e » accorde le mot « réglé ».
const returned=(cents:number)=>euros(cents)+(cents<200?' rendu':' rendus')+' au client';
export function MoneyState({v,e}:{v:Visit;e:string}){
 const {rows,book=emptyBook(),show}=useWork(),{settled:done,due,owed:left,payable,back,over}=useMoney()(v),price=total(v);
 // « missing » : l'argent rendu que la facture demande encore. Tout rendre, sans acompte, c'est annuler la facture.
 const bill=currentBills(book).get(v.id),missing=bill?payable-left:0,whole=!!bill&&!bill.deposits&&missing===billTotal(lowered(bill,book.docs)),taken=lastTake(paymentsOf(rows,v.id));
 return <>{due<price&&<div className="info">{'Montant ramené de '+euros(price)+' à '+euros(due)+' par avoir.'}</div>}
  {done?<div className="info ok"><Check/>{'Réglé'+e+' le '+pretty(done.day)+' · '+done.method}</div>:left>0&&left<price&&<div className="info">{'Reste à régler '+euros(left)}</div>}
  {back>0&&<div className="info">{returned(back)}</div>}
  {over>0&&taken&&<><p className="warning">{'Ton client a payé '+euros(over)+' de trop. Rends-lui cette somme, puis note-la ici.'}</p>
   <button className="btn outline full" data-help="pay.refund" onClick={()=>show({type:'correct',seq:taken.seq,refund:true})}><Undo2/>Noter l’argent rendu</button></>}
  {bill&&missing>0&&(whole?<p className="warning">{'Tu as tout rendu. Il reste à annuler la facture '+bill.number+' par un avoir intégral.'}</p>:<>
   <p className="warning">{'Il manque un avoir de '+euros(missing)+'\u00a0: tu as rendu cette somme, mais la facture '+bill.number+' la demande encore.'}</p>
   <button className="btn outline full" data-help="bill.rebate" onClick={()=>show({type:'rebate',id:v.id,amount:missing})}><ReceiptText/>Faire l’avoir</button></>)}</>
}
export const ModeField=()=><label data-help="pay.method">Mode de règlement<select name="method" required defaultValue=""><option value="">Choisir</option>{modes.map(m=><option key={m}>{m}</option>)}</select></label>;
export const method=(f:FormData)=>f.get('method') as typeof modes[number];
export function PaymentForm({row:v}:{row:Visit}){
 const {rows,day,book=emptyBook(),show,payAction,busy,getPerson}=useWork();
 const [error,warn]=useState('');
 const {due,owed:left,payable:most,paid:given,back}=useMoney()(v);
 const known=detail(v,book.issuer,{bill:currentBills(book).get(v.id),quote:rows.quotes.find(q=>q.id===v.quote),paid:paymentsOf(rows,v.id)});
 const close=()=>show({type:'detail',id:v.id});
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  const f=new FormData(e.currentTarget),amount=parseMoney(String(f.get('amount')));
  const right=amount>0&&amount<=most;
  warn(right?'':'Indique un montant entre 0,01\u00a0€ et '+euros(most)+'.');
  if(right&&await payAction({action:'take',seq:nextEntry(rows),target:v.id,rev:v.rev,day:String(f.get('day')),method:method(f),amount,...(known?{}:{rate:Number(f.get('rate'))})}))close();
 }
 return <Sheet title="Enregistrer un règlement" back={close}><form className="form" onSubmit={submit}>
  <div className="billtotal"><span>{getPerson(v.clientId)?.name}</span><b>{euros(due)}</b></div>
  {(given>0||back>0)&&<div className="info">{[given>0&&'Déjà reçu\u00a0: '+euros(given)+' sur '+euros(due),back>0&&returned(back),left>0&&'Reste à régler\u00a0: '+euros(left)].filter(Boolean).join('. ')+'.'}</div>}
  <div className="pair"><label data-help="pay.amount">Montant reçu (€)<input name="amount" required inputMode="decimal" defaultValue={centsText(left||most)}/></label>
  <label data-help="pay.day">Reçu le<input name="day" type="date" required min="2000-01-01" max={day} defaultValue={day}/></label></div>
  <ModeField/>
  {!known&&<label data-help="pay.rate">TVA de ce travail<select name="rate" required defaultValue=""><option value="">Choisir</option>{[...rates].reverse().filter(r=>r>0||!book.issuer).map(r=><option key={r} value={r}>{r?rateText(r):'Pas de TVA, franchise en base'}</option>)}</select></label>}
  <div className="info"><Info/><span>Vérifie avant d’enregistrer&nbsp;: un règlement ne se modifie plus. Une erreur se corrige par une nouvelle ligne. Aucune carte n’est débitée.</span></div>
  {error&&<p className="errorblock" role="alert">{error}</p>}
  <button className="btn primary" data-help="pay.save" disabled={busy}><Check/>Enregistrer le règlement</button>
 </form></Sheet>
}
// Le détail d'une ligne du journal, avec ce qu'elle corrige ou ce qui la corrige.
export function EntrySheet({seq}:{seq:number}){
 const {rows,getPerson,show,book=emptyBook()}=useWork(),p=rows.payments.find(x=>x.seq===seq);
 if(!p)return <Sheet title="Règlement indisponible">Actualise les données.</Sheet>;
 const v=rows.visits.find(x=>x.id===p.target),q=rows.quotes.find(x=>x.id===p.target),row=v??q,name=getPerson(row?.clientId??'')?.name??'Client';
 const own=paymentsOf(rows,p.target),undone=own.find(x=>x.original===seq),bill=q&&depositBill(book.docs,p);
 const other=(n:number,text:string)=><button className="btn outline full" data-help="entry.linked" onClick={()=>show({type:'entry',seq:n})}>{text+' '+paymentNumber({seq:n})}</button>;
 return <Sheet title={entryName(p,q)+' '+paymentNumber(p)}>
  {p.action==='archive'?<p>{'Archive téléchargée\u00a0: '+scope(p.reason).toLowerCase()+', jusqu’à '+paymentNumber({seq:p.original})+'.'}</p>:<>
   <div className="balance">{signed(p.amount)}</div>
   {p.action!=='cancel'&&<p>{(p.action==='take'?'Reçu le ':'Rendu le ')+pretty(p.day)+' · '+p.method}</p>}
   {p.original>0&&other(p.original,p.action==='cancel'?'Annule':'Rend')}{undone&&other(undone.seq,undone.action==='cancel'?'Annulé par':'Rendu par')}
   {p.reason&&<p className="notes">{'Motif\u00a0: '+p.reason}</p>}
   {row&&<button className="customer clickable" data-help="entry.source" onClick={()=>show({type:q?'quote':'detail',id:row.id})}><Avatar name={name}/><div className="grow"><b>{name}</b><small>{q?'Devis '+quoteNumber(q)+' · '+q.label:row.label+' · '+shortDate(row.date)}</small></div><ChevronRight size={17}/></button>}
   <div className="bill">{p.lines.map((l,i)=><div key={i}><span>{[l.label,l.qty!==1&&quantity(l),l.rate>0&&'TVA '+rateText(l.rate)].filter(Boolean).join(' · ')}</span><b>{euros(amounts(l).gross)}</b></div>)}
   <div className="billtotal"><span>{q?'Total du devis':p.doc?'Facture '+p.doc:'Total du travail'}</span><b>{euros(p.total)}</b></div></div>
   {bill&&<button className="btn outline full" data-help="bill.line" onClick={()=>show({type:'document',bill})}><ReceiptText/>{'Facture d’acompte '+bill.number}</button>}</>}
  <p className="hint">{'Enregistré le '+moment(p.at)+'. Cette ligne ne se modifie plus.'}{p.restored&&' Restaurée depuis une sauvegarde le '+moment(p.restored)+'.'}</p>
  {(q?held(own):v?live(own):[]).includes(p)&&<button className="btn outline full" data-help="entry.correct" onClick={()=>show({type:q?'undo':'correct',seq})}><Undo2/>Corriger</button>}
 </Sheet>
}
// « refund » : l'artisan vient noter l'argent qu'il a rendu, et rien d'autre.
export function CorrectForm({seq,refund:giving=false}:{seq:number;refund?:boolean}){
 const {rows,day,book=emptyBook(),show,payAction,busy}=useWork(),money=useMoney(),p=rows.payments.find(x=>x.seq===seq),v=rows.visits.find(x=>x.id===p?.target);
 const [refund,choose]=useState(giving),[error,warn]=useState('');
 if(!p||!v)return <Sheet title="Règlement indisponible">Actualise les données.</Sheet>;
 // L'acompte se corrige depuis sa propre ligne : ici, seul compte l'argent de cette fiche.
 const number=paymentNumber(p),given=kept(rows,v.id),target=v.id,bill=currentBills(book).get(target);
 // Ce qu'un avoir déjà fait oblige à rendre.
 const {over}=money(v),last=over>0&&bill?rebatesOf(bill,book.docs).at(-1):undefined;
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  const f=new FormData(e.currentTarget),reason=String(f.get('reason')).trim(),amount=refund?parseMoney(String(f.get('amount'))):0,next=nextEntry(rows);
  const problem=!reason?'Écris le motif.':refund&&!(amount>0&&amount<=given)?'Indique un montant entre 0,01\u00a0€ et '+euros(given)+'.':'';
  warn(problem);if(problem)return;
  if(await payAction(refund?{action:'refund',seq:next,target,rev:v!.rev,day:String(f.get('day')),method:method(f),amount,reason}:{action:'cancel',seq:next,target,original:seq,reason}))show({type:'detail',id:target});
 }
 const pick=(next:boolean)=>{choose(next);warn('')};
 return <Sheet title={giving?'Noter l’argent rendu':'Corriger '+number} back={()=>show(giving?{type:'detail',id:target}:{type:'entry',seq})}><form className="form" onSubmit={submit}>
  {p.action==='take'&&!giving&&<><strong>Que s’est-il passé&nbsp;?</strong><div className="choices" data-help="correct.kind">{['Erreur de saisie','J’ai rendu de l’argent'].map((name,i)=><button type="button" key={name} aria-pressed={refund===!!i} className={refund===!!i?'selected':''} onClick={()=>pick(!!i)}>{name}</button>)}</div></>}
  <p className="hint">{refund?'À noter une fois l’argent vraiment rendu. Burodepoche ne rembourse pas le client à ta place, et ne lui réclame plus cette somme.':'Une ligne inverse annule '+number+', au même jour. Les deux restent dans le journal. Fais pareil pour un chèque refusé par la banque.'}</p>
  {refund&&bill&&<div className="info"><Info/><span>{last?'Il reste '+euros(over)+' à rendre à ton client, d’après l’avoir '+last.number+'.':'La facture '+bill.number+' ne change pas. Il faut un avoir du même montant\u00a0: Burodepoche te le propose juste après.'}</span></div>}
  {refund&&<><div className="pair"><label data-help="correct.amount">Montant rendu (€)<input name="amount" required inputMode="decimal" defaultValue={centsText(last?over:Math.min(p.amount,given))}/></label>
  <label data-help="correct.day">Rendu le<input name="day" type="date" required min="2000-01-01" max={day} defaultValue={day}/></label></div><ModeField/></>}
  <label data-help="correct.reason">Motif<input name="reason" key={String(refund)} required maxLength={300} defaultValue={refund&&last?'Avoir '+last.number:''} placeholder={refund?'Ex. geste commercial':'Ex. mauvais montant'}/></label>
  {error&&<p className="errorblock" role="alert">{error}</p>}
  <button className="btn primary" data-help="correct.save" disabled={busy}><Check/>{refund?'Enregistrer le remboursement':'Annuler '+number}</button>
 </form></Sheet>
}

const step=40;
// Toutes les lignes, les clôtures et l'archive. La suite entière est vérifiée à chaque ouverture.
export function Journal(){
 const {rows:{payments:list},day,book=emptyBook(),company,payAction,busy}=useWork(),years=archiveMissing(list,day);
 const [broken,setBroken]=useState<number|null>(null),[tab,setTab]=useState(0),[limit,more]=useState(step);
 const [period,choose]=useState(''),[made,tell]=useState<Message|null>(null),[checked,report]=useState<Message|null>(null);
 useEffect(()=>{let current=true;void brokenAt(list).then(n=>{if(current)setBroken(n)});return ()=>{current=false}},[list]);
 const periods=tab?closures(list,(['day','month','year'] as const)[tab-1]):[];
 const named=(at:string)=>at.length===4?at:at.length===7?cap(pretty(at+'-01',{month:'long',year:'numeric'})):pretty(at);
 // Le journal garde la trace de chaque archive, avant même que le fichier soit prêt.
 async function archive(){
  tell(null);
  const trace=await payAction({action:'archive',seq:nextEntry({payments:list}),period,last:list.at(-1)!.seq});
  if(!trace)return;
  const me={name:book.issuer?legalName(book.issuer):company.name,siren:book.issuer?.siren??'',period,at:trace.at};
  download('Burodepoche-reglements-'+(period||'complet')+'-'+today(new Date(trace.at))+'.csv',archiveCsv(list,me),'text/csv;charset=utf-8');
  tell({text:'Archive téléchargée. Le journal en garde la trace\u00a0: '+paymentNumber(trace)+'.'});
 }
 async function verify(file?:File){
  report(null);if(!file)return;
  const found=readArchive(await file.text().catch(()=>'')),from=found[0]?.seq;
  if(!found.length){report({text:'Ce fichier n’est pas une archive des règlements de Burodepoche.',error:true});return}
  const wrong=await brokenAt(found,from);
  if(wrong)report({text:'Archive modifiée ou abîmée\u00a0: la ligne '+paymentNumber({seq:wrong})+' ne correspond plus à son empreinte.',error:true});
  else if(!found.every(p=>list[p.seq-1]?.hash===p.hash))report({text:'Ce fichier n’est pas abîmé, mais il ne vient pas de ce journal.',error:true});
  else report({text:'Archive intacte\u00a0: '+plural(found.length,'ligne')+', de '+paymentNumber(found[0])+' à '+paymentNumber(found.at(-1)!)+', comme dans ton journal.'});
 }
 return <Sheet title="Journal des règlements" wide>
  <p className="hint">Chaque règlement s’ajoute ici, dans l’ordre. Une ligne ne se modifie pas et ne s’efface pas. Une correction est une nouvelle ligne.</p>
  {!list.length?<Empty title="Aucun règlement">Le premier apparaîtra ici dès que tu l’enregistres.</Empty>:<>
   {broken===null?<div className="info" role="status">Vérification du journal…</div>:broken?<p className="errorblock" role="alert">{'Le journal ne correspond plus à ses empreintes à partir de la ligne '+paymentNumber({seq:broken})+'. Fais une sauvegarde avant toute autre action.'}</p>
    :<div className="info ok" role="status"><ShieldCheck/>{'Journal intact, '+plural(list.length,'ligne')+' vérifiée'+(list.length>1?'s':'')+'.'}</div>}
   <div className="billtotal" data-help="journal.total"><span>Total depuis le début</span><b>{signed(list.at(-1)!.totals.ever)}</b></div>
   <div className="tabs journal-tabs" data-help="journal.tabs">{['Lignes','Jours','Mois','Années'].map((name,i)=><button key={name} className={tab===i?'on':''} aria-pressed={tab===i} onClick={()=>{setTab(i);more(step)}}>{name}</button>)}</div>
   {!tab&&<div data-help="journal.lines">{[...list].reverse().slice(0,limit).map(p=><EntryLine key={p.seq} p={p} full/>)}</div>}
   {periods.slice(0,limit).map(c=><div className="bill-row" key={c.period}><span className="grow"><b>{named(c.period)}</b><small>{plural(c.count,'ligne')+' · Cumul '+signed(c.ever)}</small></span><span><b>{signed(c.total)}</b></span></div>)}
   {limit<(tab?periods:list).length&&<button className="link full" data-help="list.more" onClick={()=>more(limit+step)}>Voir la suite</button>}
   <div className="subsection form"><h3>Archive</h3>
    <p className="hint">Le fichier à garder et à montrer en cas de contrôle. Fais-en un au moins une fois par an et garde-le six ans.</p>
    {years.length>0&&<p className="warning">Il manque l’archive de {yearList(years)}.</p>}
    <label data-help="archive.period">Période<select value={period} onChange={e=>choose(e.target.value)}><option value="">Depuis le début</option>{closures(list,'year').map(c=><option key={c.period} value={c.period}>{scope(c.period)}</option>)}</select></label>
    <button className="btn primary" data-help="archive.save" disabled={busy} onClick={archive}><Download/>Télécharger l’archive</button>
    <Notice message={made}/></div></>}
  <div className="subsection form"><label data-help="archive.verify">Vérifier une archive<input type="file" accept=".csv,text/csv" onChange={e=>void verify(e.target.files?.[0])}/></label>
   <Notice message={checked}/></div>
 </Sheet>
}
