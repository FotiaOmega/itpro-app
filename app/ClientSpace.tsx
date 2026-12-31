'use client';
import {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {Camera,ChevronDown,ChevronLeft,ChevronRight,CreditCard,Download,FileText,HardHat,Mail,MessageSquareText,Phone,Printer,ReceiptText,Send,ShieldCheck,Undo2,Star,FileUp} from 'lucide-react';
import type {ClientWords} from './clientWords';
import {inkProblem} from './ink';
import {billFile,type Bill} from './invoicing';
import {euros,quoteNumber,type Quote} from './model';
import {enclose} from './pieces';
import {files,sizeText} from './papers';
import {readFile} from './session';
import type {GuestBill,GuestJob,GuestPaper,GuestQuote,GuestView} from './portal';
import {ReviewForm} from './ReviewForm';
import {translation} from './quoteWords';
import type {Seller} from './seller';
import {BillSheet,LogoImage,OtherSheet,QuoteSheet} from './sheets';
import {SignaturePad} from './SignaturePad';
import {TonguePick} from './Spoken';
import {tintClass} from './tints';
import {ownName} from './tongues';

// Ce que voit un client : ses devis, ses factures, ses travaux et ses messages. L'artisan voit le même écran en aperçu, avec « act » à null : rien n'y part.
export type Reply={problem:string;again?:boolean};
export type Act=(body:Record<string,unknown>)=>Promise<Reply>;
type Logos=Record<string,string>;
type Open={kind:'quote'|'bill';id:string}|null;
// « photo » et « file » : l'adresse d'une photo ou d'un document, qui n'est pas la même pour le client et pour l'artisan.
type Shared={view:GuestView;logos:Logos;act:Act|null;w:ClientWords;photo?:(id:string,mini?:boolean)=>string;file?:(id:string)=>string};
const sortOf=(b:Bill)=>b.kind==='credit'?'credit':b.deposit?'deposit':'invoice';
const guestPhoto=(id:string,mini=false)=>'/api/client?photo='+id+(mini?'&mini=1':''),guestFile=(id:string)=>'/api/client?file='+id;

// Le bouton « Retour » du téléphone ferme le document ouvert, au lieu de quitter la page.
function useOpen(linked:boolean){
 const [open,set]=useState<Open>(null);
 useEffect(()=>{
  if(!linked)return;
  const back=(e:PopStateEvent)=>set((e.state as {open?:Open}|null)?.open??null);
  addEventListener('popstate',back);return ()=>removeEventListener('popstate',back);
 },[linked]);
 return {open,go(next:Open){if(!linked){set(next);return}if(!next){history.back();return}history.pushState({open:next},'');set(next)}};
}
export function GuestFrame({name,logo,tint,phone='',mail='',w,children,foot,inside=false}:{name:string;logo:string;tint:string;phone?:string;mail?:string;w:ClientWords;children:ReactNode;foot?:ReactNode;inside?:boolean}){
 // En aperçu, l'espace est dans une fenêtre de l'application : elle a déjà sa zone principale.
 const Main=inside?'div':'main';
 return <div className={'guest '+tintClass(tint)}>
  <header className="guest-head"><div>{logo?<span className="guest-logo paper"><LogoImage image={logo} alt=""/></span>:null}<strong>{name}</strong>
   <span className="guest-reach">{phone&&<a href={'tel:'+phone.replace(/[^+0-9]/g,'')} aria-label={w.call+' '+name}><Phone/></a>}{mail&&<a href={'mailto:'+mail} aria-label={w.mail+' '+name}><Mail/></a>}</span></div><TonguePick/></header>
  <Main className="guest-main">{children}</Main>{foot&&<footer className="guest-foot">{foot}</footer>}
 </div>
}
const Line=({icon:Icon,title,sub,end,state,help,onClick}:{icon:typeof FileText;title:string;sub:string;end?:string;state?:string;help?:string;onClick:()=>void})=>
 <button type="button" className="clientline" data-help={help} onClick={onClick}><span className="tile"><Icon/></span><span className="grow"><b>{title}</b><small>{sub}</small></span>{(end||state)&&<span className="moneyend">{end&&<b>{end}</b>}{state&&<small>{state}</small>}</span>}<ChevronRight size={17}/></button>;

export function ClientSpace({view,logos,act,drop,w,foot,photo=guestPhoto,file=guestFile}:Shared&{foot?:ReactNode;drop?:(file:File)=>Promise<Reply>}){
 const {company,person,quotes,bills}=view,{open,go}=useOpen(!!act),top=useRef<HTMLDivElement>(null),moved=useRef(false);
 // Le clavier et la lecture à voix haute suivent le document ouvert.
 useEffect(()=>{if(!moved.current){moved.current=true;return}top.current?.scrollIntoView({block:'start'});top.current?.querySelector<HTMLElement>('h1,h2')?.focus({preventScroll:true})},[open]);
 const quote=open?.kind==='quote'&&quotes.find(q=>q.id===open.id),bill=open?.kind==='bill'&&bills.find(b=>b.bill.id===open.id);
 const waiting=quotes.filter(q=>q.state==='waiting'),deposits=quotes.filter(q=>q.due>0&&q.from<=view.day),due=bills.filter(b=>b.state==='due'),shared={view,logos,act,w,photo,file},ours=view.papers.filter(p=>!p.own),theirs=view.papers.filter(p=>p.own);
 return <GuestFrame name={company.name} logo={company.logo} tint={company.tint} phone={company.phone} mail={company.email} w={w} foot={foot} inside={!act}>
  <div ref={top}>{!act&&<p className="info" role="note">{w.preview}</p>}
  {quote?<QuoteView {...shared} q={quote} back={()=>go(null)}/>:bill?<BillView {...shared} b={bill} back={()=>go(null)}/>:<>
   <h1 tabIndex={-1}>{w.hello(person.name)}</h1>
   {view.away&&<p className="info" role="status">{w.away(view.away.back,view.away.text)}</p>}
   <section className="card pad" aria-label={w.todo}><h2>{w.todo}</h2>
    {waiting.map(q=><Line key={q.id} icon={FileText} title={told(q,w)} sub={w.toSign(q.total)} onClick={()=>go({kind:'quote',id:q.id})}/>)}
    {deposits.map(q=><Line key={q.id} icon={ReceiptText} title={told(q,w)} sub={w.toDeposit(q.due)} onClick={()=>go({kind:'quote',id:q.id})}/>)}
    {due.map(b=><Line key={b.bill.id} icon={ReceiptText} title={w.bill(sortOf(b.bill))+' '+b.bill.number} sub={w.toPay(b.owed,b.bill.draft.due)} onClick={()=>go({kind:'bill',id:b.bill.id})}/>)}
    {!waiting.length&&!deposits.length&&!due.length&&<p className="hint">{w.nothing}</p>}
   </section>
   <section className="card pad" aria-label={w.works}><h2>{w.works}</h2>
    {view.jobs.map(job=><Work key={job.id} {...shared} job={job}/>)}{!view.jobs.length&&<p className="hint">{w.noWork}</p>}
   </section>
   <section className="card pad" aria-label={w.papers}><h2>{w.papers}</h2>
    {!quotes.length&&!bills.length&&!view.papers.length&&<p className="hint">{w.noPaper}</p>}
    {quotes.length>0&&<><h3>{w.quotes}</h3>{quotes.map(q=><div key={q.id}><Line icon={FileText} title={told(q,w)} sub={quoteNumber(q)+' · '+w.short(q.date)} end={euros(q.total)} state={w.states[q.state]} onClick={()=>go({kind:'quote',id:q.id})}/>
     {q.quit==='open'&&<button type="button" className="link minor" onClick={()=>go({kind:'quote',id:q.id})}><Undo2 size={16}/>{w.quit}</button>}</div>)}</>}
    {bills.length>0&&<><h3>{w.bills}</h3>{bills.map(b=><Line key={b.bill.id} icon={ReceiptText} title={w.bill(sortOf(b.bill))+' '+b.bill.number} sub={w.short(b.bill.day)} end={euros(b.total)} state={w.states[b.state]} onClick={()=>go({kind:'bill',id:b.bill.id})}/>)}</>}
    {ours.length>0&&<><h3>{w.insured(company.name)}</h3>{ours.map(p=><Paper key={p.id} p={p} w={w} href={file(p.id)}/>)}</>}
    {theirs.length>0&&<><h3>{w.filed}</h3>{theirs.map(p=><Paper key={p.id} p={p} w={w} href={file(p.id)}/>)}</>}
    {view.deposit&&<Drop drop={drop} w={w}/>}
   </section>
   {view.devices.length>0&&<section className="card pad" aria-label={w.warranties}><h2>{w.warranties}</h2>
    {view.devices.map(d=><div className="clientline" key={d.id}><span className="tile"><ShieldCheck/></span><span className="grow"><b>{d.label}</b><small>{[d.serial&&w.serial(d.serial),d.warranty&&(d.warranty>=view.day?w.covered(d.warranty):w.over(d.warranty))].filter(Boolean).join(' · ')||d.family}</small></span></div>)}
   </section>}
   <Talk {...shared}/>
  </>}</div>
 </GuestFrame>
}
const Paper=({p,w,href}:{p:GuestPaper;w:ClientWords;href:string})=><a className="clientline" href={href} target="_blank" rel="noopener"><span className="tile"><FileText/></span><span className="grow"><b>{p.label}</b><small>{[p.type&&files[p.type].name,sizeText(p.size),p.mine&&w.byYou].filter(Boolean).join(' · ')}</small></span><span className="moneyend"><small>{w.open}</small></span></a>;
// Un document à lui donner : une facture d'achat, une photo du compteur, une attestation de propriété.
function Drop({drop,w}:{drop?:(file:File)=>Promise<Reply>;w:ClientWords}){
 const [state,set]=useState<{text:string;error?:boolean;busy?:boolean}|null>(null);
 async function pick(input:HTMLInputElement){const [one]=input.files??[];input.value='';if(!one||!drop)return;set({text:w.dropping,busy:true});const {problem}=await drop(one);set(problem?{text:problem,error:true}:{text:w.dropped})}
 return <><label className={'btn outline full photo-pick'+(state?.busy?' off':'')}><FileUp/>{w.drop}<input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" disabled={!drop||!!state?.busy} onChange={e=>void pick(e.currentTarget)}/></label>
  {state?<p className={state.error?'errorblock':'info'} role={state.error?'alert':'status'}>{state.text}</p>:<p className="hint">{w.dropHint}</p>}</>
}
function Work({view,job,act,w,photo=guestPhoto}:Shared&{job:GuestJob}){
 const [rating,rate]=useState(false),{review}=job,from=view.quotes.find(q=>q.id===job.quote&&q.label===job.label);
 return <article className="guest-job"><div className="section-title"><h3>{from?told(from,w):job.label}</h3><span className={'badge '+job.state}>{w.job(job.state,view.company.job.e)}</span></div>
  <p className="metainfo"><HardHat/>{w.at(job.date,job.time)}</p>
  {job.cover&&<p className="metainfo"><ShieldCheck/>{job.cover>=view.day?w.covered(job.cover):w.over(job.cover)}</p>}
  {job.work&&<><h4>{w.report}</h4><p className="notes">{job.work}</p></>}
  {job.feed.length>0&&<><h4>{w.news}</h4><ol className="guest-feed">{job.feed.map(f=><li key={f.id}><small>{w.short(f.date)}</small><p>{f.text}</p>
   {view.pictures&&f.shots.length>0&&<ul className="photo-grid">{f.shots.map(id=>
    // eslint-disable-next-line @next/next/no-img-element -- l'image demande le navigateur reconnu : elle ne passe par aucun service d'optimisation
    <li key={id}><a href={photo(id)} target="_blank" rel="noopener" aria-label={w.photo}><img src={photo(id,true)} alt="" loading="lazy"/><Camera size={16}/></a></li>)}</ul>}</li>)}</ol></>}
  {review&&(review.hidden?<p className="hint">{w.review.hidden}</p>:rating?<ReviewForm known={review.stars?review:null} firm={view.company.name} give={async said=>{if(!act)return '';const {problem}=await act({action:'review',visit:job.id,...said});if(!problem)rate(false);return problem}}/>
   :<div className="section-title">{review.stars>0&&<p>{w.review.mine(review.stars)}</p>}<button type="button" className="btn outline compact" onClick={()=>rate(true)}><Star/>{review.stars?w.review.fix:w.review.give}</button></div>)}
 </article>
}
// Le PDF se fabrique dans ce navigateur, à la demande : rien n'est envoyé ailleurs.
export function PdfButton({name,build,w}:{name:string;build:()=>Promise<Uint8Array>;w:ClientWords}){
 const [state,set]=useState<'idle'|'busy'|'lost'|{url:string}>('idle'),link=useRef<HTMLAnchorElement>(null),url=typeof state==='object'?state.url:'';
 useEffect(()=>{if(!url)return;link.current?.click();return ()=>URL.revokeObjectURL(url)},[url]);
 async function make(){set('busy');try{set({url:URL.createObjectURL(new Blob([new Uint8Array(await build())],{type:'application/pdf'}))})}catch{set('lost')}}
 return <div className="tools split not-paper">{url?<a ref={link} className="btn outline" href={url} download={name+'.pdf'}><Download/>{w.save}</a>:<button type="button" className="btn outline" disabled={state==='busy'} onClick={()=>void make()}><Download/>{state==='busy'?w.making:w.pdf}</button>}
  <button type="button" className="btn outline" onClick={()=>window.print()}><Printer/>{w.print}</button>{state==='lost'&&<p className="errorblock" role="alert">{w.noPdf}</p>}</div>
}
const Back=({back,w}:{back:()=>void;w:ClientWords})=><button type="button" className="link not-paper" onClick={back}><ChevronLeft size={18}/>{w.back}</button>;

// Payer s'ouvre sur sa propre page, avec un lien pour cette seule fiche. Absent tant qu'aucune caisse n'est branchée.
function PayButton({act,target,w}:{act:Act|null;target:string;w:ClientWords}){
 const [problem,tell]=useState(''),[busy,wait]=useState(false);
 async function go(){wait(true);const {problem}=await act!({action:'pay',target});wait(false);tell(problem)}
 return <div className="pay-now"><button type="button" className="btn primary full" disabled={!act||busy} onClick={()=>void go()}><CreditCard/>{w.pay.button}</button><p className="hint">{w.pay.how}</p>{problem&&<p className="errorblock" role="alert">{problem}</p>}</div>
}
function BillView({view,logos,act,b,back,w}:Shared&{b:GuestBill;back:()=>void}){
 const {bill}=b,image=logos[bill.issuer.logo??'']??'';
 return <><Back back={back} w={w}/><h1 className="not-paper" tabIndex={-1}>{w.bill(sortOf(bill))+' '+bill.number}</h1>
  {b.state==='due'&&<section className="card pad not-paper"><p><strong>{w.owe(b.owed,bill.draft.due)}</strong></p>{view.payable.includes(bill.draft.visitId)&&<PayButton act={act} target={bill.draft.visitId} w={w}/>}<h3>{w.how}</h3><p className="notes">{bill.issuer.instructions}</p><p className="hint">{w.recall(bill.number)}</p></section>}
  <BillSheet bill={bill} image={image}/><PdfButton key={bill.id} name={billFile(bill)} w={w} build={async()=>(await import('./billPdf')).makePDF(bill,image)}/>
  <p className="hint not-paper">{view.company.name}</p></>
}
// L'objet d'un devis dans la langue de la page, quand l'artisan l'a traduit.
const told=(q:Pick<Quote,'label'|'tongue'|'also'>,w:ClientWords)=>(q.tongue===w.tongue&&q.also?.label)||q.label;
// Le devis à lire. Dans la langue du client, sa traduction vient d'abord ; en français, elle se replie dessous. L'original est toujours là, entier.
export function QuotePages({q,issuer,buyer,address,image,where,w}:{q:Quote;issuer:Seller;buyer:string;address:string;image:string;where:string;w:ClientWords}){
 const t=translation(q,issuer,buyer),first=!!t&&t.tongue===w.tongue,other=t&&<OtherSheet t={t} issuer={issuer} buyer={buyer} address={address}/>;
 return <>{first&&<>{other}<h2 className="not-paper guest-original">{w.original}</h2></>}<div lang="fr"><QuoteSheet q={q} title={'Devis '+quoteNumber(q)} issuer={issuer} buyer={buyer} address={address} image={image} where={where}/></div>
  {t&&!first&&<details className="fold not-paper guest-told"><summary>{w.version+' · '+ownName[t.tongue]}<ChevronDown size={18}/></summary>{other}</details>}</>
}
function QuoteView({view,logos,act,q,back,w,file=guestFile}:Shared&{q:GuestQuote;back:()=>void}){
 const issuer=q.accepted?q.issuer:view.issuer,image=logos[issuer?.logo??'']??'',buyer=q.accepted?q.buyer:view.person.name,address=q.accepted?q.buyerAddress:view.person.address,number=quoteNumber(q);
 const [mode,set]=useState<''|'refuse'|'quit'>('');
 return <><Back back={back} w={w}/><h1 className="not-paper" tabIndex={-1}>{told(q,w)}</h1>
  <div className="not-paper">{q.accepted&&<p className="info ok" role="status">{w.signedOn(q.accepted,q.signer,!!q.proof?.remote)}</p>}{q.due>0&&<p className="info">{w.deposit(q.due,q.from>view.day?q.from:'')}</p>}{view.payable.includes(q.id)&&<PayButton act={act} target={q.id} w={w}/>}
   {q.state==='expired'&&<p className="warning">{w.expired(q.until)}</p>}{q.quit==='sent'&&<p className="info ok" role="status">{w.quitSent}</p>}
   {q.quit==='open'&&(mode==='quit'?<Quit person={view.person} act={act} q={q} w={w} close={()=>set('')}/>:<button type="button" className="btn outline" onClick={()=>set('quit')}><Undo2/>{w.quit}</button>)}</div>
  {issuer&&<QuotePages q={q} issuer={issuer} buyer={buyer} address={address} image={image} where={q.where} w={w}/>}
  {issuer&&<PdfButton key={q.id+q.rev} name={'Devis-'+number} w={w} build={async()=>(await enclose(await (await import('./quotePdf')).makeQuotePDF(q,{issuer,buyer,address,place:q.where,logo:image}),view.papers.filter(p=>!p.own),id=>readFile(id,file(id)))).bytes}/>}
  {q.state==='waiting'&&<div className="not-paper">{mode==='refuse'?<Refuse act={act} q={q} w={w} close={()=>set('')}/>:<><Sign view={view} act={act} q={q} w={w}/><button type="button" className="link minor full" onClick={()=>set('refuse')}>{w.refuse}</button></>}</div>}</>
}
// Un nouveau code, demandé quand le premier date de plus d'une demi-heure. « then » : ce qui attendait.
export function CodeStep({mail,act,w,then,label}:{mail:string;act:Act;w:ClientWords;then?:()=>Promise<void>;label?:string}){
 const [code,type]=useState(''),[error,warn]=useState(''),[busy,wait]=useState(false),[note,tell]=useState('');
 async function submit(e:FormEvent){e.preventDefault();wait(true);warn('');const {problem}=await act({action:'enter',code:code.replace(/\D/g,'')});wait(false);if(problem){warn(problem);return}await then?.()}
 async function again(){wait(true);warn('');const {problem}=await act({action:'code'});wait(false);if(problem)warn(problem);else tell(w.sent(mail))}
 return <form className="form" onSubmit={submit}>{note&&<p className="info" role="status">{note}</p>}
  <label>{w.code}<input inputMode="numeric" required maxLength={11} pattern="[0-9 ]*" autoComplete="one-time-code" autoFocus value={code} onChange={e=>type(e.target.value)}/></label>
  {error&&<p className="errorblock" role="alert">{error}</p>}
  <button className="btn primary full" disabled={busy}>{label??w.enter}</button>{mail&&<button type="button" className="link full" disabled={busy} onClick={()=>void again()}>{w.again}</button>}</form>
}
function Sign({view,act,q,w}:{view:GuestView;act:Act|null;q:GuestQuote;w:ClientWords}){
 const [ink,draw]=useState(''),[name,setName]=useState(view.person.name),[early,ask]=useState(false),[error,warn]=useState(''),[busy,wait]=useState(false),[proving,prove]=useState(false);
 if(act&&!view.remote)return <p className="info">{w.noMail(view.company.name)}</p>;
 async function send(){
  if(!act)return;
  wait(true);warn('');const {problem,again}=await act({action:'sign',quote:q.id,rev:q.rev,signer:name.trim(),signature:ink,early});
  // Le code de tout à l'heure est trop vieux : un autre part, et la signature reprend après lui.
  if(again){const asked=await act({action:'code'});warn(asked.problem);prove(!asked.problem)}else{prove(false);warn(problem)}
  wait(false);
 }
 function submit(e:FormEvent){e.preventDefault();const problem=!ink||inkProblem(ink)?w.ink:'';if(problem){warn(w.ink+'\u00a0?');return}void send()}
 return <section className="card pad"><h2>{w.sign}</h2>
  {proving?<><p>{w.fresh}</p><p className="info" role="status">{w.sent(view.person.mail)}</p><CodeStep mail={view.person.mail} act={act!} w={w} label={w.confirm} then={send}/></>:
  <form className="form" onSubmit={submit}>
   <label>{w.signer}<input required maxLength={120} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label>
   <SignaturePad label={w.ink} ink={ink} draw={next=>{draw(next);warn('')}} words={w.inkWords}/>
   {q.housing&&<label className="check"><input type="checkbox" required/>{w.housing}</label>}
   {q.withdrawal&&<label className="check"><input type="checkbox" checked={early} onChange={e=>ask(e.target.checked)}/>{w.early}</label>}
   {error&&<p className="errorblock" role="alert">{error}</p>}
   <button className="btn primary full guest-order" disabled={!act||busy}>{w.order}</button><small>{w.proof}</small>
  </form>}</section>
}
export function Refuse({act,q,w,close}:{act:Act|null;q:Pick<Quote,'id'|'rev'>;w:ClientWords;close:()=>void}){
 const [why,say]=useState(''),[error,warn]=useState(''),[busy,wait]=useState(false);
 async function submit(e:FormEvent){e.preventDefault();if(!act)return;wait(true);const {problem}=await act({action:'refuse',quote:q.id,rev:q.rev,why:why.trim()});wait(false);warn(problem);if(!problem)close()}
 return <form className="card pad form" onSubmit={submit}><label>{w.why}<textarea rows={3} maxLength={500} value={why} onChange={e=>say(e.target.value)}/></label>{error&&<p className="errorblock" role="alert">{error}</p>}
  <div className="tools split"><button type="button" className="btn outline" onClick={close}>{w.keep}</button><button className="btn delete" disabled={!act||busy}>{w.refuseSure}</button></div></form>
}
// Les trois informations que demande la loi : qui, quel contrat, où envoyer l'accusé de réception. Puis un second bouton confirme.
export function Quit({person,act,q,w,close}:{person:{name:string;mail:string};act:Act|null;q:Quote;w:ClientWords;close:()=>void}){
 const [name,setName]=useState(q.signer||person.name),[mail,setMail]=useState(person.mail),[error,warn]=useState(''),[busy,wait]=useState(false);
 async function submit(e:FormEvent){e.preventDefault();if(!act)return;wait(true);const {problem}=await act({action:'withdraw',quote:q.id,name:name.trim(),mail:mail.trim()});wait(false);warn(problem);if(!problem)close()}
 return <form className="card pad form" onSubmit={submit}><h2>{w.quitTitle}</h2><p>{w.quitText(quoteNumber(q),told(q,w))}</p>
  <label>{w.signer}<input required maxLength={120} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label>
  <label>{w.quitMail}<input required type="email" maxLength={254} autoComplete="email" value={mail} onChange={e=>setMail(e.target.value)}/></label>{error&&<p className="errorblock" role="alert">{error}</p>}
  <div className="tools split"><button type="button" className="btn outline" onClick={close}>{w.keep}</button><button className="btn primary" disabled={!act||busy}>{w.quitSure}</button></div></form>
}
function Talk({view,act,w}:Shared){
 const [mode,set]=useState<'message'|'rdv'>('message'),[text,type]=useState(''),[wish,hope]=useState(''),[part,when]=useState<''|'am'|'pm'>(''),[error,warn]=useState(''),[note,tell]=useState(''),[busy,wait]=useState(false),{name}=view.company;
 async function submit(e:FormEvent){
  e.preventDefault();if(!act)return;
  wait(true);tell('');const {problem}=await act({action:'write',about:mode,text:text.trim(),...(mode==='rdv'&&{wish,part})});wait(false);warn(problem);
  if(!problem){type('');hope('');when('');set('message');tell(w.told)}
 }
 return <section className="card pad" aria-label={w.write(name)}><h2>{w.write(name)}</h2>
  {view.talks.length>0&&<ol className="talk">{view.talks.slice(-30).map(t=>{const mine=t.from==='client',head=w.abouts[t.about],more=w.wished(t.wish,t.part?w.parts[t.part].toLocaleLowerCase('fr-FR'):'');
   return <li key={t.id} className={mine?'mine':''}>{head&&<b>{head}</b>}{t.text&&<p>{t.about==='accord'||t.about==='retractation'?w.problem(t.text):t.text}</p>}{more&&<p>{more}</p>}<small>{(mine?w.you:name)+' · '+w.short(t.date)+' '+t.time}</small></li>})}</ol>}
  <div className="tabs"><button type="button" className={mode==='message'?'on':''} aria-pressed={mode==='message'} onClick={()=>set('message')}>{w.text}</button><button type="button" className={mode==='rdv'?'on':''} aria-pressed={mode==='rdv'} onClick={()=>set('rdv')}>{w.meet}</button></div>
  <form className="form" onSubmit={submit}>
   {mode==='rdv'&&<div className="pair"><label>{w.wish}<input type="date" lang="fr" min={view.day} max="2099-12-31" value={wish} onChange={e=>hope(e.target.value)}/></label>
    <label>{w.part}<select value={part} onChange={e=>when(e.target.value as ''|'am'|'pm')}>{(['','am','pm'] as const).map(p=><option key={p} value={p}>{w.parts[p]}</option>)}</select></label></div>}
   <label>{mode==='rdv'?w.need:w.text}<textarea rows={3} required maxLength={2000} value={text} onChange={e=>{type(e.target.value);warn('');tell('')}}/></label>
   {error&&<p className="errorblock" role="alert">{error}</p>}{note&&<p className="info ok" role="status">{note}</p>}
   <button className="btn primary full" disabled={!act||busy}>{mode==='rdv'?<><MessageSquareText/>{w.ask2}</>:<><Send/>{w.send}</>}</button>
  </form></section>
}
