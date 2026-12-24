'use client';
import {useEffect,useMemo,useState,type FormEvent} from 'react';
import {Building2,Check,ClipboardList,Copy,CreditCard,Download,FileText,Mail,Plus,Printer,ReceiptText,Share2,Trash2} from 'lucide-react';
import {useJob,useModules,useWork,Sheet,Empty,Notice,SearchBox,type Message} from './ui';
import {amounts,bookCsv,currentBills,draftSchema,emptyBook,issueProblem,legalName,makeInvoice,newDraft,nextSeq,operations,rateText,rates,reference,sellerSchema,sums,terms,type Bill,type Book,type Line} from './invoicing';
import {euros,normalized,parseMoney,pretty,shortDate,total,type Visit} from './model';
import {download} from './activity';

const active=(book:Book,v:Visit)=>currentBills(book).get(v.id);
function status(b:Bill,v:Visit|undefined,cancelled:boolean,day:string){
 if(b.kind==='credit')return 'Avoir';
 if(cancelled)return 'Annulée';
 if(v?.paid)return 'Réglée';
 return b.draft.due<day?'En retard':'À encaisser';
}
export function Billing(){
 const {book=emptyBook(),rows,day,show,getPerson}=useWork(),job=useJob();
 const [query,search]=useState(''),[filter,select]=useState('Toutes');
 const [period,choose]=useState('');
 const current=useMemo(()=>currentBills(book),[book]);
 const visits=new Map(rows.visits.map(v=>[v.id,v]));
 const open=rows.visits.filter(v=>v.state==='fini'&&total(v)>0&&!current.has(v.id)).reverse();
 const unpaid=[...current.values()].filter(b=>!visits.get(b.draft.visitId)?.paid);
 const due=unpaid.filter(b=>b.draft.due<day);
 const sum=(docs:Bill[])=>docs.reduce((n,b)=>n+sums(b.draft.lines).gross,0);
 const selected=book.docs.filter(b=>!period||b.day.startsWith(period));
 const label=(b:Bill)=>status(b,visits.get(b.draft.visitId),current.get(b.draft.visitId)?.id!==b.id,day);
 const found=selected.filter(b=>(filter==='Toutes'||filter==='Impayées'&&['En retard','À encaisser'].includes(label(b))||label(b)===filter)&&normalized([b.draft.buyer,b.number,b.draft.purchase,b.draft.buyerSiren].join(' ')).includes(normalized(query)));
 const cleared=new Set(book.docs.filter(b=>b.kind==='invoice').map(b=>b.draft.visitId+':'+b.draft.rev));
 return <div className="billing-board">
  <section className="card bill-stats">
    <button onClick={()=>document.getElementById('waiting-bills')?.scrollIntoView({block:'start'})}><span>À facturer</span><strong>{open.length}</strong><small>{open.length>1?job.many+' terminé'+job.e+'s':job.name+' terminé'+job.e}</small></button>
    <button onClick={()=>{choose('');search('');select('Impayées');document.getElementById('ledger')?.scrollIntoView({block:'start'})}}><span>À encaisser</span><strong>{euros(sum(unpaid))}</strong><small>{unpaid.length} {unpaid.length>1?'factures':'facture'}</small></button>
    <button onClick={()=>{choose('');search('');select('En retard');document.getElementById('ledger')?.scrollIntoView({block:'start'})}}><span>En retard</span><strong className={due.length?'alert-text':''}>{euros(sum(due))}</strong><small>{due.length} à relancer</small></button>
  </section>
  <div className="board">
   <div className="bill-stack">
   <section className="card pad">
    <div className="section-title"><h2>Mon entreprise</h2><button className="link" onClick={()=>show({type:'issuer'})}><Building2/>{book.issuer?'Modifier':'Configurer'}</button></div>
    {book.issuer?<><p>{legalName(book.issuer)}<small>SIREN {book.issuer.siren}</small></p><div className="info"><ReceiptText/>Prochain numéro · {reference(book.issuer,nextSeq(book))}</div></>:<p className="hint">Configure ton identité, ta TVA et ta numérotation avant de préparer une facture.</p>}
    <p className="hint">Vérifie la numérotation avant émission. Les PDF ne sont pas transmis à une plateforme de facturation électronique.</p>
   </section>
   <section id="waiting-bills" className="card pad">
    <div className="section-title"><h2>À facturer</h2><span className="count">{open.length}</span></div>
    {!open.length&&<Empty title={job.none+' à facturer'}>Les {job.many} terminé{job.e}s avec un montant positif apparaissent ici.</Empty>}
    {open.map(v=>{
     const draft=book.drafts.find(d=>d.visitId===v.id);
     return <button className="bill-row" key={v.id} onClick={()=>show(book.issuer?{type:'draft',id:v.id}:{type:'issuer',returnId:v.id})}>
      <span className="tile lightblue"><ClipboardList/></span><span className="grow"><b>{getPerson(v.clientId)?.name}</b>
      <small>{shortDate(v.date)} · {v.label}</small></span><span><b>{euros(total(v))}</b>
      <small>{draft&&!cleared.has(v.id+':'+draft.rev)?'Brouillon':v.paid?'Déjà réglé'+job.e:'Préparer'}</small></span></button>
    })}
   </section></div>
   <section id="ledger" className="card pad">
    <div className="section-title"><h2>Registre</h2><button className="link" disabled={!found.length} onClick={()=>download('ITPRO-registre-'+(period||day)+'.csv',bookCsv(found,rows.visits),'text/csv;charset=utf-8')}><Download/>CSV</button></div>
    <SearchBox placeholder="Numéro, client, bon de commande…" value={query} set={search}/>
    <div className="bill-filters"><select aria-label="État" value={filter} onChange={e=>select(e.target.value)}>{['Toutes','Impayées','À encaisser','En retard','Réglée','Annulée','Avoir'].map(f=><option key={f}>{f}</option>)}</select>
    <select aria-label="Période d’émission" value={period} onChange={e=>choose(e.target.value)}><option value="">Tous les mois</option>{[...new Set(book.docs.map(b=>b.day.slice(0,7)))].map(m=><option key={m} value={m}>{pretty(m+'-01',{month:'long',year:'numeric'})}</option>)}</select></div>
    {!found.length&&<Empty title="Aucun document">Seules les factures émises et les avoirs apparaissent ici.</Empty>}
    {found.map(b=><button className="bill-row" key={b.id} onClick={()=>show({type:'document',bill:b})}>
     <span className="grow"><b>{b.number} · {b.draft.buyer}</b><small>{shortDate(b.day)}{b.kind==='invoice'?' · Éch. '+shortDate(b.draft.due):' · '+b.original}</small></span>
     <span><b>{euros((b.kind==='credit'?-1:1)*sums(b.draft.lines).gross)}</b><small className={label(b)==='En retard'?'alert-text':''}>{label(b)}</small></span>
    </button>)}
   </section>
  </div>
 </div>
}

