'use client';
import {useMemo,useState,type FormEvent} from 'react';

import {reducedRates} from './housing';import {worksite} from './trades';
import {FileCode2,Landmark,Building2,Check,ClipboardList,Copy,CreditCard,Download,FileText,Mail,ReceiptText} from 'lucide-react';
import {TongueTabs} from './TongueTabs';
import {FlowBox} from './OutsideView';
import {useIssuer,useJob,useLogo,useModules,useMoney,useRole,useWork,useWords,Sheet,Empty,Long,Notice,SearchBox,type Message,type Panel} from './ui';
import {useMessage,useReader} from './useMessage';
import {needsKm,objectOf} from './followed';
import {retoldLines} from './retell';
import {complete,readLine,typedLine,written} from './drafting';
import {nextField} from './forms';
import {EnclosedPDF} from './Enclosed';
import {FacturxButton} from './FacturxButton';
import type {Doc} from './papers';
import {LineEditor} from './paper';
import {BillSheet} from './sheets';
import {billFile,billTotal,bookCsv,currentBills,draftSchema,emptyBook,filterBills,headName,issueProblem,legalName,makeInvoice,newDraft,nextSeq,operations,prepaid,reference,reversedBills,sellerSchema,type Bill,type Book,type Draft} from './invoicing';
import {sums} from './lines';
import {euros,pretty,shortDate,total,type Visit} from './model';
import {MoneyState} from './PaymentsView';
import {held,kept,paymentsOf,quoteJournal} from './payments';
import {deducted} from './deposits';
import {lowered,rest} from './rebate';
import {download} from './activity';
import {extrasOf} from './quotes';

