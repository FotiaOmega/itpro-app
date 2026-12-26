'use client';
import {useCallback,useState,type FormEvent} from 'react';
import {Ban,Building2,CalendarPlus,CalendarX2,Check,ChevronDown,ChevronRight,Copy,CreditCard,FileText,Info,Mail,PenLine,Plus,RotateCcw,SquarePen,Trash2} from 'lucide-react';
import {Avatar,PlaceOptions,Sheet,useIssuer,useJob,useLogo,useModules,useWork,type Panel} from './ui';
import {Submit,SignaturePad,centsText,inkProblem} from './forms';
import {LineEditor,PDFButtons,PaperHead,readLine,typedLine} from './paper';
import {accept,agreementText,depositOf,earlyRequest,jobFrom,jobOf,newQuote,parties,placeText,quoteState,quoteStates,quoteTerms,quoteTotal,reducedRates,repeatQuote,trip,tripLabel,usualRate,usualWithdrawal,withdrawalAdvice,type QuoteState} from './quotes';
import {amounts,quantity,rateText,sums,unitPrice} from './lines';
import {emptyBook,legalName} from './invoicing';
import {DepositState,depositPanel} from './DepositsView';
import {depositDue,depositNow,depositOpen} from './deposits';
import {kept} from './payments';
import {withdrawalForm,withdrawalNotice} from './withdrawal';
import {worksite} from './trades';
import {stateNames} from './words';
import {euros,newPerson,parseMoney,pretty,quoteNumber,shift,shortDate,type Place,type Quote} from './model';
import {daysApart} from './activity';
import type {Service} from './company';