const take=(f:FormData,k:string)=>String(f.get(k)??'').trim();
const compact=(s:string)=>s.toUpperCase().replace(/\s/g,'');
export function IssuerForm({returnId}:{returnId?:string}){
 const {book,billAction,busy,show}=useWork(),s=book.issuer,locked=book.docs.length>0;
 const [form,setForm]=useState<string>(s?.form??''),[tax,setTax]=useState<string>(s?.tax??'');
 const [error,warn]=useState('');
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();warn('');
  const f=new FormData(e.currentTarget),get=(k:string)=>take(f,k);
  const data=sellerSchema.safeParse({kind:'issuer',rev:s?.rev??0,legal:get('legal'),form,companyType:get('companyType'),capital:get('capital'),address:get('address'),
   email:get('email'),siren:compact(get('siren')),tax,vatId:compact(get('vatId')),debits:f.has('debits'),instructions:get('instructions'),mentions:get('mentions'),
   prefix:compact(get('prefix')),initial:Number(get('initial')),delay:Number(get('delay'))});
  if(!data.success){const i=data.error.issues[0];warn(i.path[0]==='siren'?'SIREN incorrect. Vérifie les neuf chiffres.':!i.path.length?i.message:'Vérifie les champs et la numérotation.');return}
  if(await billAction({action:'seller',value:data.data}))show(returnId?{type:'draft',id:returnId}:null);
 }
 return <Sheet title="Informations de facturation"><form className="form" onSubmit={submit}>
  <p className="hint">Modèle en euros pour les opérations françaises courantes. Vérifie tes mentions et ton régime avant toute émission.</p>
  <label>Statut<select value={form} onChange={e=>setForm(e.target.value)} required><option value="">Choisir</option><option value="EI">Entreprise individuelle, micro incluse</option><option>Société</option></select></label>
  <label>{form==='EI'?'Prénom et nom, sans la mention EI':'Dénomination sociale'}<input name="legal" required maxLength={130} defaultValue={s?.legal}/></label>
  {form==='Société'&&<div className="bill-filters"><label>Forme juridique<input required name="companyType" maxLength={40} defaultValue={s?.companyType}/></label><label>Capital avec devise<input required name="capital" maxLength={40} defaultValue={s?.capital}/></label></div>}
  <label>SIREN<input name="siren" required inputMode="numeric" readOnly={locked} maxLength={11} defaultValue={s?.siren}/></label>
  <label>Adresse complète du siège<textarea name="address" rows={2} maxLength={320} required defaultValue={s?.address}/></label>
  <label>E-mail de contact<input name="email" type="email" maxLength={254} defaultValue={s?.email}/></label>
  <label>Régime de TVA<select value={tax} required onChange={e=>setTax(e.target.value)}><option value="">À vérifier</option><option value="franchise">Franchise en base</option><option value="tva">TVA facturée</option></select></label>
  {tax==='tva'&&<><label>Numéro de TVA français<input name="vatId" maxLength={18} required defaultValue={s?.vatId}/></label>
  <label className="check"><input type="checkbox" name="debits" defaultChecked={s?.debits}/>Option pour les débits</label></>}
  <h3>Série unique · factures et avoirs</h3>
  <div className="bill-filters"><label>Préfixe<input name="prefix" required readOnly={locked} maxLength={16} defaultValue={s?.prefix??'F-'}/></label>
  <label>Premier numéro<input type="number" inputMode="numeric" required min={1} max={999999999} readOnly={locked} name="initial" defaultValue={s?.initial}/></label></div>
  <small>Exemple avec F- et 1, le premier document porte le numéro F-000001. Le SIREN et la série sont verrouillés dès la première émission.</small>
  <label>Délai de paiement par défaut, en jours<input name="delay" type="number" min={0} max={60} required defaultValue={s?.delay??0}/></label>
  <label>Instructions de règlement<textarea name="instructions" required maxLength={350} defaultValue={s?.instructions} placeholder="Modes acceptés, coordonnées de règlement…"/></label>
  <label>Mentions complémentaires<textarea name="mentions" rows={3} maxLength={600} defaultValue={s?.mentions} placeholder="Immatriculation, assurance, adresse de facturation distincte…"/></label>
  {error&&<div className="errorblock" role="alert">{error}</div>}
  <button disabled={busy} className="btn primary"><Check/>Enregistrer le profil</button>
 </form></Sheet>
}

