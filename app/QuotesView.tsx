'use client';
import {useCallback,useState,type FormEvent} from 'react';
import {Ban,Building2,CalendarPlus,CalendarX2,Check,ChevronDown,ChevronRight,Copy,CreditCard,FileText,Info,Mail,PenLine,RotateCcw,SquarePen,Trash2} from 'lucide-react';
import {Avatar,PlaceOptions,Sheet,useIssuer,useJob,useLogo,useModules,useRole,useWork,type Panel} from './ui';
import {ClientField,useClient} from './ClientField';
import {complete,firstLabel,readLine,sharedRate,typedLine,written,type EditLine} from './drafting';
import {Submit,SignaturePad,centsText,inkProblem,nextField} from './forms';
import {LineEditor,PDFButtons,PaperHead} from './paper';
import {accept,agreementText,chaseReason,chasing,depositOf,earlyRequest,jobFrom,jobOf,lastChase,newQuote,parties,placeText,quoteState,quoteStates,quoteTerms,quoteTotal,reducedRates,repeatQuote,trip,tripLabel,usualRate,usualWithdrawal,withdrawalAdvice,type QuoteState} from './quotes';
import {amounts,quantity,rateText,sums,unitPrice} from './lines';
import {emptyBook,legalName} from './invoicing';
import {DepositState,depositPanel} from './DepositsView';
import {depositDue,depositNow,depositOpen} from './deposits';
import {kept} from './payments';
import {withdrawalForm,withdrawalNotice} from './withdrawal';
import {worksite} from './trades';
import {placeName,stateNames} from './words';
import {euros,parseMoney,pretty,quoteNumber,shift,shortDate,type Place,type Quote} from './model';
import {daysApart} from './activity';
import type {Service} from './company';
import {What,useNote} from './assist';