const active=(book:Book,v:Visit)=>currentBills(book).get(v.id);
// « left » : ce que le client doit encore sur cette facture. « given » : l'argent reçu et non rendu.
function status(b:Bill,left:number,given:number,cancelled:boolean,day:string){
 if(b.kind==='credit')return 'Avoir';
 if(cancelled)return 'Annulée';
 if(b.deposit)return 'Réglée';
 if(!left)return given?'Réglée':'Remboursée';
 return b.draft.due<day?'En retard':'À encaisser';
}
// Une facture ou un avoir, sur une ligne. « state » : où en est son règlement, quand l'écran le sait.
export function BillLine({b,state}:{b:Bill;state?:string}){
 const {show}=useWork();
 return <button className="bill-row" data-help="bill.line" onClick={()=>show({type:'document',bill:b})}>
  <span className="grow"><b>{b.number} · {b.draft.buyer}</b><small>{shortDate(b.day)+' · '+(b.kind==='credit'?b.original:b.deposit?'Acompte':'Éch. '+shortDate(b.draft.due))}</small></span>
  <span><b>{euros((b.kind==='credit'?-1:1)*billTotal(b)||0)}</b>{state&&<small className={state==='En retard'?'alert-text':''}>{state}</small>}</span>
 </button>
}
export function Billing(){
 const {book=emptyBook(),rows,day,show,getPerson,company}=useWork(),{may}=useRole(),job=useJob(),money=useMoney();
 const [query,search]=useState(''),[filter,select]=useState('Toutes');
 const [period,choose]=useState('');
 const current=useMemo(()=>currentBills(book),[book]);
 const visits=new Map(rows.visits.map(v=>[v.id,v]));
 const open=rows.visits.filter(v=>v.state==='fini'&&total(v)>0&&!current.has(v.id)).reverse();
 const left=(b:Bill)=>{const v=visits.get(b.draft.visitId);return v?money(v).owed:billTotal(b)},given=(b:Bill)=>{const v=visits.get(b.draft.visitId);return v?money(v).paid:0};
 const unpaid=[...current.values()].filter(left);
 const due=unpaid.filter(b=>b.draft.due<day);
 const sum=(docs:Bill[])=>docs.reduce((n,b)=>n+left(b),0);
 const selected=book.docs.filter(b=>!period||b.day.startsWith(period));
 const reversed=reversedBills(book.docs),label=(b:Bill)=>status(b,left(b),given(b),reversed.has(b.number),day);
 const found=filterBills(selected,query).filter(b=>filter==='Toutes'||filter==='Impayées'&&['En retard','À encaisser'].includes(label(b))||label(b)===filter);
 const cleared=new Set(book.docs.filter(b=>b.kind==='invoice').map(b=>b.draft.visitId+':'+b.draft.rev));
 return <div className="billing-board">
  <section className="card bill-stats">
    <button data-help="bill.waiting" onClick={()=>document.getElementById('waiting-bills')?.scrollIntoView({block:'start'})}><span>À facturer</span><strong>{open.length}</strong><small>{open.length>1?job.many+' terminé'+job.e+'s':job.name+' terminé'+job.e}</small></button>
    <button data-help="bill.unpaid" onClick={()=>{choose('');search('');select('Impayées');document.getElementById('ledger')?.scrollIntoView({block:'start'})}}><span>À encaisser</span><strong>{euros(sum(unpaid))}</strong><small>{unpaid.length} {unpaid.length>1?'factures':'facture'}</small></button>
    <button data-help="bill.late" onClick={()=>{choose('');search('');select('En retard');document.getElementById('ledger')?.scrollIntoView({block:'start'})}}><span>En retard</span><strong className={due.length?'alert-text':''}>{euros(sum(due))}</strong><small>{due.length} à relancer</small></button>
  </section>
  <div className="board">
   <div className="bill-stack">
   <section className="card pad">
    <div className="section-title"><h2>Mes informations légales</h2>{may('money')&&<button className="link" data-help="issuer.open" onClick={()=>show({type:'issuer'})}><Building2/>{book.issuer?'Modifier':'Configurer'}</button>}</div>
    {book.issuer?<><p>{legalName(book.issuer)}<small>SIREN {book.issuer.siren}</small></p><div className="info"><ReceiptText/>Prochain numéro · {reference(book.issuer,nextSeq(book))}</div></>:<p className="hint">Configure ton identité, ta TVA et ta numérotation avant de préparer une facture.</p>}
    <p className="hint">{'Vérifie la numérotation avant d’émettre.'+(company.einvoice.platform?'':' Il te manque une plateforme agréée\u00a0: depuis septembre 2026, elle est obligatoire pour recevoir les factures de tes fournisseurs.')}</p>
    {may('money')&&<button type="button" className="btn outline full" data-help="einvoice.open" onClick={()=>show({type:'einvoice'})}><FileCode2/>Facture électronique</button>}
   </section>
   <section id="waiting-bills" className="card pad">
    <div className="section-title"><h2>À facturer</h2><span className="count">{open.length}</span></div>
    {!open.length&&<Empty title={job.none+' à facturer'}>Les {job.many} terminé{job.e}s avec un montant positif apparaissent ici.</Empty>}
    {open.map(v=>{
     const draft=book.drafts.find(d=>d.visitId===v.id);
     return <button className="bill-row" data-help={may('money')?'bill.prepare':'job.line'} key={v.id} onClick={()=>show(!may('money')?{type:'detail',id:v.id}:book.issuer?{type:'draft',id:v.id}:{type:'issuer',next:{type:'draft',id:v.id}})}>
      <span className="tile"><ClipboardList/></span><span className="grow"><b>{getPerson(v.clientId)?.name}</b>
      <small>{shortDate(v.date)} · {v.label}</small></span><span><b>{euros(total(v))}</b>
      <small>{draft&&!cleared.has(v.id+':'+draft.rev)?'Brouillon':money(v).settled?'Déjà réglé'+job.e:may('money')?'Préparer':'À facturer'}</small></span></button>
    })}
   </section></div>
   <section id="ledger" className="card pad" data-help="billing.ledger">
    <div className="section-title"><h2>Registre</h2><button className="link" data-help="bill.csv" disabled={!found.length} onClick={()=>download('Arwetowa-registre-'+(period||day)+'.csv',bookCsv(found,id=>{const v=visits.get(id);return v?money(v).settled?.day??'':''}),'text/csv;charset=utf-8')}><Download/>CSV</button></div>
    <SearchBox placeholder="Numéro, client, bon de commande…" value={query} set={search}/>
    <div className="bill-filters"><select data-help="bill.filter" aria-label="État" value={filter} onChange={e=>select(e.target.value)}>{['Toutes','Impayées','À encaisser','En retard','Réglée','Remboursée','Annulée','Avoir'].map(f=><option key={f}>{f}</option>)}</select>
    <select data-help="bill.period" aria-label="Période d’émission" value={period} onChange={e=>choose(e.target.value)}><option value="">Tous les mois</option>{[...new Set(book.docs.map(b=>b.day.slice(0,7)))].map(m=><option key={m} value={m}>{pretty(m+'-01',{month:'long',year:'numeric'})}</option>)}</select></div>
    {!found.length&&<Empty title="Aucun document" icon={ReceiptText}>Seules les factures émises et les avoirs apparaissent ici.</Empty>}
    <Long items={found}>{b=><BillLine key={b.id} b={b} state={label(b)}/>}</Long>
   </section>
  </div>
 </div>
}