type EditLine={label:string;qty:string;unit:string;rate:number};
function parseLine(l:EditLine):Line{return {label:l.label,qty:Number(l.qty),unit:parseMoney(l.unit),rate:l.rate}}
export function DraftForm({id}:{id:string}){
 const {book,rows,day,getPerson,show,busy,billAction}=useWork(),job=useJob();
 const s=book.issuer!,v=rows.visits.find(x=>x.id===id)!,p=getPerson(v.clientId)!;
 const prev=book.drafts.find(d=>d.visitId===id);
 const d=prev&&prev.clientId===v.clientId?prev:newDraft(v,p,s,day);
 const [business,setBusiness]=useState(d.business),[error,warn]=useState('');
 const [lines,edit]=useState<EditLine[]>(()=>d.lines.map(l=>({label:l.label,qty:String(l.qty),unit:(l.unit/100).toFixed(2).replace('.',','),rate:s.tax==='tva'?l.rate||2000:0})));
 const set=(i:number,patch:Partial<EditLine>)=>edit(before=>before.map((l,j)=>j===i?{...l,...patch}:l));
 const numbers=lines.map(parseLine);
 const t=sums(numbers);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();warn('');
  const f=new FormData(e.currentTarget),get=(k:string)=>take(f,k);
  const value=draftSchema.safeParse({...d,rev:prev?.rev??0,buyer:get('buyer'),address:get('address'),business,buyerSiren:compact(get('buyerSiren')),buyerVat:compact(get('buyerVat')),
    purchase:get('purchase'),delivery:get('delivery'),operation:get('operation'),due:get('due'),note:get('note'),lines:numbers});
  if(!value.success){warn('Vérifie les lignes, les identifiants et les montants. Saisis les prix positifs avec deux décimales au maximum.');return}
  const out=await billAction({action:'draft',value:value.data,visitRev:v.rev,issuerRev:s.rev});
  if(out)show({type:'issue',id});
 }
 return <Sheet title="Brouillon de facture" wide><form className="form" onSubmit={submit}>
  <div className="info"><FileText/><span>{v.label} · {pretty(v.date)}<br/>Montant {job.of} · {euros(total(v))}{v.paid?' · Déjà réglé'+job.e:''}</span></div>
  <label>Client à facturer<input name="buyer" required maxLength={150} defaultValue={d.buyer}/></label>
  <label>Adresse de facturation<textarea name="address" rows={2} maxLength={320} defaultValue={d.address}/></label>
  <label className="check"><input type="checkbox" checked={business} onChange={e=>setBusiness(e.target.checked)}/>Client professionnel</label>
  {business&&<div className="bill-filters"><label>SIREN du client<input name="buyerSiren" inputMode="numeric" defaultValue={d.buyerSiren}/></label><label>TVA du client<input name="buyerVat" defaultValue={d.buyerVat}/></label></div>}
  <label>Nature de l’opération<select name="operation" defaultValue={d.operation}>{operations.map(o=><option key={o}>{o}</option>)}</select></label>
  <div className="bill-filters"><label>Échéance<input name="due" type="date" required defaultValue={d.due}/></label><label>Bon de commande<input name="purchase" maxLength={100} defaultValue={d.purchase}/></label></div>
  <label>Adresse de livraison si différente<input name="delivery" maxLength={320} defaultValue={d.delivery}/></label>
  <h3>Prestations et matériel</h3>
  {lines.map((l,i)=><div className="bill-edit" key={i}>
    <label>Désignation {i+1}<input required maxLength={160} value={l.label} onChange={e=>set(i,{label:e.target.value})}/></label>
    <div className="bill-qty"><label>Qté<input value={l.qty} type="number" min={1} max={9999} inputMode="numeric" required onChange={e=>set(i,{qty:e.target.value})}/></label>
    <label>PU TTC (€)<input required inputMode="decimal" value={l.unit} onChange={e=>set(i,{unit:e.target.value})}/></label>
    <label>TVA<select disabled={s.tax==='franchise'} value={l.rate} onChange={e=>set(i,{rate:Number(e.target.value)})}>{rates.filter(r=>s.tax==='franchise'?r===0:r>0).map(r=><option value={r} key={r}>{rateText(r)}</option>)}</select></label>
    <button type="button" className="iconbtn danger" aria-label={'Supprimer la ligne '+(i+1)} disabled={lines.length===1} onClick={()=>edit(lines.filter((_,j)=>j!==i))}><Trash2/></button></div>
  </div>)}
  <button className="btn outline" type="button" disabled={lines.length>=30} onClick={()=>edit([...lines,{label:'',qty:'1',unit:'',rate:s.tax==='tva'?2000:0}])}><Plus/>Ajouter une ligne</button>
  {Number.isFinite(t.gross)&&<div className="billtotal"><span>{euros(t.net)} HT · TVA {euros(t.tax)}</span><b>{euros(t.gross)} TTC</b></div>}
  {t.gross!==total(v)&&<small>Le total devra correspondre au montant {job.of} avant émission.</small>}
  <label>Note visible sur la facture<textarea name="note" maxLength={600} defaultValue={d.note}/></label>
  {error&&<p role="alert" className="errorblock">{error}</p>}
  <button disabled={busy} className="btn primary">Enregistrer et vérifier</button>
 </form></Sheet>
}