// Un devis porte l'identité légale de l'entreprise : elle est demandée avant le premier, une seule fois.
export function useNewQuote(){
 const {company,day,rows,book=emptyBook(),show}=useWork();
 return (clientId='',service?:Service)=>{
  const next:Panel={type:'estimate',row:newQuote(company,day,clientId,book.issuer,service,rows.quotes)};
  show(book.issuer?next:{type:'issuer',next});
 }
}
// Un devis d'entraînement n'a pas de numéro : il est marqué « EXEMPLE » partout.
const useName=(q?:Quote)=>'Devis '+(useWork().training?'EXEMPLE':q?quoteNumber(q)||'sans numéro':'');
const looks:Record<QuoteState,{name:string;icon:typeof Check}>={
 waiting:{name:'devis',icon:FileText},expired:{name:'actif',icon:CalendarX2},agreed:{name:'fini',icon:Check},refused:{name:'annule',icon:Ban},dropped:{name:'annule',icon:Ban}
};
function QuoteBadge({state}:{state:QuoteState}){
 const {name,icon:Icon}=looks[state];
 return <span className={'badge '+name}><Icon size={13} strokeWidth={2.2}/>{quoteStates[state]}</span>
}
export function QuoteLine({q}:{q:Quote}){
 const {rows,day,getPerson,show,company}=useWork(),state=quoteState(q,day),job=jobOf(rows,q);
 // Un devis dit ce qui reste à faire : la relance, puis, une fois accepté, l'acompte et le travail.
 const next=state==='waiting'&&chaseReason(q,day)?'À relancer':state!=='agreed'?quoteStates[state]:depositNow(rows,q,day)?'Acompte à encaisser':job?stateNames(company.trade)[job.state]:'À planifier';
 return <button className={'vline quote-line '+looks[state].name} data-help="quote.line" onClick={()=>show({type:'quote',id:q.id})}>
  <span className="timecell"><b>{shortDate(q.date)}</b><small>{quoteNumber(q)}</small></span><span className="stripe"/>
  <div className="grow"><b>{q.label}</b><small>{getPerson(q.clientId)?.name||'Client'}</small></div>
  <div className="moneyend"><b>{euros(quoteTotal(q))}</b><small>{next}</small></div>
 </button>
}
const typed=(cents:number)=>cents?centsText(cents):'';
export function QuoteForm({row,copy=false}:{row:Quote;copy?:boolean}){
 const {show,company,day,book=emptyBook()}=useWork(),has=useModules(),job=useJob();
 const taxed=book.issuer?.tax==='tva',usual=usualRate(book.issuer);
 const [q,setQ]=useState(row),[lines,setLines]=useState(()=>row.lines.map(l=>typedLine(l,taxed)));
 // « null » : l'artisan n'a rien choisi, le formulaire de rétractation suit le client et le lieu.
 const [chosen,setChosen]=useState<Quote['withdrawal']|null>(row.rev||copy?row.withdrawal:row.withdrawal||null);
 const [fee,setFee]=useState(typed(row.fee)),[err,setErr]=useState('');
 const update=(next:Partial<Quote>)=>{setQ(prev=>({...prev,...next}));setErr('')};
 const edit=(next:EditLine[])=>{setLines(next);setErr('')};
 const client=useClient(q.clientId,clientId=>{update({clientId});setChosen(old=>old||null)}),pro=client.who.plan==='Professionnel';
 const withdrawal=pro?'':chosen??usualWithdrawal(client.who,q.place);
 const ready=lines.filter(complete).map(readLine),site=worksite(company.trade),reduced=taxed&&reducedRates(ready).length>0,first=firstLabel(lines);
 // Le trajet ne compte que chez le client : sa ligne suit le lieu choisi. Un devis signé dans tes locaux n'a pas de formulaire de rétractation.
 function move(place:Place,from=lines){
  const others=from.filter(l=>l.label!==tripLabel);
  if(place!=='onsite'&&others.length&&others.length<from.length)edit(others);
  else if(place==='onsite'&&q.place!=='onsite'&&company.travel&&others.length===from.length&&from.length<30)edit([...from,typedLine(trip(company,sharedRate(from,usual)),taxed)]);
  else edit(from);
  if((place==='workshop')!==(q.place==='workshop'))setChosen(null);
  update({place,address:place==='onsite'?q.address:''});
 }
 // La première prestation du catalogue donne son lieu au devis, sauf si l'artisan l'a déjà changé.
 function pick(s:Service,next:EditLine[]){
  if((!first||first===tripLabel)&&q.place===row.place)move(s.place,next);else edit(next);
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  const kept=written(lines),wrong=kept.find(l=>!complete(l));
  if(wrong){setErr('Ligne '+(lines.indexOf(wrong)+1)+'\u00a0: indique une quantité et un prix positifs, avec au plus deux décimales.');return}
  const next={...q,withdrawal,label:q.label.trim()||firstLabel(kept),lines:kept.map(readLine),fee:fee.trim()?parseMoney(fee):0,housing:q.housing&&reduced};
  if(!Number.isFinite(next.fee)){setErr('Indique un prix de devis positif, ou laisse la case vide si le devis est gratuit.');return}
  if(await client.store(next))show({type:'quote',id:q.id});
 }
 // Où en est la saisie, pour l'aide. Aucun nom n'y passe.
 useNote({client:client.known?'known':client.creating?'new':'',reach:!!(client.who.phone||client.who.street||client.who.city),named:lines.some(l=>!!l.label.trim()&&l.label!==tripLabel),priced:written(lines).every(complete),
  qty:readLine(lines[0]).qty||0,unit:readLine(lines[0]).unit||0,timing:!!q.timing.trim(),waste:q.waste?q.waste===row.waste&&!row.rev?'old':'own':'',deposit:q.deposit});
 const facts=[placeName(q.place,company.trade),q.until&&'valable jusqu’au '+pretty(q.until),q.deposit>0&&'acompte '+q.deposit+'\u00a0%',q.address&&'autre adresse',fee.trim()&&'devis payant',q.note&&'note'].filter(Boolean).join(' · ');
 return <Sheet title={row.rev?'Modifier le devis':'Nouveau devis'} back={row.rev?()=>show({type:'quote',id:row.id}):undefined} wide>
 <form onSubmit={submit} onKeyDown={nextField} className="form">
  {copy&&<div className="info"><Info/><span>Nouveau devis aux mêmes prix. Vérifie les lignes et la date de validité. L’ancien devis ne change pas.</span></div>}
  <ClientField client={client}/>
  <LineEditor lines={lines} edit={edit} taxed={taxed} catalogue={{services:has('rates')?company.services:[],pick}} rated={rate=>{if(site)update({housing:reducedRates([{rate}]).length>0})}}/>
  {site&&reduced&&<label className="check" data-help="quote.housing"><input type="checkbox" checked={q.housing} onChange={e=>update({housing:e.target.checked})}/>Logement achevé depuis plus de deux ans. Le devis porte alors l’attestation que ton client signe pour la TVA réduite.</label>}
  <label data-help="quote.label">Objet du devis<input maxLength={120} enterKeyHint="next" value={q.label} placeholder={'Vide\u00a0: '+(first||'nom de la première ligne')} onChange={e=>update({label:e.target.value})}/></label>
  <label data-help="quote.timing">Délai ou date de réalisation<input maxLength={160} enterKeyHint="next" value={q.timing} placeholder="Ex. 3 jours, à partir du 12 janvier" onChange={e=>update({timing:e.target.value})}/></label>
  {site&&<label data-help="quote.waste">Déchets du chantier<textarea rows={2} maxLength={500} value={q.waste} onChange={e=>update({waste:e.target.value})} placeholder="Quantité estimée, qui les enlève, point de collecte et coût"/><small>{!row.rev&&!copy&&q.waste&&q.waste===row.waste?'Repris de ton dernier devis. Vérifie la quantité et le coût\u00a0: la loi les demande.':'À remplir pour des travaux du bâtiment ou de jardinage\u00a0: la loi le demande sur le devis.'}</small></label>}
  {!pro&&<div className="asked"><label data-help="quote.withdrawal">Droit de rétractation<select value={withdrawal} onChange={e=>{setChosen(e.target.value as Quote['withdrawal']);setErr('')}}>
   <option value="services">Formulaire joint, main-d’œuvre seule</option><option value="goods">Formulaire joint, avec du matériel fourni</option><option value="">Pas de formulaire</option></select>
   {withdrawal!=='services'&&<small>{withdrawal?'Ton client a 14 jours après la livraison pour changer d’avis. Tu reprends alors le matériel à tes frais.':'À choisir seulement s’il signe dans tes locaux, ou pour une réparation urgente qu’il t’a demandée.'}</small>}</label><What topic="quote.withdrawal">C’est quoi la rétractation&nbsp;?</What></div>}
  <details className="fold" open={!!(row.deposit||row.address||row.fee||row.note)} onInvalidCapture={e=>{e.currentTarget.open=true}}><summary data-help="quote.fold"><span className="grow">Lieu, dates, acompte, note<small>{facts}</small></span><ChevronDown size={18}/></summary><div className="form">
   <label data-help="quote.place">Lieu<select value={q.place} onChange={e=>move(e.target.value as Place)}><PlaceOptions/></select></label>
   {q.place==='onsite'&&<label data-help="quote.address">Adresse {job.of}, si elle est différente<textarea rows={2} maxLength={320} value={q.address} onChange={e=>update({address:e.target.value})}/></label>}
   <div className="pair dates"><label data-help="quote.date">Date du devis<input type="date" lang="fr" required min="2000-01-01" max={day} value={q.date} onChange={e=>{const date=e.target.value;update(date&&q.date&&q.until?{date,until:shift(date,daysApart(q.until,q.date))}:{date})}}/></label>
   <label data-help="quote.until">Valable jusqu’au<input type="date" lang="fr" required min={q.date||undefined} max="2099-12-31" value={q.until} onChange={e=>update({until:e.target.value})}/></label></div>
   <div className="asked"><label data-help="quote.deposit">Acompte demandé (%)<input type="number" inputMode="numeric" min={0} max={100} value={q.deposit||''} placeholder="0" onChange={e=>update({deposit:Math.trunc(Number(e.target.value))})}/>{q.deposit>0&&<small>Soit {euros(depositOf({lines:ready,deposit:q.deposit}))}</small>}</label><What topic="quote.deposit">C’est quoi un acompte&nbsp;?</What></div>
   <label data-help="quote.fee">Prix de ce devis (€)<input inputMode="decimal" maxLength={9} value={fee} placeholder="Vide&nbsp;: devis gratuit" onChange={e=>{setFee(e.target.value);setErr('')}}/></label>
   <label data-help="quote.note">Note pour ton client<textarea rows={3} maxLength={600} value={q.note} onChange={e=>update({note:e.target.value})}/></label>
  </div></details>
  {err&&<p className="errorblock" role="alert">{err}</p>}<Submit row={row} help="quote.save" label="Enregistrer le devis"/>
 </form></Sheet>
}

