'use client';
import {useCallback,useEffect,useState} from 'react';
import {Check,ChevronRight,Download,ExternalLink,FileText,FolderOpen,Mail,Plus,Scale,Send,Share2} from 'lucide-react';
import {Compose} from './Compose';
import {chasesOf,claimOf,delays,disputable,disputeFor,nearest,noticeText,passText,timeline,type Claim,type Delay,type Dispute,type Fact} from './dispute';
import {dossierName,gather} from './dossier';
import {emptyBook} from './invoicing';
import {disputeStates,newRow} from './kinds';
import {euros,pretty,shortDate,type Person,type Visit} from './model';
import {LetterNews,Registered} from './OutsideView';
import {PDFButtons} from './paper';
import {latest,semesterName} from './penalties';
import {useFiling} from './PapersView';
import {useShown} from './PhotosView';
import {NewButton,RecordLine} from './Records';
import {ownerOf} from './seller';
import {cityOf} from './site';
import {Empty,Long,Notice,Sheet,useIssuer,useJob,useLock,useLogo,useModules,useMoney,useRole,useWork,type Message} from './ui';

// Les litiges : les dossiers ouverts, les factures en retard, et à qui s'adresser. Arwetowa réunit des preuves et propose un courrier type, jamais un avis.
const directory='https://www.justice.fr/annuaires',percent=(rate:number)=>(rate/100).toFixed(2).replace('.',',')+'\u00a0%';
export function DisputesPanel(){
 const {rows,book=emptyBook(),day,show,getPerson,company}=useWork(),has=useModules(),{can}=useRole(),all=[...rows.more.dispute].sort((a,b)=>b.date.localeCompare(a.date)),open=all.filter(d=>d.state!=='fini'),past=all.filter(d=>d.state==='fini'),late=can('dispute')?disputable(rows,book,day):[];
 const line=(d:Dispute)=>{const claim=claimOf(rows,book,d,day);return <RecordLine key={d.id} row={d} client sub={[rows.visits.find(v=>v.id===d.visitId)?.label,disputeStates[d.state]].filter(Boolean).join(' · ')} end={claim?euros(claim.all):undefined}/>};
 return <div className="board"><section className="card pad"><div className="section-title"><h2>Litiges en cours <span className="count">{open.length}</span></h2></div>
   {open.map(line)}{!open.length&&<Empty title="Aucun litige en cours" icon={Scale}>{'Un client conteste ou ne paie pas\u00a0? Ouvre un dossier depuis la fiche du travail'+(has('billing')?', ou depuis une facture en retard.':'.')}</Empty>}
   {past.length>0&&<details className="fold"><summary data-help="disputes.past"><span className="grow">Litiges réglés<small>{past.length}</small></span></summary>{past.map(line)}</details>}</section>
  {late.length>0&&<section className="card pad"><div className="section-title"><h2>Factures en retard <span className="count">{late.length}</span></h2></div>
   <Long items={late}>{x=><button key={x.visit.id} className="clientline" data-help="dispute.new" onClick={()=>show({type:'record',row:newRow('dispute',{clientId:x.visit.clientId,visitId:x.visit.id,date:day})})}><span className="tile"><FileText/></span><span className="grow"><b>{getPerson(x.visit.clientId)?.name??'Client'}</b><small>{x.visit.label+' · '+x.late+(x.late>1?' jours de retard':' jour de retard')}</small></span><strong>{euros(x.owed)}</strong><ChevronRight size={17}/></button>}</Long></section>}
  <section className="card pad"><div className="section-title"><h2>À qui s’adresser</h2><NewButton kind="counsel" second row={()=>newRow('counsel')}/></div>
   {nearest(rows.more.counsel,company.address).map(c=><RecordLine key={c.id} row={c}/>)}
   {!rows.more.counsel.length&&<p className="hint">Ajoute l’avocat ou le commissaire de justice que tu connais. Le plus proche de chez toi sera en tête.</p>}
   <a className="btn outline full" data-help="counsel.directory" href={directory} target="_blank" rel="noopener noreferrer"><ExternalLink/>Annuaires officiels de la justice</a>
   <p className="hint">Un conciliateur de justice est gratuit. Pour un conseil, vois un avocat&nbsp;: Arwetowa réunit tes preuves, il ne dit pas le droit.</p></section></div>
}
// Sur la fiche d'un travail terminé.
export function JobDispute({v}:{v:Visit}){
 const {rows,day,show}=useWork(),{can}=useRole(),money=useMoney(),known=disputeFor(rows,v.id);
 if(known)return <button className="btn outline" data-help="dispute.open" onClick={()=>show({type:'card',kind:'dispute',id:known.id})}><Scale/>{'Litige\u00a0: '+disputeStates[known.state].toLowerCase()}</button>;
 // Même sans facture : un client conteste parfois avant.
 return can('dispute')&&money(v).owed>0?<button className="link minor" data-help="dispute.new" onClick={()=>show({type:'record',row:newRow('dispute',{clientId:v.clientId,visitId:v.id,date:day})})}><Scale size={16}/>Il conteste ou ne paie pas</button>:null
}
function Due({claim,day}:{claim:Claim;day:string}){
 const {owed,late,business,all}=claim;
 return <section data-help="dispute.due"><div className="bill"><div><span>Reste à payer</span><b>{euros(owed)}</b></div>{late.interest>0&&<div><span>{business?'Pénalités de retard':'Intérêts légaux'}</span><b>{euros(late.interest)}</b></div>}{late.fixed>0&&<div><span>Indemnité de recouvrement</span><b>{euros(late.fixed)}</b></div>}<div className="billtotal"><span>{'Total au '+shortDate(day)}</span><b>{euros(all)}</b></div></div>
  {late.parts.length>0&&<details className="fold"><summary data-help="dispute.count"><span className="grow">Voir le calcul<small>Taux officiels, semestre par semestre</small></span></summary><ul className="plain-list">{late.parts.map(p=><li key={p.from}>{'Du '+shortDate(p.from)+' au '+shortDate(p.to)+'\u00a0: '+p.days+(p.days>1?' jours':' jour')+' à '+percent(p.rate)+' sur '+euros(p.base)+', soit '+euros(p.amount)}</li>)}</ul></details>}
  {!business&&!late.parts.length&&<p className="hint">Un particulier ne doit que l’intérêt légal, et seulement après avoir reçu la mise en demeure. Note sa date de réception.</p>}
  {late.missing.length>0&&<p className="warning">{'Pas encore de taux pour\u00a0: '+late.missing.map(semesterName).join(', ')+'. Le calcul s’arrête au '+pretty(latest())+'.'}</p>}</section>
}
export function DisputeSection({row:d}:{row:Dispute}){
 const {rows,book=emptyBook(),day,company,show,save,busy}=useWork(),{can}=useRole(),photos=useShown(),v=rows.visits.find(x=>x.id===d.visitId),claim=claimOf(rows,book,d,day),facts=timeline({rows,book,photos,company,dispute:d}),edits=can('dispute');
 if(!v)return <p className="warning">Le travail de ce litige n’existe plus.</p>;
 return <><button className="clientline" data-help="job.line" onClick={()=>show({type:'detail',id:v.id})}><span className="tile"><FileText/></span><span className="grow"><b>{v.label}</b><small>{pretty(v.date)}</small></span><ChevronRight size={17}/></button>
  {claim?<Due claim={claim} day={day}/>:<p className="info">Aucune facture en cours pour ce travail. Sans elle, rien ne peut être réclamé&nbsp;: émets-la d’abord.</p>}
  {edits&&<LetterNews d={d}/>}
  <div className="stack">{edits&&claim&&claim.owed>0&&<button className={'btn '+(d.sent?'outline':'primary')} data-help="dispute.notice" onClick={()=>show({type:'notice',id:d.id})}><Mail/>Mise en demeure</button>}
   <button className={'btn '+(d.sent?'primary':'outline')} data-help="dispute.file" onClick={()=>show({type:'dossier',id:d.id})}><FolderOpen/>Exporter le dossier en PDF</button>
   {edits&&d.state!=='fini'&&<button className="link minor" data-help="dispute.done" disabled={busy} onClick={()=>void save({...d,state:'fini'})}><Check size={16}/>C’est réglé</button>}</div>
  <h3>Ce qui s’est passé</h3><ol className="facts" data-help="dispute.facts">{facts.map((f,i)=><FactLine key={i} f={f} drop={edits&&(f.kind==='talk'||f.kind==='photo')&&f.ids.length?()=>void save({...d,skip:[...d.skip,...f.ids]}):undefined} busy={busy}/>)}</ol>
  {d.skip.length>0&&<p className="hint">{(d.skip.length>1?d.skip.length+' éléments écartés du dossier. ':'Un élément écarté du dossier. ')}{edits&&<button className="link" data-help="dispute.back" disabled={busy} onClick={()=>void save({...d,skip:[]})}>Tout remettre</button>}</p>}</>
}
const FactLine=({f,drop,busy}:{f:Fact;drop?:()=>void;busy:boolean})=><li><time>{shortDate(f.day)+(f.time?', '+f.time:'')}</time><b>{f.title}</b>{f.text&&<p>{f.text}</p>}{drop&&<button type="button" className="link" data-help="dispute.skip" disabled={busy} aria-label={'Écarter du dossier\u00a0: '+f.title+', '+shortDate(f.day)} onClick={drop}>Écarter</button>}</li>;