function Paper({bill:b,draft=false}:{bill:Bill;draft?:boolean}){
 const d=b.draft,s=b.issuer,t=sums(d.lines),credit=b.kind==='credit',factor=credit?-1:1;
 return <article className="bill-paper">
  <div className="section-title"><strong>{s.legal}</strong><h2>{draft?'BROUILLON':(credit?'Avoir ':'Facture ')+b.number}</h2></div>
  <div className="bill-parties">
   <div><small>Émetteur</small><b>{legalName(s)}</b><div>{s.address}</div>SIREN {s.siren}{s.vatId&&<div>TVA {s.vatId}</div>}<div>{s.email}</div></div>
   <div><small>Client</small><b>{d.buyer}</b><div>{d.address}</div>{d.buyerSiren&&<div>SIREN {d.buyerSiren}</div>}{d.buyerVat&&<div>TVA {d.buyerVat}</div>}</div>
  </div>
  <p>{d.operation}<br/>Émission le {pretty(b.day)} · Prestation ou livraison le {pretty(b.serviceDay)}
  {credit?<><br/>Annulation intégrale de {b.original} du {pretty(b.originalDay)} · {b.reason}</>:<><br/>Échéance le {pretty(d.due)}</>}
  {d.purchase&&<><br/>Commande {d.purchase}</>}{d.delivery&&<><br/>Livraison à {d.delivery}</>}</p>
  {d.lines.map((l,i)=><div className="bill-line" key={i}><div className="grow">{l.label}
  <small>{l.qty*factor} × {(amounts(l).unitNet/100).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:6})} € HT · TVA {rateText(l.rate)}</small></div>
  <b>{euros(amounts(l).net*factor)} HT</b></div>)}
  <div className="bill-line"><span>Total HT</span><b>{euros(factor*t.net)}</b></div>
  {[...t.byRate].map(([r,v])=><div className="bill-line" key={r}><span>TVA {rateText(r)} sur {euros(factor*v.net)}</span><b>{euros(v.tax*factor)}</b></div>)}
  <div className="billtotal">Total TTC<b>{euros(t.gross*factor)}</b></div>
  <div className="bill-terms">{terms(b).map((line,i)=><p key={i}>{line}</p>)}</div>
 </article>
}
export function Issue({id}:{id:string}){
 const {book,rows,show,busy,day,billAction}=useWork();
 const [checked,confirm]=useState(false);
 const d=book.drafts.find(x=>x.visitId===id)!,s=book.issuer!,v=rows.visits.find(x=>x.id===id)!;
 const seq=nextSeq(book),b=makeInvoice(s,d,v.date,day,seq);
 const error=issueProblem(s,d,v,day);
 async function send(){
  if(!checked||error)return;
  const item=await billAction({action:'issue',visitId:id,visitRev:v.rev,issuerRev:s.rev,draftRev:d.rev,seq,day,confirmed:true});
  if(item?.kind==='invoice')show({type:'document',bill:item});
 }
 return <Sheet title="Vérifier le brouillon" wide back={()=>show({type:'draft',id})}>
  <Paper bill={b} draft/>
  <div className="not-paper form">
   {error?<div className="warning" role="alert">{error}</div>:<>
   <label className="check"><input type="checkbox" checked={checked} onChange={e=>confirm(e.target.checked)}/>J’ai vérifié la série, les mentions et l’absence de double facturation. L’émission de {b.number} fige le document.</label>
   <button className="btn primary" disabled={!checked||busy} onClick={send}>Émettre {b.number}</button></>}
   <button className="btn outline" disabled={busy} onClick={()=>show({type:'draft',id})}>Modifier</button>
   <button className="link" disabled={busy} onClick={()=>show(null)}>Conserver le brouillon</button>
  </div>
 </Sheet>
}
export function PDFButtons({bill}:{bill:Bill}){
 const [file,set]=useState<{url:string;file:File}|null>(null),[failed,fail]=useState(false);
 const [message,notify]=useState('');
 useEffect(()=>{
  let stopped=false,url='';
  set(null);fail(false);
  void import('./billPdf').then(m=>m.makePDF(bill)).then(bytes=>{
   if(stopped)return;
   const file=new File([new Uint8Array(bytes)],(bill.kind==='credit'?'Avoir-':'Facture-')+bill.number+'.pdf',{type:'application/pdf'});
   url=URL.createObjectURL(file);set({url,file});
  }).catch(()=>{if(!stopped)fail(true)});
  return ()=>{stopped=true;if(url)URL.revokeObjectURL(url)};
 },[bill]);
 async function share(){
  if(!file)return;
  try{await navigator.share({files:[file.file],title:bill.number})}
  catch(e){if((e as Error).name!=='AbortError')notify('Partage indisponible. Télécharge le PDF puis partage-le depuis Fichiers.')}
 }
 return <div className="not-paper">
  {file?<><a className="btn primary full" download={file.file.name} href={file.url}><Download/>Télécharger le PDF</a>
    {navigator.canShare?.({files:[file.file]})&&<button className="btn outline full" onClick={share}><Share2/>Partager le PDF</button>}</>:
    failed?<Notice message={{text:'PDF direct indisponible pour ce texte. Utilise l’impression.',error:true}}/>:<p role="status">Préparation du PDF…</p>}
  <Notice message={message?{text:message,error:true}:null}/>
  <button className="btn outline full" onClick={()=>window.print()}><Printer/>Imprimer ou enregistrer</button>
 </div>
}
export function BillDocument({bill:b,archive=false}:{bill:Bill;archive?:boolean}){
 const {book,rows,show,busy,day,billAction,getPerson}=useWork(),job=useJob();
 const [reason,explain]=useState(''),[credit,toggle]=useState(false),[checked,confirm]=useState(false);
 const [feedback,say]=useState<Message|null>(null);
 const v=rows.visits.find(x=>x.id===b.draft.visitId);
 const live=!archive&&v&&active(book,v)?.id===b.id;
 const seq=nextSeq(book);
 const body='Bonjour,\n\nJe me permets de vous contacter au sujet de la facture '+b.number+' de '+euros(sums(b.draft.lines).gross)+', à échéance du '+pretty(b.draft.due)+'. Si le règlement a déjà été effectué, merci de ne pas tenir compte de ce message.\n\nCordialement,\n'+b.issuer.legal;
 const email=v?getPerson(v.clientId)?.email:'';
 async function reverse(){
  if(!checked||!live||!v||!reason.trim())return;
  const item=await billAction({action:'credit',visitId:v.id,visitRev:v.rev,invoiceId:b.id,day,seq,reason,confirmed:true});
  if(item?.kind==='credit')show({type:'document',bill:item});
 }
 return <Sheet title={archive?'Copie d’archive':b.kind==='credit'?'Avoir':'Facture émise'} wide>
  <Paper bill={b}/><PDFButtons bill={b}/>
  {!archive&&<div className="not-paper">
  {live&&v&&(v.paid?<p className="info">Réglée le {pretty(v.paid)} · {v.method}</p>:
   <><button className="btn outline full" onClick={()=>show({type:'payment',row:v})}><CreditCard/>Enregistrer le règlement</button>
    <a className="btn outline full" href={'mailto:'+encodeURIComponent(email??'')+'?subject='+encodeURIComponent('Suivi de la facture '+b.number)+'&body='+encodeURIComponent(body)}><Mail/>Préparer une relance</a>
    <button className="btn outline full" onClick={async()=>{try{await navigator.clipboard.writeText(body);say({text:'Texte copié'})}catch{say({text:'Copie indisponible. Utilise le brouillon par e-mail.',error:true})}}}><Copy/>Copier la relance</button>
    <Notice message={feedback}/>
    <button className="link minor full" onClick={()=>toggle(!credit)}>Annuler par avoir intégral</button>
    {credit&&<div className="form"><label>Motif de l’avoir<textarea value={reason} maxLength={300} onChange={e=>explain(e.target.value)}/></label>
     <label className="check"><input type="checkbox" checked={checked} onChange={e=>confirm(e.target.checked)}/>Émettre l’avoir {reference(b.issuer,seq)} et rouvrir la facturation. Aucun remboursement automatique.</label>
     <button className="btn delete" disabled={!checked||!reason.trim()||busy} onClick={reverse}>Confirmer l’avoir</button></div>}</>)}
  {!live&&b.kind==='invoice'&&<p className="warning">Facture annulée par avoir.</p>}
  {v&&<button className="btn outline full" disabled={busy} onClick={()=>show({type:'detail',id:v.id})}>Voir {job.the}</button>}
  </div>}
 </Sheet>
}
export function BillLink({v}:{v:Visit}){
 const {book=emptyBook(),show}=useWork(),has=useModules();
 const b=active(book,v);
 // Une facture déjà émise reste accessible même si le module est désactivé.
 if(v.state!=='fini'||total(v)===0||!b&&!has('billing'))return null;
 return <button className="btn outline" onClick={()=>show(b?{type:'document',bill:b}:book.issuer?{type:'draft',id:v.id}:{type:'issuer',returnId:v.id})}><ReceiptText/>{b?'Facture '+b.number:'Préparer la facture'}</button>
}