// Un devis porte l'identité légale de l'entreprise : elle est demandée avant le premier, une seule fois.
export function useNewQuote(){
 const {company,day,book=emptyBook(),show}=useWork();
 return (clientId='',service?:Service)=>{
  const next:Panel={type:'estimate',row:newQuote(company,day,clientId,book.issuer,service)};
  show(book.issuer?next:{type:'issuer',next});
 }
}
const looks:Record<QuoteState,{name:string;icon:typeof Check}>={
 waiting:{name:'devis',icon:FileText},expired:{name:'actif',icon:CalendarX2},agreed:{name:'fini',icon:Check},refused:{name:'annule',icon:Ban},dropped:{name:'annule',icon:Ban}
};
function QuoteBadge({state}:{state:QuoteState}){
 const {name,icon:Icon}=looks[state];
 return <span className={'badge '+name}><Icon size={13} strokeWidth={2.2}/>{quoteStates[state]}</span>
}
export function QuoteLine({q}:{q:Quote}){
 const {rows,day,getPerson,show,company}=useWork(),state=quoteState(q,day),job=jobOf(rows,q);
 // Un devis accepté dit ce qui reste à faire : l'acompte d'abord, puis le travail.
 const next=state!=='agreed'?quoteStates[state]:depositNow(rows,q,day)?'Acompte à encaisser':job?stateNames(company.trade)[job.state]:'À planifier';
 return <button className={'vline quote-line '+looks[state].name} onClick={()=>show({type:'quote',id:q.id})}>
  <span className="timecell"><b>{shortDate(q.date)}</b><small>{quoteNumber(q)}</small></span><span className="stripe"/>
  <div className="grow"><b>{q.label}</b><small>{getPerson(q.clientId)?.name||'Client'}</small></div>
  <div className="moneyend"><b>{euros(quoteTotal(q))}</b><small>{next}</small></div>
 </button>
}
const typed=(cents:number)=>cents?centsText(cents):'';
export function QuoteForm({row,copy=false}:{row:Quote;copy?:boolean}){
 const {rows,getPerson,show,save,company,day,book=emptyBook()}=useWork(),has=useModules(),job=useJob();
 const taxed=book.issuer?.tax==='tva',usual=usualRate(book.issuer);
 const [q,setQ]=useState<Quote>(()=>row.rev||copy?row:{...row,withdrawal:row.withdrawal||usualWithdrawal(getPerson(row.clientId),row.place)});
 const [lines,setLines]=useState(()=>row.lines.map(l=>typedLine(l,taxed)));
 const [fee,setFee]=useState(typed(row.fee)),[err,setErr]=useState('');
 const numbers=lines.map(readLine),t=sums(numbers),person=getPerson(q.clientId),services=has('rates')?company.services:[];
 const site=worksite(company.trade),reduced=taxed&&reducedRates(numbers).length>0;
 const update=(next:Partial<Quote>)=>{setQ(prev=>({...prev,...next}));setErr('')};
 const edit=(next:typeof lines)=>{setLines(next);setErr('')};
 const current=():Quote=>({...q,lines:numbers,fee:fee.trim()?parseMoney(fee):0,housing:q.housing&&reduced});
 function choose(clientId:string){
  const next=getPerson(clientId);
  update({clientId,withdrawal:next?.plan==='Professionnel'?'':q.withdrawal||usualWithdrawal(next,q.place)});
 }
 // Le trajet ne compte que chez le client : sa ligne suit le lieu choisi.
 function move(place:Place,from=lines){
  const others=from.filter(l=>l.label!==tripLabel);
  if(place!=='onsite'&&others.length&&others.length<from.length)edit(others);
  else if(place==='onsite'&&q.place!=='onsite'&&company.travel&&others.length===from.length&&from.length<30)edit([...from,typedLine(trip(company,usual),taxed)]);
  else edit(from);
  update({place,address:place==='onsite'?q.address:'',withdrawal:place==='workshop'?'':q.withdrawal||usualWithdrawal(person,place)});
 }
 // Une prestation du catalogue remplit la première ligne vide, ou s'ajoute à la suite.
 function pick(id:string){
  const s=services.find(s=>s.id===id);if(!s)return;
  const line=typedLine({label:s.label,qty:1,unit:s.price??0,rate:usual},taxed),empty=lines.findIndex(l=>!l.label.trim()&&!l.unit.trim());
  if(empty<0&&lines.length>=30){setErr('Un devis contient 30 lignes au maximum.');return}
  const next=empty<0?[...lines,line]:lines.map((l,i)=>i===empty?line:l);
  if(q.label.trim())edit(next);
  else{move(s.place,next);update({label:s.label})}
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(!person){setErr('Sélectionne un client ou crée sa fiche.');return}
  const wrong=numbers.findIndex(l=>!Number.isFinite(l.qty)||l.qty<.01||!Number.isFinite(l.unit)||l.unit<1);
  if(wrong>=0){setErr('Ligne '+(wrong+1)+'\u00a0: indique une quantité et un prix positifs, avec au plus deux décimales.');return}
  const next=current();
  if(!Number.isFinite(next.fee)){setErr('Indique un prix de devis positif, ou laisse la case vide si le devis est gratuit.');return}
  if(await save(next))show({type:'quote',id:q.id});
 }
 return <Sheet title={row.rev?'Modifier le devis':'Nouveau devis'} back={row.rev?()=>show({type:'quote',id:row.id}):undefined} wide>
 <form onSubmit={submit} className="form">
  {copy&&<div className="info"><Info/><span>Nouveau devis aux mêmes prix. Vérifie les lignes et la date de validité. L’ancien devis ne change pas.</span></div>}
  <div className="tools bottom"><label className="grow">Client<select aria-label="Client" value={q.clientId} onChange={e=>choose(e.target.value)}><option value="">Choisir un client</option>{rows.people.map(p=><option key={p.id} value={p.id}>{p.name}{p.city?' · '+p.city:''}</option>)}</select></label>
  <button type="button" className="btn outline" onClick={()=>show({type:'person',row:newPerson(),back:current()})}><Plus/>Client</button></div>
  <label>Objet du devis<input required maxLength={120} value={q.label} placeholder="Ce que le client t’a demandé" onChange={e=>update({label:e.target.value})}/></label>
  <label>Lieu<select value={q.place} onChange={e=>move(e.target.value as Place)}><PlaceOptions/></select></label>
  {services.length>0&&<label>Ajouter depuis le catalogue<select value="" onChange={e=>pick(e.target.value)}><option value="">Choisir une prestation</option>{services.map(s=><option key={s.id} value={s.id}>{s.label+(s.price===null?'':' · '+euros(s.price))}</option>)}</select></label>}
  <LineEditor lines={lines} edit={edit} taxed={taxed}/>
  <div className="billtotal"><span>{taxed?Number.isFinite(t.gross)?euros(t.net)+' HT · TVA '+euros(t.tax):'Total TTC':'Total'}</span><b>{Number.isFinite(t.gross)?euros(t.gross)+(taxed?' TTC':''):'—'}</b></div>
  {site&&reduced&&<label className="check"><input type="checkbox" checked={q.housing} onChange={e=>update({housing:e.target.checked})}/>Logement achevé depuis plus de deux ans. Le devis porte alors l’attestation que ton client signe pour la TVA réduite.</label>}
  <div className="pair dates"><label>Date du devis<input type="date" lang="fr" required min="2000-01-01" max={day} value={q.date} onChange={e=>{const date=e.target.value;update(date&&q.date&&q.until?{date,until:shift(date,daysApart(q.until,q.date))}:{date})}}/></label>
  <label>Valable jusqu’au<input type="date" lang="fr" required min={q.date||undefined} max="2099-12-31" value={q.until} onChange={e=>update({until:e.target.value})}/></label></div>
  <label>Délai ou date de réalisation<input maxLength={160} value={q.timing} placeholder="Ex. 3 jours, à partir du 12 janvier" onChange={e=>update({timing:e.target.value})}/></label>
  {site&&<label>Déchets du chantier<textarea rows={2} maxLength={500} value={q.waste} onChange={e=>update({waste:e.target.value})} placeholder="Quantité estimée, qui les enlève, point de collecte et coût"/><small>À remplir pour des travaux du bâtiment ou de jardinage&nbsp;: la loi le demande sur le devis.</small></label>}
  {person&&person.plan!=='Professionnel'&&<label>Droit de rétractation<select value={q.withdrawal} onChange={e=>update({withdrawal:e.target.value as Quote['withdrawal']})}>
   <option value="services">Formulaire joint, main-d’œuvre seule</option><option value="goods">Formulaire joint, avec du matériel fourni</option><option value="">Pas de formulaire</option></select>
   <small>{q.withdrawal==='goods'?'Ton client a 14 jours après la livraison pour changer d’avis. Tu reprends alors le matériel à tes frais.':q.withdrawal?'Un particulier qui signe chez lui ou à distance a 14 jours pour changer d’avis.':'À choisir seulement s’il signe dans tes locaux, ou pour une réparation urgente qu’il t’a demandée.'}</small></label>}
  <details className="fold" open={!!(row.deposit||row.address||row.fee||row.note)}><summary>Acompte, adresse, note<ChevronDown size={18}/></summary><div className="form">
   <label>Acompte demandé (%)<input type="number" inputMode="numeric" min={0} max={100} value={q.deposit||''} placeholder="0" onChange={e=>update({deposit:Math.trunc(Number(e.target.value))})}/>{q.deposit>0&&Number.isFinite(t.gross)&&<small>Soit {euros(depositOf({lines:numbers,deposit:q.deposit}))}</small>}</label>
   {q.place==='onsite'&&<label>Adresse {job.of}, si elle est différente<textarea rows={2} maxLength={320} value={q.address} onChange={e=>update({address:e.target.value})}/></label>}
   <label>Prix de ce devis (€)<input inputMode="decimal" maxLength={9} value={fee} placeholder="Vide&nbsp;: devis gratuit" onChange={e=>{setFee(e.target.value);setErr('')}}/></label>
   <label>Note pour ton client<textarea rows={3} maxLength={600} value={q.note} onChange={e=>update({note:e.target.value})}/></label>
  </div></details>
  {err&&<p className="errorblock" role="alert">{err}</p>}<Submit row={row} label="Enregistrer le devis"/>
 </form></Sheet>
}