// La mise en demeure : un courrier type à relire, puis à imprimer, signer et envoyer en recommandé.
export function NoticeSheet({id}:{id:string}){
 const {rows,book=emptyBook(),day,company,show,save,busy,getPerson}=useWork(),issuer=useIssuer(),d=rows.more.dispute.find(x=>x.id===id),claim=d?claimOf(rows,book,d,day):null,p=getPerson(d?.clientId??'');
 if(!d||!p||!claim||!claim.owed||!issuer)return <Sheet title="Mise en demeure"><p className="info">{!issuer&&d?'Remplis d’abord tes informations légales\u00a0: elles sont écrites sur la lettre.':'Il n’y a rien à réclamer pour ce travail.'}</p>{!issuer&&d&&<button className="btn primary full" data-help="issuer.open" onClick={()=>show({type:'issuer',next:{type:'notice',id}})}>Les remplir</button>}</Sheet>;
 return <Letter key={id} d={d} person={p} claim={claim} back={()=>show({type:'card',kind:'dispute',id})} lines={[p.street,p.city].filter(Boolean)} name={p.name} issuer={issuer} company={company} day={day} chased={chasesOf(rows,claim)} busy={busy}
  sent={async()=>{const row=await save({...d,state:d.state==='ouvert'?'lettre':d.state,sent:day});if(row)show({type:'record',row:row as Dispute})}}/>
}
type LetterProps={d:Dispute;person:Person;claim:Claim;back:()=>void;lines:string[];name:string;issuer:NonNullable<ReturnType<typeof useIssuer>>;company:ReturnType<typeof useWork>['company'];day:string;chased:string[];busy:boolean;sent:()=>Promise<void>};
function Letter({d,person,claim,back,lines,name,issuer,company,day,chased,busy,sent}:LetterProps){
 const write=(delay:Delay)=>noticeText({claim,issuer,company,delay,day,chased}),[delay,wait]=useState<Delay>(15),[body,type]=useState(()=>write(15).body),[ready,fix]=useState(''),logo=useLogo(company.logo),{subject}=write(delay);
 const content=JSON.stringify([ready,subject,name,lines,ownerOf(company,issuer),logo,day,cityOf(issuer.address)]);
 const build=useCallback(async()=>{const [text,subject,name,lines,owner,logo,day,city]=JSON.parse(content);return (await import('./disputePdf')).makeNoticePDF({subject,body:text,owner:{...owner,logo:logo||undefined},client:{name,lines},day,city})},[content]);
 return <Sheet title="Mise en demeure" back={back} wide><div className="form" data-draft="">
  <p className="hint">Un courrier type. Relis-le, corrige-le, puis imprime-le, signe-le et envoie-le en recommandé avec avis de réception.</p>
  {!lines.length&&<p className="warning">L’adresse de ton client manque sur sa fiche. Sans elle, la lettre ne peut pas partir.</p>}
  <label data-help="notice.delay">Délai pour payer<select value={delay} onChange={e=>{const next=Number(e.target.value) as Delay;wait(next);type(write(next).body);fix('')}}>{Object.entries(delays).map(([n,text])=><option key={n} value={n}>{text}</option>)}</select><small>Changer le délai remet le texte de départ.</small></label>
  <label data-help="notice.body">Texte de la lettre<textarea rows={18} maxLength={5000} value={body} onChange={e=>{type(e.target.value);fix('')}}/></label>
  {ready===body&&ready?<PDFButtons name="Mise-en-demeure" title={subject} build={build} print={false}/>:<button type="button" className="btn primary full" data-help="notice.make" disabled={!body.trim()} onClick={()=>fix(body)}><FileText/>Préparer la lettre</button>}
  {ready===body&&!!ready&&<Registered d={d} p={person} build={build}/>}
  {!!ready&&<button type="button" className="btn outline full" data-help="notice.sent" disabled={busy} onClick={()=>void sent()}><Send/>C’est envoyé, noter le numéro</button>}
  <small>Si la somme est importante ou contestée, fais relire la lettre par un avocat.</small></div></Sheet>
}
// Le dossier complet : il se fabrique sur l'appareil, se télécharge, ou se transmet avec un lien.
type Built={url:string;file:File;lost:string[]};
export function DossierSheet({id,ready=null}:{id:string;ready?:{token:string}|null}){
 const {rows,book=emptyBook(),day,company,logos={},show,save,act,photos,getPerson,busy}=useWork(),has=useModules(),lock=useLock('papers'),issuer=useIssuer(),filing=useFiling(),{can}=useRole(),job=useJob(),sent=photos?.list??[];
 const d=rows.more.dispute.find(x=>x.id===id),v=rows.visits.find(x=>x.id===d?.visitId),p=getPerson(d?.clientId??'');
 const [step,tell]=useState(''),[built,set]=useState<Built|null>(null),[to,pick]=useState(d?.counselId??''),[token,link]=useState(ready?.token??''),[info,say]=useState<Message|null>(null);
 useEffect(()=>()=>{if(built)URL.revokeObjectURL(built.url)},[built]);
 if(!d||!v||!p)return <Sheet title="Dossier indisponible">Actualise les données.</Sheet>;
 const contacts=nearest(rows.more.counsel,company.address),one=contacts.find(c=>c.id===to),name=dossierName(v),open=!!photos&&has('papers')&&!lock&&can('doc');
 async function build(){
  say(null);
  try{const {bytes,lost}=await gather({rows,book,photos:sent,company,dispute:d!,visit:v!,person:p!,issuer,logos,day,tell}),file=new File([new Uint8Array(bytes)],name.replace(/[\\/:*?"<>|]+/g,' ')+'.pdf',{type:'application/pdf'});set({url:URL.createObjectURL(file),file,lost})}
  catch{say({text:'Le dossier n’a pas pu être fabriqué. Vérifie ta connexion, puis recommence.',error:true})}
  tell('');
 }
 // Rangé avec les documents du client, sans lui être montré, puis transmis avec un lien pour ce fichier seul.
 async function send(){
  say(null);tell('Envoi du dossier…');
  const {row,problem:trouble}=await filing(newRow('doc',{label:name,cat:'dossier',clientId:d!.clientId,visitId:v!.id}),built!.file);
  if(!row||trouble){tell('');say(trouble?{text:trouble,error:true}:null);return}
  const {data,problem}=await act<{token:string}>('/api/share',{action:'make',doc:row.id},'token');tell('');
  if(data)link(data.token);else if(problem)say({text:problem,error:true});
 }
 const back=()=>show({type:'card',kind:'dispute',id}),noted=async()=>{if(await save({...d,state:'transmis',passed:day,counselId:to}))back()},message=(link:string)=>passText(company,v,link);
 const compose=(link:string)=><><Compose key={to+link} person={one?{id:one.id,phone:one.phone,email:one.mail}:undefined} {...message(link)}/>{can('dispute')&&<button type="button" className="btn outline full" data-help="dossier.passed" disabled={busy} onClick={()=>void noted()}><Check/>C’est transmis, le noter</button>}</>;
 const chooser=contacts.length>0&&<label data-help="dossier.to">À qui<select value={to} onChange={e=>pick(e.target.value)}><option value="">Quelqu’un d’autre</option>{contacts.map(c=><option key={c.id} value={c.id}>{c.label+(c.dept?' ('+c.dept+')':'')}</option>)}</select></label>;
 if(token)return <Sheet title="Le lien est prêt" back={back}><div className="form">{chooser}<p className="info">Ce lien ne donne que ce dossier, pendant trente jours. Tu peux le couper depuis le document, sur la fiche de ton client.</p></div>{compose((typeof location==='undefined'?'':location.origin)+'/document#'+token)}</Sheet>;
 return <Sheet title="Dossier de litige" back={back}><h2>{v.label}</h2>
  <p>Un seul PDF&nbsp;: le décompte, la suite des faits, les photos, puis le devis, la facture et les documents {job.of}, numérotés.</p>
  <ul className="plain-list"><li>Chaque accord y a son jour, son heure, son appareil et son adresse internet.</li><li>Relis la suite des faits avant, et écarte ce qui ne parle pas de ce litige.</li></ul>
  {!built&&<button className="btn primary full" data-help="dossier.make" disabled={!!step} onClick={()=>void build()}><FolderOpen/>Préparer le dossier</button>}
  {step&&<p role="status">{step}</p>}<Notice message={info}/>
  {built&&<><div className="stack"><a className="btn primary full" data-help="pdf.download" href={built.url} download={built.file.name}><Download/>Télécharger le dossier</a>
    {typeof navigator!=='undefined'&&!!navigator.canShare?.({files:[built.file]})&&<button type="button" className="btn outline full" data-help="pdf.share" onClick={()=>void navigator.share({files:[built.file],title:name}).catch(()=>{})}><Share2/>Partager le dossier</button>}</div>
   {built.lost.length>0&&<p className="warning" role="status">{'Il manque au dossier\u00a0: '+built.lost.join(', ')+'.'}</p>}
   <h3>Le transmettre</h3><div className="form">{chooser}</div>
   {open?<button className="btn outline full" data-help="dossier.send" disabled={!!step||busy} onClick={()=>void send()}><Send/>Préparer un lien pour le transmettre</button>:compose('')}</>}
  {!rows.more.counsel.length&&<p className="hint"><button className="link" data-help="counsel.new" onClick={()=>show({type:'record',row:newRow('counsel')})}><Plus size={16}/>Ajouter un avocat ou un commissaire de justice</button></p>}</Sheet>
}
