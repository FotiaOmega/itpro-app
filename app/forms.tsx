'use client';
import {useState,useRef,type Dispatch,type FormEvent,type PointerEvent,type SetStateAction} from 'react';
import {Check,Trash2,Plus,Info,Undo2,PenLine} from 'lucide-react';
import {emptySources,overlaps,period} from './agenda';
import {similarClient} from './activity';
import {parisStart} from './paris';
import {PlaceOptions,useJob,useModules,useWork,Sheet,type Panel} from './ui';
import {lastWithdrawal,quoteTotal} from './quotes';
import {stateNames} from './words';
import {type Expense,type Visit,type Quote,type Person,type Place,type Entry,plans,categories,modes,newPerson,conflict,parseMoney,pretty,euros,total,quoteNumber,readable} from './model';

const stringValue=(data:FormData,k:string)=>String(data.get(k)||'').trim();
export const centsText=(amount:number)=>Number.isFinite(amount)?String(amount/100).replace('.',','):'';
export function Submit({row,label='Enregistrer',canRemove=false}:{row:Entry;label?:string;canRemove?:boolean}){
 const {busy,show}=useWork();
 return <div className="tools footer">{canRemove&&row.rev>0&&<button type="button" className="iconbtn danger" aria-label="Supprimer" onClick={()=>show({type:'remove',row})}><Trash2/></button>}<button type="submit" className="btn primary grow" disabled={busy}><Check/>{label}</button></div>
}
export function PersonForm({row,back}:{row:Person;back?:Visit|Quote}){
 const {show,save,rows}=useWork(),job=useJob();
 const [phone,setPhone]=useState(row.phone),[email,setEmail]=useState(row.email);
 const existing=similarClient(rows.people,row.id,phone,email);
 // Le devis ou la fiche en cours reprend là où il s'était arrêté.
 const again=(clientId:string):Panel|null=>!back?null:back.kind==='quote'?{type:'estimate',row:{...back,clientId}}:{type:'visit',row:{...back,clientId}};
 const cancel=()=>show(row.rev?{type:'contact',id:row.id}:again(back?.clientId??''));
 const submit=async(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault();const f=new FormData(e.currentTarget);
  const p={...row,name:stringValue(f,'name'),phone:stringValue(f,'phone'),email:stringValue(f,'email'),plan:stringValue(f,'plan') as Person['plan'],street:stringValue(f,'street'),city:stringValue(f,'city'),notes:stringValue(f,'notes')};
  if(await save(p))show(again(row.id)??{type:'contact',id:row.id})
 };
 return <Sheet title={row.rev?'Modifier le client':'Nouveau client'} back={back||row.rev?cancel:undefined}>
 <form onSubmit={submit} className="form">
 <label>Nom ou raison sociale<input name="name" required maxLength={120} defaultValue={row.name} autoComplete="name" placeholder="Nom du client"/></label>
 <label>Type de client<select name="plan" defaultValue={row.plan}>{plans.map(p=><option key={p}>{p}</option>)}</select></label>
 <div className="pair contactfields"><label>Téléphone<input type="tel" maxLength={35} pattern="[0-9+ .\(\)\-]*" name="phone" value={phone} onChange={e=>setPhone(e.target.value)} autoComplete="tel"/></label><label>E-mail<input type="email" name="email" value={email} onChange={e=>setEmail(e.target.value)} maxLength={254} autoComplete="email"/></label></div>
 {existing&&<div className="warning" role="status">Ces coordonnées figurent aussi sur la fiche « {existing.name} ». Vérifie qu’il s’agit bien d’un autre client.</div>}
 <label>Adresse<input name="street" maxLength={180} defaultValue={row.street} autoComplete="street-address" placeholder="Numéro et rue"/></label>
 <label>Code postal et ville<input name="city" maxLength={100} defaultValue={row.city} autoComplete="off"/></label>
 <label>Notes internes<textarea name="notes" defaultValue={row.notes} maxLength={1500} placeholder={job.notes}/></label>
 <Submit row={row} canRemove={![...rows.visits,...rows.quotes,...rows.tasks,...rows.devices].some(v=>v.clientId===row.id)} label={back?'Reprendre '+(back.kind==='quote'?'le devis':job.the):'Enregistrer'}/>
 </form></Sheet>
}
export function VisitForm({row,keepPrice=false}:{row:Visit;keepPrice?:boolean}){
 const {getPerson,rows,show,save,selectDate,company,sources=emptySources()}=useWork(),has=useModules(),job=useJob();
 const [v,setV]=useState(row);
 const [err,setErr]=useState(''),[edit,setEdit]=useState<Record<string,string>>({});
 const p=getPerson(v.clientId),isQuote=v.state==='devis',signed=rows.quotes.find(q=>q.id===v.quote);
 const services=has('rates')?company.services:[];
 const overlap=rows.visits.find(a=>conflict(a,v));
 const scheduled=v.state==='plan'||v.state==='actif';
 const range=period(v);
 const external=scheduled&&[...sources.apple,...sources.google].some(b=>overlaps(b,range));
 function update(next:Partial<Visit>){setV(prev=>({...prev,...next}));setErr('')}
 // Un prix repris du catalogue remplace la saisie en cours. Les pièces ne changent pas.
 function reprice(next:Partial<Visit>){update(next);setEdit((prev):Record<string,string>=>prev.parts===undefined?{}:{parts:prev.parts})}
 const travelFor=(place:Place)=>place===v.place?v.travel:place==='onsite'?company.travel:0;
 function choose(id:string){
  const s=services.find(s=>s.id===id);
  reprice(s?{service:id,label:s.label,price:s.price??0,minutes:s.minutes,place:s.place,travel:travelFor(s.place)}:{service:'custom'})
 }
 function money(key:'price'|'travel'|'parts',label:string){
  return <label>{label}<input required inputMode="decimal" maxLength={9} value={edit[key]??centsText(v[key])} onChange={e=>{setEdit({...edit,[key]:e.target.value});update({[key]:parseMoney(e.target.value)})}}/></label>
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(!p){setErr('Sélectionne un client ou crée sa fiche.');return}
  if(!Number.isFinite(parisStart(v))){setErr('Cette heure n’existe pas à Paris. Choisis une autre heure.');return}
  if(!Number.isFinite(total(v))){setErr('Renseigne des prix positifs avec au plus deux décimales.');return}
  if(isQuote&&!total(v)){setErr('Indique au moins un montant pour ce devis.');return}
  const result=await save(v);
  if(result){if(!isQuote)selectDate(v.date);show({type:'detail',id:v.id})}
 }
 return <Sheet title={row.rev?'Modifier la fiche':isQuote?'Nouveau devis':job.fresh} back={row.rev?()=>show({type:'detail',id:row.id}):undefined} wide>
 <form onSubmit={submit} className="form">
  {keepPrice&&<div className="info"><Info/><span>Nouvelle fiche aux mêmes tarifs. Vérifie le créneau. Le rapport, la signature et le règlement restent sur l’original.</span></div>}
  {signed&&<div className="info"><Info/><span>{'Devis '+quoteNumber(signed)+' accepté : '+euros(quoteTotal(signed))+'. Si le prix change, fais signer un nouveau devis à ton client.'}</span></div>}
  {signed?.withdrawal==='services'&&!signed.early&&v.state==='plan'&&v.date<=lastWithdrawal(signed)&&<p className="warning">{'Ton client peut changer d’avis jusqu’au '+pretty(lastWithdrawal(signed))+' au moins. Choisis une date après ce jour, sauf pour une réparation urgente qu’il t’a demandée.'}</p>}
  <div className="tools bottom"><label className="grow">Client<select aria-label="Client" disabled={!!v.quote} value={v.clientId} onChange={e=>update({clientId:e.target.value})}><option value="">Choisir un client</option>{rows.people.map(p=><option key={p.id} value={p.id}>{p.name}{p.city?' · '+p.city:''}</option>)}</select></label>
  {!v.quote&&<button type="button" className="btn outline" onClick={()=>show({type:'person',row:newPerson(),back:v})}><Plus/>Client</button>}</div>
  {services.length>0&&!v.quote&&<label>Prestation<select value={services.some(s=>s.id===v.service)?v.service:'custom'} onChange={e=>choose(e.target.value)}><option value="custom">Prestation libre</option>
  {services.map(s=><option key={s.id} value={s.id}>{s.label+(s.price===null?'':' · '+euros(s.price))}</option>)}</select></label>}
  <label>Intitulé<input required maxLength={120} value={v.label} onChange={e=>update({label:e.target.value})}/></label>
  <div className="pair"><label>Statut<select value={v.state} onChange={e=>update({state:e.target.value as Visit['state']})}>{Object.entries(stateNames(company.trade)).filter(([k])=>k!=='devis'||isQuote).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
  <label>Lieu<select value={v.place} onChange={e=>{const place=e.target.value as Place;reprice({place,travel:travelFor(place)})}}><PlaceOptions/></select></label></div>
  <div className="pair dates"><label>{isQuote?'Date prévue':'Date'}<input type="date" lang="fr" required min="2000-01-01" max="2099-12-31" value={v.date} onChange={e=>update({date:e.target.value})}/></label><label>Heure<input type="time" required value={v.time} onChange={e=>update({time:e.target.value})}/></label></div>
  <label>Durée en minutes<input type="number" required min="5" max="1440" inputMode="numeric" value={v.minutes||''} onChange={e=>update({minutes:Number(e.target.value)})}/></label>
  {external&&<p className="warning">Une plage occupée importée chevauche ce créneau. Vérifie tes agendas.</p>}
  {overlap&&<p className="warning">Créneau déjà occupé à {overlap.time} · {overlap.label} ({readable(overlap.minutes)}). Vérifie les heures avant d’enregistrer.</p>}
  <section className="pricebox">
    <div className="prices">{money('price','Service (€)')}{v.place==='onsite'&&money('travel','Trajet (€)')}{money('parts',job.parts+' (€)')}</div>
    <div className="billtotal"><span>Total TTC</span><b>{Number.isFinite(total(v))?euros(total(v)):'—'}</b></div>
  </section>
  <label>{isQuote?'Précisions':'Compte rendu'}<textarea value={v.work} onChange={e=>update({work:e.target.value})} placeholder="Détails visibles sur le document client" maxLength={3000}/></label>
  {err&&<p className="errorblock" role="alert">{err}</p>}<Submit row={row} label={isQuote?'Enregistrer le devis':'Enregistrer '+job.the}/>
 </form></Sheet>
}
export function ExpenseForm({row}:{row:Expense}){
 const {save,show,day}=useWork();
 const [err,setErr]=useState('');
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget),amount=parseMoney(stringValue(f,'amount'));
  if(!Number.isFinite(amount)||amount<=0){setErr('Indique une dépense supérieure à zéro.');return}
  if(await save({...row,label:stringValue(f,'label'),category:stringValue(f,'category') as Expense['category'],notes:stringValue(f,'notes'),amount,date:stringValue(f,'date')}))show(null)
 }
 return <Sheet title={row.rev?'Modifier la dépense':'Nouvelle dépense'}><form onSubmit={submit} className="form">
 <label>Libellé<input name="label" required defaultValue={row.label} maxLength={120} placeholder="Ex. Achat de fournitures"/></label>
 <div className="pair"><label>Montant (€)<input name="amount" required inputMode="decimal" placeholder="0,00" defaultValue={row.amount?centsText(row.amount):''}/></label>
 <label>Date<input type="date" name="date" required min="2000-01-01" max={day} defaultValue={row.date}/></label></div>
 <label>Catégorie<select name="category" defaultValue={row.category}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
 <label>Notes<textarea name="notes" defaultValue={row.notes} maxLength={500}/></label>{err&&<p className="errorblock" role="alert">{err}</p>}
 <Submit row={row} canRemove/></form></Sheet>
}
export function Payment({row}:{row:Visit}){
 const {day,show,save,getPerson}=useWork();
 const back=()=>show({type:'detail',id:row.id});
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget);
  if(await save({...row,paid:row.paid?'':stringValue(f,'date'),method:row.paid?row.method:stringValue(f,'method') as Visit['method']}))back()
 }
 return <Sheet title={row.paid?'Annuler la saisie du règlement':'Enregistrer un règlement'} back={back}><form className="form" onSubmit={submit}>
 <div className="info"><Info/><span>{row.paid?'Cette correction retire la recette du suivi. Elle ne rembourse pas le client.':'À utiliser après réception de la totalité du paiement. Aucune carte ne sera débitée.'}</span></div>
 <div className="billtotal"><span>{getPerson(row.clientId)?.name}</span><b>{euros(total(row))}</b></div>
 {!row.paid&&<><label>Mode de règlement<select name="method" defaultValue={row.method}>{modes.map(m=><option key={m}>{m}</option>)}</select></label>
 <label>Encaissé le<input required type="date" name="date" min="2000-01-01" max={day} defaultValue={day}/></label></>}
 <Submit row={row} label={row.paid?'Retirer la recette':'Confirmer l’encaissement'}/>
 </form></Sheet>
}
// Pourquoi un tracé ne peut pas être gardé, ou un texte vide.
export const inkProblem=(ink:string)=>ink&&(ink.length<18||!ink.includes('L'))?'Trace une signature complète ou efface le tracé.':ink.length>=21900?'Le tracé est trop long. Efface-le et recommence.':'';
export function SignaturePad({label,ink,draw}:{label:string;ink:string;draw:Dispatch<SetStateAction<string>>}){
 const writing=useRef<number|null>(null);
 const point=(e:PointerEvent<SVGSVGElement>)=>{
  const rect=e.currentTarget.getBoundingClientRect();
  const x=Math.max(0,Math.min(500,Math.round(500*(e.clientX-rect.x)/rect.width)));
  const y=Math.max(0,Math.min(170,Math.round(170*(e.clientY-rect.y)/rect.height)));
  return x+','+y
 };
 const stop=(e:PointerEvent<SVGSVGElement>)=>{if(e.pointerId===writing.current)writing.current=null};
 return <><div className="siglabel">{label}<button className="link" type="button" onClick={()=>draw('')}><Undo2 size={16}/>Effacer</button></div>
 <div className="pad-sign">{!ink&&<span><PenLine size={19}/>Signer au doigt</span>}
 <svg viewBox="0 0 500 170" preserveAspectRatio="none" aria-label="Zone de signature"
 onPointerDown={e=>{
  if(writing.current!==null||ink.length>=21900)return;
  e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
  writing.current=e.pointerId;const xy=point(e);draw(s=>s+'M'+xy)
 }}
 onPointerMove={e=>{
  if(writing.current!==e.pointerId)return;
  const xy=point(e);
  draw(s=>s.length>=21900||s.endsWith('L'+xy)||s.endsWith('M'+xy)?s:s+'L'+xy)
 }}
 onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>
 <path d={ink||undefined} fill="none" stroke="#132551" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/></svg></div></>
}
export function Report({row}:{row:Visit}){
 const {show,save,getPerson}=useWork(),job=useJob();
 const back=()=>show({type:'detail',id:row.id});
 const [ink,draw]=useState(''),[error,setError]=useState('');
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget),work=stringValue(f,'work');
  const problem=inkProblem(ink);setError(problem);if(problem)return;
  if(await save({...row,state:'fini',work,signature:ink,signer:ink?stringValue(f,'signer'):''}))back()
 }
 return <Sheet title="Compte rendu" back={back}><form onSubmit={submit} className="form">
 <div className="billtotal"><span>{row.label}</span><b>{euros(total(row))}</b></div>
 <label>Travail réalisé<textarea name="work" required maxLength={3000} defaultValue={row.work} placeholder="Diagnostic, actions et résultat…" rows={4}/></label>
 <label>Nom du signataire<input name="signer" maxLength={120} required={!!ink} defaultValue={getPerson(row.clientId)?.name}/></label>
 <SignaturePad label="Signature du client · facultative" ink={ink} draw={next=>{draw(next);setError('')}}/>
 <small>Une signature fige le rapport dans cette fiche.</small>
 {error&&<p className="errorblock" role="alert">{error}</p>}
 <Submit row={row} label={row.state==='fini'?'Enregistrer le rapport':'Terminer '+job.the}/></form></Sheet>
}