// Le devis tel que le client le reçoit. À l'écran, le texte de loi est replié. Imprimé, il a sa propre feuille, et le devis la place de signer.
function QuotePaper({q}:{q:Quote}){
 const {getPerson,company,training}=useWork(),name=useName(q);
 const {issuer:s,buyer,address}=parties(q,useIssuer(),getPerson(q.clientId)),image=useLogo(s?.logo);
 if(!s)return null;
 const taxed=s.tax==='tva',t=sums(q.lines),ttc=taxed?' TTC':'';
 const rights=q.withdrawal&&<>{withdrawalNotice(q,s).map((line,i)=><p key={i}>{line}</p>)}
  <div className="tear-off"><h3>Formulaire de rétractation</h3>{withdrawalForm(q,s).map((line,i)=><p key={i}>{line}</p>)}</div></>;
 return <article className="bill-paper paper" data-help="quote.paper">
  {training&&<p className="sample">EXEMPLE</p>}
  <PaperHead issuer={s} image={image} title={name}/>
  <div className="bill-parties">
   <div><small>Entreprise</small><b>{legalName(s)}</b><div>{s.address}</div>{'SIREN '+s.siren}{s.vatId&&<div>{'TVA '+s.vatId}</div>}<div>{s.phone}</div><div>{s.email}</div></div>
   <div><small>Client</small><b>{buyer}</b><div>{address}</div></div>
  </div>
  <p><b>{q.label}</b><br/>{'Devis du '+pretty(q.date)}<br/>{'Lieu\u00a0: '+placeText(q,company.trade)}</p>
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
export function QuotePDF({q,print}:{q:Quote;print?:boolean}){
 const {getPerson,company}=useWork(),name=quoteNumber(q),sides=parties(q,useIssuer(),getPerson(q.clientId)),logo=useLogo(sides.issuer?.logo);
 // Le PDF n'est refait que si son contenu change, pas à chaque actualisation des fiches.
 const content=JSON.stringify([q,{...sides,place:placeText(q,company.trade),logo}]);
 const build=useCallback(async()=>{const [quote,sides]=JSON.parse(content);return (await import('./quotePdf')).makeQuotePDF(quote,sides)},[content]);
 return <PDFButtons name={'Devis-'+name} title={'Devis '+name} build={build} print={print}/>
}
export function QuoteDetail({id}:{id:string}){
 const {rows,getPerson,show,save,busy,day,company,training,vault,book=emptyBook()}=useWork(),has=useModules(),{may,can}=useRole(),job=useJob();
 const q=rows.quotes.find(r=>r.id===id),p=getPerson(q?.clientId??''),name=useName(q);
 if(!q||!p)return <Sheet title="Devis indisponible">Actualise les données.</Sheet>;
 const state=quoteState(q,day),work=jobOf(rows,q),pending=state==='waiting'||state==='expired',{issuer}=parties(q,book.issuer,p);
 // Expiré, le devis a déjà son avertissement.
 const last=lastChase(q),past=pending?[state==='waiting'&&chaseReason(q,day),last&&'Relancé le '+pretty(last)].filter(Boolean).map(line=>line+'.').join(' '):'';
 // Module désactivé : le devis signé reste lisible depuis le travail qui en vient, sans autre action.
 // Écrit sans réseau : la base donne le numéro à l'arrivée. Sans lui, ni accord, ni envoi, ni PDF.
 // Qui lit les devis sans les écrire n'a aucun de ces boutons.
 const own=has('estimates')&&can('quote'),numbered=!!q.seq||!vault?.ops.some(o=>o.id===id),answer=(refused:string)=>save({...q,refused}),agree:Panel={type:'agreement',id},advice=withdrawalAdvice(q,day,work);
 // L'acompte passe devant le reste dès que la loi permet de l'encaisser. Sans acompte demandé, il se note en bas de la fiche.
 const due=own&&may('money')?depositDue(rows,q):0,first=due>0&&depositNow(rows,q,day)>0,got=kept(rows,id),more=own&&may('money')&&!due&&depositOpen(rows,q)&&got<quoteTotal(q);
 const deposit=()=>show(depositPanel(company,q,book)),main='btn '+(first?'outline':'primary');
 return <Sheet title={name} wide>
  <div className="not-paper">
   <div className="section-title" data-help="quote.state"><h2>{q.label}</h2><QuoteBadge state={state}/></div>
   <button className="customer clickable" data-help="quote.client" onClick={()=>show({type:'contact',id:p.id})}><Avatar name={p.name}/><div className="grow"><b>{p.name}</b><small>{euros(quoteTotal(q))}</small></div><ChevronRight size={17}/></button>
   {state==='expired'&&<p className="warning">{'Ce devis n’est plus valable depuis le '+pretty(q.until)+'. Tu peux encore le faire signer en tenant ces prix, ou le dupliquer avec tes prix du jour.'}</p>}
   {past&&<p className="hint">{past}</p>}
   {state==='refused'&&<p className="hint">{'Refusé par le client le '+pretty(q.refused)+'.'}</p>}
   {state==='dropped'&&<p className="hint">{'Accepté le '+pretty(q.accepted)+', puis abandonné le '+pretty(q.refused)+'.'}</p>}
   {advice&&<p className="warning">{advice}</p>}
   <DepositState q={q}/>
   <div className="stack">
    {due>0&&<button className={'btn '+(first?'primary':'outline')} data-help="quote.collect" onClick={deposit}><CreditCard/>Encaisser l’acompte</button>}
    {work?<button className={main} data-help="quote.job" onClick={()=>show({type:'detail',id:work.id})}><ChevronRight/>{'Voir '+job.the}</button>
     :own&&state==='agreed'&&<button className={main} data-help="quote.plan" onClick={()=>show({type:'visit',row:jobFrom(q,day)})}><CalendarPlus/>{'Planifier '+job.the}</button>}
    {own&&pending&&numbered&&<button className="btn primary" data-help="quote.agree" onClick={()=>show(issuer?agree:{type:'issuer',next:agree})}><PenLine/>Accord du client</button>}
    {own&&<div className="tools split">
     {numbered&&(pending||state==='agreed')&&<button className="btn outline" data-help="quote.send" onClick={()=>show({type:'message',id})}><Mail/>{chasing(q,day)?'Relancer':'Envoyer'}</button>}
     {pending&&<button className="btn outline" data-help="quote.edit" disabled={busy} onClick={()=>show({type:'estimate',row:q})}><SquarePen/>Modifier</button>}
     {(state==='refused'||state==='dropped')&&<button className="btn outline" data-help="quote.reopen" disabled={busy} onClick={()=>answer('')}><RotateCcw/>Rouvrir</button>}
     {!pending&&<button className="btn outline" data-help="quote.copy" onClick={()=>show({type:'estimate',row:repeatQuote(q,day),copy:true})}><Copy/>Dupliquer</button>}
    </div>}
   </div>
  </div>
  {!numbered?<p className="info" role="status">Ce devis attend le réseau. Il recevra son numéro en arrivant&nbsp;: tu pourras alors le montrer, l’envoyer et le faire signer.</p>:issuer?<><QuotePaper q={q}/>{training?<p className="hint">Sur un vrai devis, tu trouves ici les boutons pour télécharger, partager ou imprimer le PDF.</p>:<QuotePDF q={q}/>}</>:
   <div className="info"><Building2/><span>Tes informations légales manquent pour afficher et envoyer ce devis. {may('money')&&<button className="link" data-help="quote.issuer" onClick={()=>show({type:'issuer',next:{type:'quote',id}})}>Les remplir</button>}</span></div>}
  {own&&<div className="not-paper stack">
   {pending&&<><button className="link minor" data-help="quote.copy" onClick={()=>show({type:'estimate',row:repeatQuote(q,day),copy:true})}><Copy size={16}/>Dupliquer</button>
   <button className="link minor" data-help="quote.refused" disabled={busy} onClick={()=>answer(day)}><Ban size={16}/>Refusé par le client</button></>}
   {more&&<button className="link minor" data-help="quote.collect" onClick={deposit}><CreditCard size={16}/>{got?'Noter un autre acompte':'Noter un acompte'}</button>}
   {state==='agreed'&&!work&&<button className="link minor" data-help="quote.dropped" disabled={busy} onClick={()=>answer(day)}><Ban size={16}/>Le client renonce</button>}
   {(pending||state==='refused')&&<button className="link minor" data-help="quote.remove" disabled={busy} onClick={()=>show({type:'remove',row:q})}><Trash2 size={16}/>Supprimer</button>}
  </div>}
 </Sheet>
}
// L'artisan tend son appareil : cet écran parle au client. Les conseils pour l'artisan sont sur la fiche du devis.
export function Agreement({id}:{id:string}){
 const {rows,getPerson,show,save,day}=useWork();
 const q=rows.quotes.find(r=>r.id===id),p=getPerson(q?.clientId??''),issuer=useIssuer();
 const [ink,draw]=useState(''),[written,setWritten]=useState(false),[error,warn]=useState('');
 useNote({signed:!!ink||written});
 if(!q||!p||!issuer||q.accepted)return <Sheet title="Devis indisponible">Actualise les données.</Sheet>;
 const back=()=>show({type:'quote',id}),mixed=q.lines.some(l=>(issuer.tax==='franchise')!==(l.rate===0));
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget),get=(k:string)=>String(f.get(k)??'').trim();
  const problem=written?'':ink?inkProblem(ink):'Il manque la signature du client, ou la case d’un accord déjà donné par écrit.';
  warn(problem);if(problem)return;
  if(await save(accept(q!,{accepted:written?get('date'):day,signer:get('signer'),signature:written?'':ink,early:f.has('early')},issuer!,p!)))back();
 }
 return <Sheet title="Accord du client" back={back} wide>
  <QuotePaper q={q}/>
  {mixed?<div className="not-paper form"><p className="errorblock" role="alert">Ton régime de TVA a changé depuis ce devis. Vérifie les prix et les taux avant de le faire signer.</p>
   <button className="btn primary" data-help="quote.edit" onClick={()=>show({type:'estimate',row:q})}><SquarePen/>Modifier le devis</button></div>:
  <form onSubmit={submit} className="not-paper form">
   <label data-help="agree.signer">Nom du signataire<input name="signer" required maxLength={120} defaultValue={p.name}/></label>
   <label className="check" data-help="agree.written"><input type="checkbox" checked={written} onChange={e=>{setWritten(e.target.checked);warn('')}}/>Devis déjà signé sur papier, ou accepté par écrit</label>
   {written?<label data-help="agree.date">Date de l’accord<input type="date" name="date" lang="fr" required min={q.date} max={day} defaultValue={day}/><small>Le papier signé ou le message du client reste la preuve&nbsp;: il faut le garder.</small></label>
   :<SignaturePad label="Signature du client" ink={ink} draw={next=>{draw(next);warn('')}}/>}
   {q.withdrawal&&<label className="check" data-help="agree.early"><input type="checkbox" name="early"/>{earlyRequest}</label>}
   <small>Une fois l’accord enregistré, le devis ne changera plus. Arwetowa garde l’heure, l’appareil, l’adresse internet et une empreinte du devis comme preuve.</small>
   {error&&<p className="errorblock" role="alert">{error}</p>}
   <Submit row={q} help="agree.save" label="Enregistrer l’accord"/>
  </form>}
 </Sheet>
}