const take=(f:FormData,k:string)=>String(f.get(k)??'').trim();
const compact=(s:string)=>s.toUpperCase().replace(/\s/g,'');
export function IssuerForm({next}:{next?:Panel}){
 const {book,billAction,busy,show,company}=useWork(),has=useModules(),s=book.issuer,locked=book.docs.length>0;
 const [form,setForm]=useState<string>(s?.form??''),[tax,setTax]=useState<string>(s?.tax??'');
 const [error,warn]=useState('');
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();warn('');
  const f=new FormData(e.currentTarget),get=(k:string)=>take(f,k);
  const data=sellerSchema.safeParse({kind:'issuer',rev:s?.rev??0,legal:get('legal'),form,companyType:get('companyType'),capital:get('capital'),address:get('address'),phone:get('phone'),insurance:get('insurance'),mediator:get('mediator'),
   email:get('email'),siren:compact(get('siren')),...(get('siret')&&{siret:compact(get('siret'))}),tax,vatId:compact(get('vatId')),debits:f.has('debits'),instructions:get('instructions'),mentions:get('mentions'),
   prefix:compact(get('prefix')),initial:Number(get('initial')),delay:Number(get('delay'))});
  if(!data.success){const i=data.error.issues[0];warn(i.path[0]==='siren'?'SIREN incorrect. Vérifie les neuf chiffres.':i.path[0]==='siret'?'SIRET incorrect. Vérifie les quatorze chiffres, ou laisse vide.':!i.path.length?i.message:'Vérifie les champs et la numérotation.');return}
  if(await billAction({action:'seller',value:data.data}))show(next??null);
 }
 return <Sheet title="Tes informations légales"><form className="form" onSubmit={submit}>
  <p className="hint">Elles sont obligatoires sur un devis et sur une facture. Tu les remplis une seule fois. Vérifie ton statut et ton régime de TVA avant d’envoyer un document.</p>
  <label data-help="issuer.form">Statut<select value={form} onChange={e=>setForm(e.target.value)} required><option value="">Choisir</option><option value="EI">Entreprise individuelle, micro incluse</option><option>Société</option></select></label>
  <label data-help="issuer.legal">{form==='EI'?'Prénom et nom, sans la mention EI':'Dénomination sociale'}<input name="legal" required maxLength={130} defaultValue={s?.legal}/></label>
  {form==='Société'&&<div className="bill-filters" data-help="issuer.company"><label>Forme juridique<input required name="companyType" maxLength={40} defaultValue={s?.companyType}/></label><label>Capital avec devise<input required name="capital" maxLength={40} defaultValue={s?.capital}/></label></div>}
  <label data-help="issuer.siren">SIREN<input name="siren" required inputMode="numeric" readOnly={locked} maxLength={11} defaultValue={s?.siren}/></label>
  <label data-help="issuer.siret">SIRET, pour les factures électroniques<input name="siret" inputMode="numeric" maxLength={18} defaultValue={s?.siret} placeholder="14 chiffres, facultatif"/></label>
  <label data-help="issuer.address">Adresse complète du siège<textarea name="address" rows={2} maxLength={320} required defaultValue={s?.address??company.address}/></label>
  <div className="pair contactfields" data-help="issuer.contact"><label>Téléphone<input name="phone" type="tel" maxLength={35} pattern="[0-9+ .\(\)\-]*" defaultValue={s?.phone??company.phone}/></label><label>E-mail de contact<input name="email" type="email" maxLength={254} defaultValue={s?.email??company.email}/></label></div>
  <small>Un client particulier doit pouvoir te joindre&nbsp;: ils sont écrits sur tes devis.</small>
  <label data-help="issuer.tax">Régime de TVA<select value={tax} required onChange={e=>setTax(e.target.value)}><option value="">À vérifier</option><option value="franchise">Franchise en base</option><option value="tva">TVA facturée</option></select></label>
  {tax==='tva'&&<><label data-help="issuer.vat">Numéro de TVA français<input name="vatId" maxLength={18} required defaultValue={s?.vatId}/></label>
  <label className="check" data-help="issuer.debits"><input type="checkbox" name="debits" defaultChecked={s?.debits}/>Option pour les débits</label></>}
  <label data-help="issuer.insurance">Assurance professionnelle<textarea name="insurance" rows={2} maxLength={400} defaultValue={s?.insurance} placeholder="Assureur, adresse, zone couverte"/><small>À écrire sur chaque devis et facture si ton métier doit être assuré, avec la décennale par exemple. Joins aussi ton attestation.</small></label>
  <label data-help="issuer.mediator">Médiateur de la consommation<textarea name="mediator" rows={2} maxLength={300} defaultValue={s?.mediator} placeholder="Nom, adresse, site internet"/><small>Obligatoire dès que tu travailles pour des particuliers.</small></label>
  <h3>Numéros de tes factures et avoirs</h3>
  {!locked&&<p className="hint">{has('billing')?'Mets 1 si tu n’as jamais fait de facture. Sinon, continue la suite de tes anciens numéros.':'Ils serviront si tu fais tes factures ici. Mets 1 si tu n’en as jamais fait.'}</p>}
  <div className="bill-filters"><label data-help="issuer.prefix">Préfixe<input name="prefix" required readOnly={locked} maxLength={16} defaultValue={s?.prefix??'F-'}/></label>
  <label data-help="issuer.initial">Premier numéro<input type="number" inputMode="numeric" required min={1} max={999999999} readOnly={locked} name="initial" defaultValue={s?.initial}/></label></div>
  <small>Exemple avec F- et 1, le premier document porte le numéro F-000001. Le SIREN et la série sont verrouillés dès la première émission.</small>
  <label data-help="issuer.delay">Délai de paiement par défaut, en jours<input name="delay" type="number" min={0} max={60} required defaultValue={s?.delay??0}/></label>
  <label data-help="issuer.instructions">Instructions de règlement<textarea name="instructions" required maxLength={350} defaultValue={s?.instructions} placeholder="Modes acceptés, coordonnées de règlement…"/></label>
  <label data-help="issuer.mentions">Mentions complémentaires<textarea name="mentions" rows={3} maxLength={600} defaultValue={s?.mentions} placeholder="Immatriculation, adresse de facturation distincte…"/></label>
  {error&&<div className="errorblock" role="alert">{error}</div>}
  <button disabled={busy} className="btn primary" data-help="issuer.save"><Check/>Enregistrer</button>
 </form></Sheet>
}

