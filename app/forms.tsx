'use client';
import {inkProblem} from './ink';
import {SignaturePad} from './SignaturePad';
import {useEffect,useEffectEvent,useLayoutEffect,useState,useRef,type FormEvent,type KeyboardEvent,type ReactNode} from 'react';
import {Check,ChevronDown,Trash2,Info} from 'lucide-react';
import {emptySources,overlaps,period} from './agenda';
import {similarClient} from './activity';
import {holding,origins} from './deals';
import {parisStart} from './paris';
import {ClientField,useClient} from './ClientField';
import {CrewField} from './CrewField';
import {EstateField} from './EstateField';
import {ThingField,useThing} from './ThingField';
import {isTongue,tongues} from './tongues';
import {validSiret} from './seller';
import {BranchSelect} from './BranchSelect';
import {PlaceOptions,useJob,useModules,useRole,useWork,Sheet} from './ui';
import {useNote} from './assist';
import {changed,finished,resumed,type Report as Kept,type Said} from './pocket';
import {priceText,lastWithdrawal} from './quotes';
import {stateNames} from './words';
import type {TopicId} from './helpTexts';
import {shortDate,type Store,type Expense,type Visit,type Person,type Place,type Entry,type Sector,plans,sectors,categories,conflict,parseMoney,pretty,euros,total,quoteNumber,readable} from './model';
import {Prechecks} from './Prechecks';
import {Suggest} from './OutsideView';