// Le devis tel que le client le reçoit. À l'écran, le texte de loi est replié. Imprimé, il a sa propre feuille, et le devis la place de signer.
export function QuotePaper({q}:{q:Quote}){
 const {getPerson,company}=useWork();
 const {issuer:s,buyer,address}=parties(q,useIssuer(),getPerson(q.clientId)),image=useLogo(s?.logo);
 if(!s)return null;
 const taxed=s.tax==='tva',t=sums(q.lines),ttc=taxed?' TTC':'';
 const rights=q.withdrawal&&<>{withdrawalNotice(q,s).map((line,i)=><p key={i}>{line}</p>)}
  <div className="tear-off"><h3>Formulaire de rétractation</h3>{withdrawalForm(q,s).map((line,i)=><p key={i}>{line}</p>)}</div></>;
 return <article className="bill-paper">
  <PaperHead issuer={s} image={image} title={'Devis '+quoteNumber(q)}/>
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
  {rights&&<><details className="fold withdrawal not-paper"><summary>Droit de rétractation et formulaire<ChevronDown size={18}/></summary><div>{rights}</div></details>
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
 const {rows,getPerson,show,save,busy,day,company,book=emptyBook()}=useWork(),has=useModules(),job=useJob();
 const q=rows.quotes.find(r=>r.id===id),p=getPerson(q?.clientId??'');
 if(!q||!p)return <Sheet title="Devis indisponible">Actualise les données.</Sheet>;
 const state=quoteState(q,day),work=jobOf(rows,q),pending=state==='waiting'||state==='expired',{issuer}=parties(q,book.issuer,p);
 // Module désactivé : le devis signé reste lisible depuis le travail qui en vient, sans autre action.
 const own=has('estimates'),answer=(refused:string)=>save({...q,refused}),agree:Panel={type:'agreement',id},advice=withdrawalAdvice(q,day,work);
 // L'acompte passe devant le reste dès que la loi permet de l'encaisser. Sans acompte demandé, il se note en bas de la fiche.
 const due=own?depositDue(rows,q):0,first=due>0&&depositNow(rows,q,day)>0,got=kept(rows,id),more=own&&!due&&depositOpen(rows,q)&&got<quoteTotal(q);
 const deposit=()=>show(depositPanel(company,q,book)),main='btn '+(first?'outline':'primary');
 return <Sheet title={'Devis '+quoteNumber(q)} wide>
  <div className="not-paper">
   <div className="section-title"><h2>{q.label}</h2><QuoteBadge state={state}/></div>
   <button className="customer clickable" onClick={()=>show({type:'contact',id:p.id})}><Avatar name={p.name}/><div className="grow"><b>{p.name}</b><small>{euros(quoteTotal(q))}</small></div><ChevronRight size={17}/></button>
   {state==='expired'&&<p className="warning">{'Ce devis n’est plus valable depuis le '+pretty(q.until)+'. Tu peux encore le faire signer en tenant ces prix, ou le dupliquer avec tes prix du jour.'}</p>}
   {state==='refused'&&<p className="hint">{'Refusé par le client le '+pretty(q.refused)+'.'}</p>}
   {state==='dropped'&&<p className="hint">{'Accepté le '+pretty(q.accepted)+', puis abandonné le '+pretty(q.refused)+'.'}</p>}
   {advice&&<p className="warning">{advice}</p>}
   <DepositState q={q}/>
   <div className="stack">
    {due>0&&<button className={'btn '+(first?'primary':'outline')} onClick={deposit}><CreditCard/>Encaisser l’acompte</button>}
    {work?<button className={main} onClick={()=>show({type:'detail',id:work.id})}><ChevronRight/>{'Voir '+job.the}</button>
     :own&&state==='agreed'&&<button className={main} onClick={()=>show({type:'visit',row:jobFrom(q,day)})}><CalendarPlus/>{'Planifier '+job.the}</button>}
    {own&&pending&&<button className="btn primary" onClick={()=>show(issuer?agree:{type:'issuer',next:agree})}><PenLine/>Accord du client</button>}
    {own&&<div className="tools split">
     {(pending||state==='agreed')&&<button className="btn outline" onClick={()=>show({type:'message',id})}><Mail/>Envoyer</button>}
     {pending&&<button className="btn outline" onClick={()=>show({type:'estimate',row:q})}><SquarePen/>Modifier</button>}
     {(state==='refused'||state==='dropped')&&<button className="btn outline" disabled={busy} onClick={()=>answer('')}><RotateCcw/>Rouvrir</button>}
     {!pending&&<button className="btn outline" onClick={()=>show({type:'estimate',row:repeatQuote(q,day),copy:true})}><Copy/>Dupliquer</button>}
    </div>}
   </div>
  </div>
  {issuer?<><QuotePaper q={q}/><QuotePDF q={q}/></>:
   <div className="info"><Building2/><span>Tes informations légales manquent pour afficher et envoyer ce devis. <button className="link" onClick={()=>show({type:'issuer',next:{type:'quote',id}})}>Les remplir</button></span></div>}
  {own&&<div className="not-paper stack">
   {pending&&<><button className="link minor" onClick={()=>show({type:'estimate',row:repeatQuote(q,day),copy:true})}><Copy size={16}/>Dupliquer</button>
   <button className="link minor" disabled={busy} onClick={()=>answer(day)}><Ban size={16}/>Refusé par le client</button></>}
   {more&&<button className="link minor" onClick={deposit}><CreditCard size={16}/>{got?'Noter un autre acompte':'Noter un acompte'}</button>}
   {state==='agreed'&&!work&&<button className="link minor" disabled={busy} onClick={()=>answer(day)}><Ban size={16}/>Le client renonce</button>}
   {(pending||state==='refused')&&<button className="link minor" onClick={()=>show({type:'remove',row:q})}><Trash2 size={16}/>Supprimer</button>}
  </div>}
 </Sheet>
}
// L'artisan tend son appareil : cet écran parle au client. Les conseils pour l'artisan sont sur la fiche du devis.
export function Agreement({id}:{id:string}){
 const {rows,getPerson,show,save,day}=useWork();
 const q=rows.quotes.find(r=>r.id===id),p=getPerson(q?.clientId??''),issuer=useIssuer();
 const [ink,draw]=useState(''),[written,setWritten]=useState(false),[error,warn]=useState('');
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
   <button className="btn primary" onClick={()=>show({type:'estimate',row:q})}><SquarePen/>Modifier le devis</button></div>:
  <form onSubmit={submit} className="not-paper form">
   <label>Nom du signataire<input name="signer" required maxLength={120} defaultValue={p.name}/></label>
   <label className="check"><input type="checkbox" checked={written} onChange={e=>{setWritten(e.target.checked);warn('')}}/>Devis déjà signé sur papier, ou accepté par écrit</label>
   {written?<label>Date de l’accord<input type="date" name="date" lang="fr" required min={q.date} max={day} defaultValue={day}/><small>Le papier signé ou le message du client reste la preuve&nbsp;: il faut le garder.</small></label>
   :<SignaturePad label="Signature du client" ink={ink} draw={next=>{draw(next);warn('')}}/>}
   {q.withdrawal&&<label className="check"><input type="checkbox" name="early"/>{earlyRequest}</label>}
   <small>Une fois l’accord enregistré, le devis ne changera plus. Burodepoche garde l’heure, l’appareil, l’adresse internet et une empreinte du devis comme preuve.</small>
   {error&&<p className="errorblock" role="alert">{error}</p>}
   <Submit row={q} label="Enregistrer l’accord"/>
  </form>}
 </Sheet>
}