// Le client à facturer : les mêmes champs pour une facture et pour un acompte. « strict » : sans brouillon, tout est à remplir tout de suite.
type Buyer=Pick<Draft,'buyer'|'address'|'business'|'buyerSiren'|'buyerVat'|'buyerSiret'|'desk'|'ordered'|'purchase'|'operation'>;
export function BuyerFields({d,strict=false}:{d:Buyer;strict?:boolean}){
 const [business,setBusiness]=useState(d.business);
 return <>
  <label data-help="buyer.name">Client à facturer<input name="buyer" required maxLength={150} defaultValue={d.buyer}/></label>
  <label data-help="buyer.address">Adresse de facturation<textarea name="address" rows={2} required={strict} maxLength={320} defaultValue={d.address}/></label>
  <label className="check" data-help="buyer.pro"><input type="checkbox" name="business" checked={business} onChange={e=>setBusiness(e.target.checked)}/>Client professionnel</label>
  {business&&<div className="bill-filters"><label data-help="buyer.siren">SIREN ou SIRET du client<input name="buyerSiren" inputMode="numeric" maxLength={20} required={strict} defaultValue={d.buyerSiret||d.buyerSiren}/></label><label data-help="buyer.vat">TVA du client<input name="buyerVat" defaultValue={d.buyerVat}/></label></div>}
  {business&&d.desk!==undefined&&<label data-help="buyer.desk">Code du service<input name="desk" maxLength={100} defaultValue={d.desk}/></label>}
  {strict&&business&&<label data-help="buyer.order">Bon de commande<input name="purchase" maxLength={100} required={d.ordered} defaultValue={d.purchase}/></label>}
  <label data-help="buyer.kind">Nature de l’opération<select name="operation" required defaultValue={d.operation}>{operations.map(o=><option key={o}>{o}</option>)}</select></label></>
}
// Quatorze chiffres : un SIRET, qui commence par le SIREN. L'artisan recopie celui qu'il a.
export function readBuyer(f:FormData){
 const number=compact(take(f,'buyerSiren')),whole=number.length===14;
 return {buyer:take(f,'buyer'),address:take(f,'address'),business:f.has('business'),buyerSiren:whole?number.slice(0,9):number,buyerSiret:whole?number:undefined,desk:take(f,'desk')||undefined,buyerVat:compact(take(f,'buyerVat')),purchase:take(f,'purchase'),operation:take(f,'operation')};
}
export function DraftForm({id}:{id:string}){
 const {book,rows,day,getPerson,show,busy,billAction,company}=useWork(),job=useJob(),money=useMoney(),reads=useReader(),words=useWords();
 const s=book.issuer!,v=rows.visits.find(x=>x.id===id)!,p=getPerson(v.clientId)!;
 const prev=book.drafts.find(d=>d.visitId===id);
 // Le client de la dernière facture d'acompte n'est pas à retaper.
 const deposit=book.docs.find(b=>b.deposit&&b.draft.visitId===v.quote),paid=prepaid({deposits:deducted(quoteJournal(rows,v))}).gross;
 const said=rows.quotes.find(q=>q.id===v.quote),d=prev&&prev.clientId===v.clientId?prev:newDraft(v,p,s,day,said,deposit,extrasOf(rows,v.id),objectOf(rows,v,words,said));
 const [object,name]=useState(d.object??''),strict=needsKm(company.trade);
 const [error,warn]=useState('');
 // Une sous-traitance du bâtiment : le devis ou l'acompte l'ont déjà dit. Sans eux, l'artisan le choisit ici, et le prix de la fiche est alors hors taxes.
 const taxed=s.tax==='tva',[net,turn]=useState(!!d.reverse),settled=!!(said||deposit),offered=net||taxed&&worksite(company.trade)&&p.plan==='Professionnel';
 const [lines,edit]=useState(()=>d.lines.map(l=>typedLine(l,taxed&&!net)));
 const t=sums(lines.filter(complete).map(readLine));
 // Un taux réduit demande que le client certifie l'âge de son logement : sur son devis, ou sinon sur la facture, qu'il signe.
 const [lodging,setLodging]=useState(!!d.housing),eased=taxed&&!net&&worksite(company.trade)&&reducedRates(lines).length>0,asked=eased&&!said?.housing;
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();warn('');
  const f=new FormData(e.currentTarget),get=(k:string)=>take(f,k);
  // La facture suit la langue du devis, ou celle de la fiche du client.
  const tongue=d.tongue??(prev?'':reads(p.lang)),kept=written(lines).map(readLine);
  const value=draftSchema.safeParse({...d,rev:prev?.rev??0,...readBuyer(f),delivery:get('delivery'),due:get('due'),note:get('note'),object:object.trim()||undefined,reverse:net||undefined,housing:asked&&lodging||undefined,lines:tongue?await retoldLines(kept,tongue,d.lines):kept,...(tongue&&{tongue})});
  if(!value.success){warn('Vérifie les lignes, les identifiants et les montants. Saisis les prix positifs avec deux décimales au maximum.');return}
  const out=await billAction({action:'draft',value:value.data,visitRev:v.rev,issuerRev:s.rev});
  if(out)show({type:'issue',id});
 }
 return <Sheet title="Brouillon de facture" wide><form className="form" onSubmit={submit} onKeyDown={nextField}>
  <div className="info"><FileText/><span>{v.label} · {pretty(v.date)}<br/>Montant {job.of} · {euros(total(v))}{money(v).settled?' · Déjà réglé'+job.e:''}{paid>0&&<><br/>{'Acomptes déduits\u00a0: '+euros(paid)}</>}</span></div>
  <BuyerFields d={d}/>
  <div className="bill-filters"><label data-help="draft.due">Échéance<input name="due" type="date" required defaultValue={d.due}/></label><label data-help="buyer.order">Bon de commande<input name="purchase" maxLength={100} required={d.ordered} defaultValue={d.purchase}/></label></div>
  <label data-help="draft.delivery">Adresse des travaux, si elle est différente<textarea name="delivery" rows={d.delivery.includes('\n')?4:2} maxLength={320} defaultValue={d.delivery}/></label>
  {(object||d.object!==undefined||strict)&&<label data-help="draft.object">{strict?'Véhicule, plaque et kilométrage':words.name+' dont parle la facture'}<input maxLength={200} value={object} onChange={e=>name(e.target.value)}/>{strict&&!/\d\s*km\b/i.test(object)&&<small>{'Écris aussi le kilométrage au compteur\u00a0: la loi le demande sur la facture d’une réparation. Ex.\u00a0: Véhicule\u00a0: Renault Clio, AB-123-CD, 84\u00a0000\u00a0km au compteur'}</small>}</label>}
  <h3>Prestations et matériel</h3>
  {offered&&<label className="check" data-help="draft.reverse"><input type="checkbox" checked={net} disabled={settled} onChange={e=>{const on=e.target.checked;turn(on);edit(lines.map(l=>({...l,rate:on?0:2000})))}}/>Sous-traitance du bâtiment&nbsp;: facture hors taxes, et c’est mon client qui déclare la TVA</label>}
  {net&&!settled&&<small>{'Le prix '+job.of+', '+euros(total(v))+', devient un prix hors taxes. S’il comprenait la TVA, corrige-le d’abord sur sa fiche.'}</small>}
  <LineEditor key={net?'net':'ttc'} lines={lines} edit={edit} taxed={taxed&&!net} net={net}/>
  {asked&&<label className="check" data-help="draft.housing"><input type="checkbox" checked={lodging} onChange={e=>setLodging(e.target.checked)}/>Logement achevé depuis plus de deux ans. La facture porte alors l’attestation que ton client signe pour la TVA réduite.</label>}
  {t.gross!==total(v)&&<small>Le total devra correspondre au montant {job.of} avant émission.</small>}
  <label data-help="draft.note">Note visible sur la facture<textarea name="note" maxLength={600} defaultValue={d.note}/></label>
  {error&&<p role="alert" className="errorblock">{error}</p>}
  <button disabled={busy} className="btn primary" data-help="draft.save">Enregistrer et vérifier</button>
 </form></Sheet>
}