const stringValue=(data:FormData,k:string)=>String(data.get(k)||'').trim();
export const centsText=(amount:number)=>Number.isFinite(amount)?(Number.isInteger(amount)&&amount%100?(amount/100).toFixed(2):String(amount/100)).replace('.',','):'';
// « help » : l'explication du bouton, propre à chaque fiche.
export function Submit({row,help,label='Enregistrer',canRemove=false}:{row:Entry;help:TopicId;label?:string;canRemove?:boolean}){
 const {busy,show}=useWork(),{can}=useRole();
 if(!can(row.kind))return null;
 return <div className="tools footer">{canRemove&&row.rev>0&&can(row.kind,true)&&<button type="button" className="iconbtn danger" data-help="entry.remove" aria-label="Supprimer" onClick={()=>show({type:'remove',row})}><Trash2/></button>}<button type="submit" className="btn primary grow" data-help={help} disabled={busy}><Check/>{label}</button></div>
}
// Entrée passe à la case vide suivante : une fiche à moitié écrite ne s'enregistre pas toute seule.
export function nextField(e:KeyboardEvent<HTMLFormElement>){
 const from=e.target;
 if(e.key!=='Enter'||e.nativeEvent.isComposing||!(from instanceof HTMLInputElement))return;
 e.preventDefault();
 const fields=[...e.currentTarget.querySelectorAll<HTMLInputElement|HTMLTextAreaElement>('input:not([type=checkbox]),textarea')].filter(f=>f===from||!f.closest('details:not([open])'));
 const after=fields.includes(from)?fields.slice(fields.indexOf(from)+1):[];
 (after.find(f=>!f.value)??after[0])?.focus();
}
export function PersonForm({row}:{row:Person}){
 const {show,save,rows,company}=useWork(),job=useJob(),has=useModules(),estates=has('estates');
 const [phone,setPhone]=useState(row.phone),[email,setEmail]=useState(row.email),[plan,setPlan]=useState(row.plan),[sector,setSector]=useState<Sector|''>(row.sector??''),[error,warn]=useState(''),pro=plan==='Professionnel';
 const existing=similarClient(rows.people,row.id,phone,email);
 const submit=async(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault();const f=new FormData(e.currentTarget),siret=stringValue(f,'siret').replace(/\D/g,'');
  if(pro&&siret&&!validSiret(siret)){warn('Vérifie le SIRET\u00a0: quatorze chiffres. Tu peux aussi laisser la case vide.');return}
  const lang=stringValue(f,'lang'),p={...row,name:stringValue(f,'name'),phone:stringValue(f,'phone'),email:stringValue(f,'email'),plan,street:stringValue(f,'street'),city:stringValue(f,'city'),notes:stringValue(f,'notes'),
   ...(pro&&{siret:siret||undefined}),...(pro&&estates&&{sector:sector||undefined}),...(pro&&estates&&has('billing')&&{desk:stringValue(f,'desk')||undefined,ordered:f.has('ordered')||undefined}),
   // Sans langue choisie dans les réglages, celle qui était notée reste.
   ...(company.tongues.length>0&&{lang:isTongue(lang)?lang:undefined}),
   // Sans le module, ce qui était noté reste tel quel.
   ...(has('pipeline')&&{prospect:f.has('prospect'),quiet:f.has('quiet'),origin:stringValue(f,'origin'),tags:[...new Set(stringValue(f,'tags').split(',').map(t=>t.trim().slice(0,30)).filter(Boolean))].slice(0,12)})};
  if(await save(p))show({type:'contact',id:row.id})
 };
 return <Sheet title={row.rev?'Modifier le client':'Nouveau client'} back={row.rev?()=>show({type:'contact',id:row.id}):undefined}>
 <form onSubmit={submit} className="form">
 <label data-help="client.full">Nom ou raison sociale<input name="name" required maxLength={120} defaultValue={row.name} autoComplete="name" placeholder="Nom du client"/></label>
 <label data-help="client.plan">Type de client<select name="plan" value={plan} onChange={e=>setPlan(e.target.value as Person['plan'])}>{plans.map(p=><option key={p}>{p}</option>)}</select></label>
 <div className="pair contactfields"><label data-help="client.phone">Téléphone<input type="tel" maxLength={35} pattern="[0-9+ .\(\)\-]*" name="phone" value={phone} onChange={e=>setPhone(e.target.value)} autoComplete="tel"/></label><label data-help="client.mail">E-mail<input type="email" name="email" value={email} onChange={e=>setEmail(e.target.value)} maxLength={254} autoComplete="email"/></label></div>
 {existing&&<div className="warning" role="status" data-help="client.same">Ces coordonnées figurent aussi sur la fiche «&nbsp;{existing.name}&nbsp;». Vérifie qu’il s’agit bien d’un autre client.</div>}
 <label data-help="client.street">Adresse<input name="street" maxLength={180} defaultValue={row.street} autoComplete="street-address" placeholder="Numéro et rue"/></label>
 <label data-help="client.city">Code postal et ville<input name="city" maxLength={100} defaultValue={row.city} autoComplete="off"/></label>
 {company.tongues.length>0&&<label data-help="client.lang">Langue qu’il lit<select name="lang" defaultValue={row.lang??''}><option value="">Français</option>{company.tongues.map(t=><option key={t} value={t}>{tongues[t]}</option>)}</select></label>}
 {pro&&<label data-help="client.siret">Son SIRET<input name="siret" inputMode="numeric" maxLength={20} defaultValue={row.siret} autoComplete="off" placeholder="14 chiffres" onChange={()=>warn('')}/></label>}
 {pro&&estates&&<><label data-help="client.sector">Ce qu’il est<select name="sector" value={sector} onChange={e=>setSector(e.target.value as Sector|'')}><option value="">Une entreprise comme une autre</option>{Object.entries(sectors).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
  {sector==='public'&&has('billing')&&<label data-help="client.desk">Code de son service sur Chorus Pro<input name="desk" maxLength={100} defaultValue={row.desk} autoComplete="off"/></label>}
  {has('billing')&&<label className="check" data-help="client.ordered"><input type="checkbox" name="ordered" defaultChecked={!!row.ordered}/>Pas de facture sans son bon de commande</label>}</>}
 <label data-help="client.notes">Notes internes<textarea name="notes" defaultValue={row.notes} maxLength={1500} placeholder={job.notes}/></label>
 {has('pipeline')&&<details className="restore-list" data-help="client.follow" open={!row.rev&&!!row.prospect}><summary>Suivi commercial</summary><div className="form">
  <label className="check" data-help="client.prospect"><input type="checkbox" name="prospect" defaultChecked={row.prospect}/>Pas encore client</label>
  <label data-help="client.origin">D’où il vient<input name="origin" list="origins" maxLength={60} defaultValue={row.origin} autoComplete="off"/><datalist id="origins">{origins(rows).map(o=><option key={o} value={o}/>)}</datalist></label>
  <label data-help="client.tags">Étiquettes, séparées par une virgule<input name="tags" maxLength={200} defaultValue={row.tags?.join(', ')} autoComplete="off"/></label>
  <label className="check" data-help="client.quiet"><input type="checkbox" name="quiet" defaultChecked={row.quiet}/>Ne pas lui envoyer de relances</label></div></details>}
 {error&&<p className="errorblock" role="alert">{error}</p>}<Submit row={row} help="client.save" canRemove={!holding(rows,row.id)}/>
 </form></Sheet>
}
export function VisitForm({row,keepPrice=false}:{row:Visit;keepPrice?:boolean}){
 const {rows,show,selectDate,company,sources=emptySources()}=useWork(),{may,on}=useRole(),priced=may('books'),job=useJob();
 const [v,setV]=useState(row);
 const [err,setErr]=useState(''),[edit,setEdit]=useState<Record<string,string>>({});
 const isQuote=v.state==='devis',signed=rows.quotes.find(q=>q.id===v.quote);
 const services=on('rates')?company.services:[];
 const overlap=rows.visits.find(a=>conflict(a,v));
 const scheduled=v.state==='plan'||v.state==='actif';
 const range=period(v);
 const external=scheduled&&[...sources.apple,...sources.google].some(b=>overlaps(b,range));
 function update(next:Partial<Visit>){setV(prev=>({...prev,...next}));setErr('')}
 const client=useClient(v.clientId,clientId=>update({clientId}));
 const thing=useThing(v.clientId,v.device??'',id=>update({device:id||undefined}));
 const pro=client.who.plan==='Professionnel',strict=pro&&!!client.who.ordered;
 useNote({client:client.known?'known':client.creating?'new':'',reach:!!(client.who.phone||client.who.street||client.who.city),service:services.some(s=>s.id===v.service),priced:total(v)>0});
 // Un prix repris du catalogue remplace la saisie en cours. Les pièces ne changent pas.
 function reprice(next:Partial<Visit>){update(next);setEdit((prev):Record<string,string>=>prev.parts===undefined?{}:{parts:prev.parts})}
 const travelFor=(place:Place)=>place===v.place?v.travel:place==='onsite'?company.travel:0;
 function choose(id:string){
  const s=services.find(s=>s.id===id);
  reprice(s?{service:id,label:s.label,price:s.price??0,minutes:s.minutes,place:s.place,travel:travelFor(s.place)}:{service:'custom'})
 }
 function money(key:'price'|'travel'|'parts',label:string){
  return <label data-help={'job.'+key}>{label}<input required inputMode="decimal" maxLength={9} value={edit[key]??centsText(v[key])} onChange={e=>{setEdit({...edit,[key]:e.target.value});update({[key]:parseMoney(e.target.value)})}}/></label>
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(!Number.isFinite(parisStart(v))){setErr('Cette heure n’existe pas à Paris. Choisis une autre heure.');return}
  if(!Number.isFinite(total(v))){setErr('Renseigne des prix positifs avec au plus deux décimales.');return}
  if(isQuote&&!total(v)){setErr('Indique au moins un montant pour ce devis.');return}
  if(await client.store({...v,device:thing.thing?.id},thing.fresh&&thing.thing)){if(!isQuote)selectDate(v.date);show({type:'detail',id:v.id})}
 }
 return <Sheet title={row.rev?'Modifier la fiche':isQuote?'Nouveau devis':job.fresh} back={row.rev?()=>show({type:'detail',id:row.id}):undefined} wide begun={!row.rev&&!!row.work}>
 <form onSubmit={submit} onKeyDown={nextField} className="form">
  {keepPrice&&<div className="info"><Info/><span>Nouvelle fiche aux mêmes tarifs. Vérifie le créneau. Le rapport, la signature et le règlement restent sur l’original.</span></div>}
  {signed&&<div className="info"><Info/><span>{'Devis '+quoteNumber(signed)+' accepté\u00a0: '+priceText(signed)+'. Si le prix change, fais signer un nouveau devis à ton client.'}</span></div>}
  {signed?.withdrawal==='services'&&!signed.early&&v.state==='plan'&&v.date<=lastWithdrawal(signed)&&<p className="warning">{'Ton client peut changer d’avis jusqu’au '+pretty(lastWithdrawal(signed))+'. Choisis une date après ce jour, sauf pour une réparation urgente qu’il t’a demandée.'}</p>}
  <ClientField client={client} locked={!!v.quote}/>
  <ThingField thing={thing} help="job.device"/>
  {services.length>0&&!v.quote&&<label data-help="job.service">Prestation<select value={services.some(s=>s.id===v.service)?v.service:'custom'} onChange={e=>choose(e.target.value)}><option value="custom">Prestation libre</option>
  {services.map(s=><option key={s.id} value={s.id}>{s.label+(s.price===null||!priced?'':' · '+euros(s.price))}</option>)}</select></label>}
  <label data-help="job.label">Intitulé<input required maxLength={120} value={v.label} onChange={e=>update({label:e.target.value})}/></label>
  <div className="pair"><label data-help="job.state">Statut<select value={v.state} onChange={e=>update({state:e.target.value as Visit['state']})}>{Object.entries(stateNames(company.trade)).filter(([k])=>k!=='devis'||isQuote).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
  <label data-help="job.place">Lieu<select value={v.place} onChange={e=>{const place=e.target.value as Place;reprice({place,travel:travelFor(place)})}}><PlaceOptions/></select></label></div>
  <div className="pair dates"><label data-help="job.date">{isQuote?'Date prévue':'Date'}<input type="date" lang="fr" required min="2000-01-01" max="2099-12-31" value={v.date} onChange={e=>update({date:e.target.value})}/></label><label data-help="job.time">Heure<input type="time" required value={v.time} onChange={e=>update({time:e.target.value})}/></label></div>
  <label data-help="job.minutes">Durée en minutes<input type="number" required min="5" max="1440" inputMode="numeric" value={v.minutes||''} onChange={e=>update({minutes:Number(e.target.value)})}/></label>
  <Prechecks v={v}/>
  {external&&<p className="warning" data-help="job.overlap">Une plage occupée importée chevauche ce créneau. Vérifie tes agendas.</p>}
  {overlap&&<p className="warning" data-help="job.overlap">Créneau déjà occupé à {overlap.time} · {overlap.label} ({readable(overlap.minutes)}). Vérifie les heures avant d’enregistrer.</p>}
  {(v.place==='onsite'||pro)&&!isQuote&&<details className="fold" open={!!(row.site||row.po||strict)}><summary data-help="job.fold"><span className="grow">{pro?'Autre adresse, bon de commande':'Autre adresse'}<small>{[v.site?.split('\n')[0],v.po&&'commande '+v.po].filter(Boolean).join(' · ')}</small></span><ChevronDown size={18}/></summary><div className="form">
   {v.place==='onsite'&&<EstateField client={v.clientId} estate={v.estate} site={v.site??''} known={signed?.address} set={({estate,site})=>update({estate,site:site||undefined})} help="job.site"/>}
   {pro&&<label data-help="job.po">Numéro de son bon de commande<input maxLength={50} value={v.po??''} autoComplete="off" onChange={e=>update({po:e.target.value||undefined})}/>{strict&&!v.po&&<small>Ce client le demande sur chaque facture.</small>}</label>}</div></details>}
  <CrewField who={v.who??[]} set={who=>update({who})} date={scheduled?v.date:''} help="job.who"/>
  <BranchSelect value={v.branch??''} set={branch=>update({branch})} help="job.branch"/>
  {priced&&<section className="pricebox">
    <div className="prices">{money('price','Service (€)')}{v.place==='onsite'&&money('travel','Trajet (€)')}{money('parts',job.parts+' (€)')}</div>
    <div className="billtotal" data-help="job.total"><span>{signed?.reverse?'Total HT':'Total TTC'}</span><b>{Number.isFinite(total(v))?euros(total(v)):'—'}</b></div>
  </section>}
  <label data-help="job.work">{isQuote?'Précisions':'Compte rendu'}<textarea value={v.work} onChange={e=>update({work:e.target.value})} placeholder="Détails visibles sur le document client" maxLength={3000}/></label>
  {err&&<p className="errorblock" role="alert">{err}</p>}<Submit row={row} help="visit.save" label={isQuote?'Enregistrer le devis':'Enregistrer '+job.the}/>
 </form></Sheet>
}
// Les travaux les plus récents, et celui déjà choisi même s'il est ancien.
export const recentJobs=(rows:Store,chosen='')=>rows.visits.filter((v,i,all)=>v.id===chosen||v.state!=='annule'&&v.state!=='devis'&&i>=all.length-80).reverse();
export function ExpenseForm({row}:{row:Expense}){
 const {save,show,day,rows,book}=useWork(),has=useModules(),{can}=useRole(),taxed=book?.issuer?.tax==='tva';
 const [err,setErr]=useState('');
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget),amount=parseMoney(stringValue(f,'amount'));
  if(!Number.isFinite(amount)||amount<=0){setErr('Indique une dépense supérieure à zéro.');return}
  // Une case absente de l'écran garde ce qui était noté.
  const tax=f.has('tax')?stringValue(f,'tax')?parseMoney(stringValue(f,'tax')):0:row.tax,visitId=f.has('visit')?stringValue(f,'visit'):row.visitId;
  if(tax!==undefined&&!(tax>=0&&tax<amount)){setErr('La TVA est plus petite que le montant payé.');return}
  if(await save({...row,label:stringValue(f,'label'),category:stringValue(f,'category') as Expense['category'],notes:stringValue(f,'notes'),amount,date:stringValue(f,'date'),...(tax!==undefined&&{tax}),...(visitId!==undefined&&{visitId})}))show(null)
 }
 return <Sheet title={!can('expense')?'Dépense':row.rev?'Modifier la dépense':'Nouvelle dépense'}><form onSubmit={submit} className="form"><fieldset className="plain" disabled={!can('expense')}>
 <label data-help="expense.label">Libellé<input name="label" required defaultValue={row.label} maxLength={120} placeholder="Ex. Achat de fournitures"/></label>
 <div className="pair"><label data-help="expense.amount">Montant (€)<input name="amount" required inputMode="decimal" placeholder="0,00" defaultValue={row.amount?centsText(row.amount):''}/></label>
 <label data-help="expense.date">Date<input type="date" name="date" required min="2000-01-01" max={day} defaultValue={row.date}/></label></div>
 <label data-help="expense.category">Catégorie<select name="category" defaultValue={row.category}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
 {taxed&&has('profit')&&<label data-help="expense.tax">Dont TVA (€)<input name="tax" inputMode="decimal" placeholder="0,00" defaultValue={row.tax?centsText(row.tax):''}/></label>}
 {has('profit')&&<label data-help="expense.visit">Pour quel travail<select name="visit" defaultValue={row.visitId??''}><option value="">Aucun en particulier</option>{recentJobs(rows,row.visitId).map(v=><option key={v.id} value={v.id}>{shortDate(v.date)+' · '+v.label}</option>)}</select></label>}
 <label data-help="expense.notes">Notes<textarea name="notes" defaultValue={row.notes} maxLength={500}/></label></fieldset>{err&&<p className="errorblock" role="alert">{err}</p>}
 <Submit row={row} help="expense.save" canRemove/></form></Sheet>
}
export {inkProblem};
export {SignaturePad};
// Le compte rendu d'un travail, dans l'application comme sans réseau. « blank » : ce qu'il montre quand rien n'est commencé. « begun » : le brouillon à reprendre, pour la fiche « rev ».
// « keep » reçoit ce qui est écrit, ou rien, quand la page passe en arrière-plan. « done » renvoie le problème à afficher, s'il y en a un.
// « back » : le bouton « Retour » de l'écran sans réseau. Quelle que soit la façon de le quitter, ce qui est commencé y reste gardé.
// « aid » : l'assistant d'écriture, là où l'application répond. Il lit la case et la remplit.
export function ReportForm({blank,begun,rev,top,keep,done,back,aid=false,children}:{blank:Said;begun?:Kept;rev:number;top:ReactNode;keep:(said:Said|null)=>void;done:(said:Said)=>string|Promise<void>;back?:()=>void;aid?:boolean;children:ReactNode}){
 const [start]=useState<Said>(()=>begun?resumed(begun,rev):blank),[unsigned]=useState(()=>!!begun?.signature&&begun.rev!==rev);
 const form=useRef<HTMLFormElement>(null),sending=useRef(false),[ink,draw]=useState(start.signature),[error,setError]=useState('');
 const read=()=>{const f=new FormData(form.current!);return {work:stringValue(f,'work'),signer:stringValue(f,'signer'),signature:ink}};
 // Un compte rendu terminé qui part ne redevient pas un brouillon.
 const store=useEffectEvent(()=>{if(form.current&&!sending.current){const said=read();keep(changed(blank,said)?said:null)}});
 // Un appel, un téléphone qui se verrouille : c'est le dernier moment sûr avant une fermeture.
 useEffect(()=>{const hidden=()=>{if(document.hidden)store()};document.addEventListener('visibilitychange',hidden);return ()=>document.removeEventListener('visibilitychange',hidden)},[]);
 const leaving=useEffectEvent(()=>{if(back)store()});
 useLayoutEffect(()=>()=>leaving(),[]);
 async function submit(e:FormEvent){
  e.preventDefault();
  const problem=inkProblem(ink);setError(problem);
  if(problem)return;
  sending.current=true;setError(await done(read())||'');sending.current=false;
 }
 return <form ref={form} onSubmit={submit} className="form">
 {top}
 {unsigned&&<div className="warning" role="status">La fiche a changé depuis que ton client a signé. Sa signature est enlevée&nbsp;: fais-le signer de nouveau si tu veux.</div>}
 <label data-help="report.work">Travail réalisé<textarea name="work" required maxLength={3000} defaultValue={start.work} placeholder="Diagnostic, actions et résultat…" rows={4}/></label>
 {aid&&<Suggest task="rapport" facts={()=>read().work} use={text=>{const box=form.current!.elements.namedItem('work') as HTMLTextAreaElement;box.value=text;box.focus()}}/>}
 <label data-help="report.signer">Nom du signataire<input name="signer" maxLength={120} required={!!ink} defaultValue={start.signer}/></label>
 <SignaturePad label="Signature du client · facultative" help="report.sign" ink={ink} draw={next=>{draw(next);setError('')}}/>
 <small>Une signature fige le rapport dans cette fiche.</small>
 {error&&<p className="errorblock" role="alert">{error}</p>}
 {back?<div className="tools footer"><button type="button" className="btn outline" data-help="pocket.back" onClick={back}>Retour</button>{children}</div>:children}</form>
}
export function Report({row}:{row:Visit}){
 const {show,save,getPerson,pocket}=useWork(),{may}=useRole(),job=useJob();
 const back=()=>show({type:'detail',id:row.id});
 // Ce qu'il avait commencé à écrire sur cet appareil revient. L'entraînement et une fenêtre seule n'ont rien à reprendre.
 const blank={work:row.work,signer:getPerson(row.clientId)?.name??'',signature:''},begun=pocket?.reports.find(r=>r.id===row.id);
 return <Sheet title="Compte rendu" back={back}>
 <ReportForm blank={blank} begun={begun} rev={row.rev} top={<div className="billtotal"><span>{row.label}</span>{may('books')&&<b>{euros(total(row))}</b>}</div>}
  aid keep={said=>pocket?.draft(row,said)} done={async said=>{if(await (pocket?pocket.finish(row,said):save(finished(row,said))))back()}}>
  <Submit row={row} help="report.save" label={row.state==='fini'?'Enregistrer le rapport':'Terminer '+job.the}/>
 </ReportForm></Sheet>
}