// « logo » : l'image d'une copie d'archive, lue dans la sauvegarde.
function Paper({bill,draft=false,logo}:{bill:Bill;draft?:boolean;logo?:string}){
 const known=useLogo(bill.issuer.logo);
 return <BillSheet bill={bill} draft={draft} image={logo??known}/>
}
export function Issue({id}:{id:string}){
 const {book,rows,show,busy,day,billAction}=useWork();
 const [checked,confirm]=useState(false);
 const d=book.drafts.find(x=>x.visitId===id)!,s=useIssuer()!,v=rows.visits.find(x=>x.id===id)!;
 const deposits=deducted(quoteJournal(rows,v)),seq=nextSeq(book),b=makeInvoice(s,d,v.date,day,seq,deposits);
 const error=issueProblem(s,d,v,day,deposits);
 async function send(){
  if(!checked||error)return;
  const item=await billAction({action:'issue',visitId:id,visitRev:v.rev,issuerRev:s.rev,draftRev:d.rev,seq,day,confirmed:true,prepaid:prepaid(b).gross});
  if(item?.kind==='invoice')show({type:'document',bill:item});
 }
 return <Sheet title="Vérifier le brouillon" wide back={()=>show({type:'draft',id})}>
  <Paper bill={b} draft/>
  <div className="not-paper form">
   {error?<div className="warning" role="alert">{error}</div>:<>
   <label className="check" data-help="issue.check"><input type="checkbox" checked={checked} onChange={e=>confirm(e.target.checked)}/>J’ai vérifié la série, les mentions et l’absence de double facturation. L’émission de {b.number} fige le document.</label>
   <button className="btn primary" data-help="issue.send" disabled={!checked||busy} onClick={send}>Émettre {b.number}</button></>}
   <button className="btn outline" data-help="issue.edit" disabled={busy} onClick={()=>show({type:'draft',id})}>Modifier</button>
   <button className="link" data-help="issue.keep" disabled={busy} onClick={()=>show(null)}>Conserver le brouillon</button>
  </div>
 </Sheet>
}
const drawBill=async(content:string)=>{const [bill,image]=JSON.parse(content);return (await import('./billPdf')).makePDF(bill,image)};
// L'attestation décennale se joint aussi aux factures (code des assurances, L243-2). Un avoir n'en a pas besoin, ni la copie d'une archive.
const insured=(d:Doc)=>d.cat==='decennale',none=()=>false;
export function BillPDF({bill,logo,archive=false}:{bill:Bill;logo?:string;archive?:boolean}){
 const known=useLogo(bill.issuer.logo),image=logo??known;
 return <EnclosedPDF name={billFile(bill)} title={bill.number} content={JSON.stringify([bill,image])} draw={drawBill} only={bill.kind==='invoice'&&!archive?insured:none}/>
}
export function BillDocument({bill:b,archive=false,logo}:{bill:Bill;archive?:boolean;logo?:string}){
 const {book,rows,show,busy,day,billAction,getPerson,company}=useWork(),{may}=useRole(),has=useModules(),job=useJob(),money=useMoney();
 const [reason,explain]=useState(''),[credit,toggle]=useState(false),[checked,confirm]=useState(false);
 const [feedback,say]=useState<Message|null>(null),known=useLogo(b.issuer.logo),image=logo??known;
 const v=rows.visits.find(x=>x.id===b.draft.visitId),cancelled=reversedBills(book.docs).has(b.number);
 const current=!archive&&v?active(book,v):undefined,live=current?.id===b.id;
 // Une facture et ses avoirs mènent les uns aux autres.
 const linked=book.docs.filter(x=>b.kind==='credit'?x.number===b.original:x.original===b.number).reverse();
 // Une facture d'acompte mène à son devis et à sa ligne du journal, tant qu'elle se corrige.
 const quote=b.deposit&&rows.quotes.find(q=>q.id===b.draft.visitId),entry=quote&&held(paymentsOf(rows,quote.id)).find(p=>p.seq===b.deposit?.entry);
 // L'argent reçu sur la fiche bloque l'avoir. L'acompte a sa propre facture.
 const gross=billTotal(b),asked=billTotal(lowered(b,book.docs)),left=v?money(v).owed:asked,given=v?kept(rows,v.id):0;
 const seq=nextSeq(book);
 const body='Bonjour,\n\nJe me permets de vous contacter au sujet de la facture '+b.number+' de '+euros(gross)+(asked<gross?', ramenée à '+euros(asked)+' par avoir':'')+(left<asked?', dont '+euros(left)+' restent à régler':'')+', à échéance du '+pretty(b.draft.due)+'. Si le règlement a déjà été effectué, merci de ne pas tenir compte de ce message.\n\nCordialement,\n'+headName(b.issuer);
 const email=v?getPerson(v.clientId)?.email:'',chase=useMessage({subject:'Suivi de la facture '+b.number,body},getPerson(b.draft.clientId)?.lang,(letters,t)=>letters.billLetter(t,{number:b.number,gross,asked,left,due:b.draft.due},company));
 async function reverse(){
  if(!checked||!live||!v||given||!reason.trim())return;
  const item=await billAction({action:'credit',visitId:v.id,visitRev:v.rev,invoiceId:b.id,day,seq,reason,confirmed:true});
  if(item?.kind==='credit')show({type:'document',bill:item});
 }
 return <Sheet title={archive?'Copie d’archive':b.kind==='credit'?'Avoir':'Facture émise'} wide>
  <Paper bill={b} logo={logo}/><BillPDF bill={b} logo={logo} archive={archive}/>
  {!archive&&<div className="not-paper">
  {b.draft.business&&<><FacturxButton bill={b} image={image}/><p className="hint">Factur-X&nbsp;: le même PDF, avec ses données dedans. La plateforme ou le comptable de ton client le lit sans rien retaper.</p></>}
  {may('money')&&<FlowBox b={b}/>}
  {v&&(live||b.left&&current?.number===b.original)&&<MoneyState v={v} e="e"/>}
  {b.draft.business&&has('estates')&&may('money')&&getPerson(b.draft.clientId)?.sector==='public'&&<button className="btn outline full" data-help="chorus.bill" onClick={()=>show({type:'chorus',id:b.number})}><Landmark/>Déposer sur Chorus Pro</button>}
  {live&&v&&may('money')&&<>{left>0&&<>
    <button className="btn outline full" data-help="pay.new" onClick={()=>show({type:'payment',row:v})}><CreditCard/>Enregistrer le règlement</button>
    <TongueTabs tongue={chase.tongue} choices={chase.choices} speak={chase.speak} lost={chase.lost}/>
    <a className="btn outline full" data-help="bill.chase" href={'mailto:'+encodeURIComponent(email??'')+'?subject='+encodeURIComponent(chase.subject)+'&body='+encodeURIComponent(chase.body)}><Mail/>Préparer une relance</a>
    <button className="btn outline full" data-help="bill.copy" onClick={async()=>{try{await navigator.clipboard.writeText(chase.body);say({text:'Texte copié'})}catch{say({text:'Copie indisponible. Utilise le brouillon par e-mail.',error:true})}}}><Copy/>Copier la relance</button>
    <Notice message={feedback}/></>}
    {rest(b,book.docs).length>0&&<button className="link minor full" data-help="bill.rebate" onClick={()=>show({type:'rebate',id:v.id})}>Baisser le montant par un avoir</button>}
    <button className="link minor full" data-help="bill.credit" onClick={()=>toggle(!credit)}>Annuler par avoir intégral</button>
    {credit&&(given?<p className="warning">Un règlement est enregistré pour cette facture. Ouvre {job.the}, puis annule sa saisie ou note l’argent rendu. L’avoir sera ensuite possible. Tu gardes l’argent&nbsp;? Note-le de nouveau après.</p>:<div className="form"><label data-help="bill.reason">Motif de l’avoir<textarea value={reason} maxLength={300} onChange={e=>explain(e.target.value)}/></label>
     <label className="check" data-help="bill.check"><input type="checkbox" checked={checked} onChange={e=>confirm(e.target.checked)}/>Émettre l’avoir {reference(b.issuer,seq)} et rouvrir la facturation. Aucun remboursement automatique.</label>
     <button className="btn delete" data-help="bill.reverse" disabled={!checked||!reason.trim()||busy} onClick={reverse}>Confirmer l’avoir</button></div>)}</>}
  {cancelled&&<p className="warning">Facture annulée par avoir.</p>}
  {linked.map(x=><button className="btn outline full" data-help="bill.linked" key={x.id} onClick={()=>show({type:'document',bill:x})}><FileText/>{(x.kind==='credit'?'Voir l’avoir ':'Voir la facture ')+x.number}</button>)}
  {quote&&<button className="btn outline full" data-help="job.quote" onClick={()=>show({type:'quote',id:quote.id})}><FileText/>Voir le devis</button>}
  {entry&&!cancelled&&may('money')&&<button className="link minor full" data-help="deposit.correct" onClick={()=>show({type:'undo',seq:entry.seq})}>Corriger l’acompte</button>}
  {v&&<button className="btn outline full" data-help="job.line" disabled={busy} onClick={()=>show({type:'detail',id:v.id})}>Voir {job.the}</button>}
  </div>}
 </Sheet>
}
export function BillLink({v}:{v:Visit}){
 const {book=emptyBook(),show}=useWork(),has=useModules(),{may}=useRole();
 const b=active(book,v);
 // Une facture déjà émise reste accessible même si le module est désactivé.
 if(v.state!=='fini'||total(v)===0||!b&&!(has('billing')&&may('money')))return null;
 return <button className="btn outline" data-help={b?'bill.line':'bill.prepare'} onClick={()=>show(b?{type:'document',bill:b}:book.issuer?{type:'draft',id:v.id}:{type:'issuer',next:{type:'draft',id:v.id}})}><ReceiptText/>{b?'Facture '+b.number:'Préparer la facture'}</button>
}
