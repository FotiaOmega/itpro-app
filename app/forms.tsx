'use client';
import {useState,useRef,type FormEvent,type PointerEvent} from 'react';
import {Check,Trash2,Plus,Calculator,Info,Undo2,PenLine} from 'lucide-react';
import {emptySources,overlaps,period} from './agenda';
import {similarClient} from './activity';
import {parisStart} from './paris';
import {useWork,Sheet} from './ui';
import {catalog,short,localPrice,communes,townFor,prices} from './catalog';
import {type Expense,type Visit,type Person,type Entry,plans,statusLabel,categories,modes,newPerson,conflict,parseMoney,euros,total,normalized,readable} from './model';

const stringValue=(data:FormData,k:string)=>String(data.get(k)||'').trim();
const centsText=(amount:number)=>Number.isFinite(amount)?String(amount/100).replace('.',','):'';
export function Submit({row,label='Enregistrer',canRemove=false}:{row:Entry;label?:string;canRemove?:boolean}){
 const {busy,show}=useWork();
 return <div className="tools footer">{canRemove&&row.rev>0&&<button type="button" className="iconbtn danger" aria-label="Supprimer" onClick={()=>show({type:'remove',row})}><Trash2/></button>}<button type="submit" className="btn primary grow" disabled={busy}><Check/>{label}</button></div>
}
function autoPrice(v:Visit,p?:Person,urgent=false,remote?:boolean){
 const item=catalog.find(c=>c.id===v.service);
 const distant=remote??item?.remote??v.remote;
 const calc=localPrice(v.service,p,urgent,distant);
 return {...v,price:item&&!item.quote?calc.price*100:v.price,remote:distant,travel:calc.fee*100}
}
export function PersonForm({row,back}:{row:Person;back?:Visit}){
 const {show,save,rows}=useWork();
 const [phone,setPhone]=useState(row.phone),[email,setEmail]=useState(row.email);
 const existing=similarClient(rows.people,row.id,phone,email);
 const [city,setCity]=useState(row.city),[type,setType]=useState(row.plan);
 const list=normalized(city).length>=2?communes.filter(c=>c.key.startsWith(normalized(city))||c.cp.startsWith(city)).slice(0,6):[];
 const cancel=()=>row.rev?show({type:'contact',id:row.id}):back?show({type:'visit',row:back}):show(null);
 const submit=async(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault();const f=new FormData(e.currentTarget);
  const p={...row,city:townFor(city)?.label||city,name:stringValue(f,'name'),phone:stringValue(f,'phone'),email:stringValue(f,'email'),plan:type,street:stringValue(f,'street'),notes:stringValue(f,'notes')};
  if(await save(p))show(back?{type:'visit',row:autoPrice({...back,clientId:row.id},p,false,back.remote)}:{type:'contact',id:row.id})
 };
 return <Sheet title={row.rev?'Modifier le client':'Nouveau client'} back={back||row.rev?cancel:undefined}>
 <form onSubmit={submit} className="form">
 <label>Nom ou raison sociale<input name="name" required maxLength={120} defaultValue={row.name} autoComplete="name" placeholder="Nom du client"/></label>
 <label>Offre<select value={type} onChange={e=>setType(e.target.value as Person['plan'])}>{plans.map((p,i)=><option key={p} value={p}>{p}{prices[i]?' · '+prices[i]+' €/mois':''}</option>)}</select></label>
 <div className="pair contactfields"><label>Téléphone<input type="tel" maxLength={35} pattern="[0-9+ .\(\)\-]*" name="phone" value={phone} onChange={e=>setPhone(e.target.value)} autoComplete="tel"/></label><label>E-mail<input type="email" name="email" value={email} onChange={e=>setEmail(e.target.value)} maxLength={254} autoComplete="email"/></label></div>
 {existing&&<div className="warning" role="status">Ces coordonnées figurent aussi sur la fiche « {existing.name} ». Vérifie qu’il s’agit bien d’un autre client.</div>}
 <label>Adresse<input name="street" maxLength={180} defaultValue={row.street} autoComplete="street-address" placeholder="Numéro et rue"/></label>
 <label>Commune<input name="city" value={city} placeholder="Ville ou code postal" onChange={e=>setCity(e.target.value)} maxLength={100} autoComplete="off"/></label>
 {list.length>0&&<div className="suggestions">{list.map(c=><button type="button" key={c.label} onClick={()=>setCity(c.label)}>{c.label}</button>)}</div>}
 <label>Notes internes<textarea name="notes" defaultValue={row.notes} maxLength={1500} placeholder="Matériel, préférences… Aucun mot de passe."/></label>
 <Submit row={row} canRemove={![...rows.visits,...rows.tasks,...rows.devices].some(v=>v.clientId===row.id)} label={back?'Reprendre l’intervention':'Enregistrer'}/>
 </form></Sheet>
}
export function VisitForm({row,keepPrice=false}:{row:Visit;keepPrice?:boolean}){
 const {getPerson,rows,show,save,selectDate,day,sources=emptySources()}=useWork();
 const [v,setV]=useState(()=>keepPrice||row.rev||!row.clientId?row:autoPrice(row,getPerson(row.clientId)));
 const [urgent,setUrgent]=useState(()=>!!v.clientId&&v.travel>localPrice(v.service,getPerson(v.clientId)).fee*100);
 const [err,setErr]=useState(''),[edit,setEdit]=useState<Record<string,string>>({});
 const p=getPerson(v.clientId),isQuote=v.state==='devis';
 const item=catalog.find(c=>c.id===v.service);
 const suggestion=localPrice(v.service,p,urgent,v.remote);
 const overlap=rows.visits.find(a=>conflict(a,v));
 const scheduled=v.state==='plan'||v.state==='actif';
 const range=period(v);
 const external=scheduled&&[...sources.apple,...sources.google].some(b=>overlaps(b,range));
 function update(next:Partial<Visit>){setV(prev=>({...prev,...next}));setErr('')}
 function reprice(patch:Partial<Visit>,nextUrgent=urgent){
  const next={...v,...patch};
  setV(autoPrice(next,getPerson(next.clientId),nextUrgent,next.remote));setErr('');
  setEdit((prev):Record<string,string>=>prev.parts!==undefined?{parts:prev.parts}:{})
 }
 function choose(id:string){
  const service=catalog.find(s=>s.id===id);
  reprice({service:id,label:service?short(service.name):'',remote:!!service?.remote,price:0})
 }
 function money(key:'price'|'travel'|'parts',label:string){
  return <label>{label}<input required inputMode="decimal" maxLength={9} value={edit[key]??centsText(v[key])} onChange={e=>{setEdit({...edit,[key]:e.target.value});update({[key]:parseMoney(e.target.value)})}}/></label>
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(!p){setErr('Sélectionne un client ou crée sa fiche.');return}
  if(!Number.isFinite(parisStart(v))){setErr('Cette heure n’existe pas à Paris. Choisis une autre heure.');return}
  if(!Number.isFinite(total(v))){setErr('Renseigne des prix positifs avec au plus deux décimales.');return}
  if(!v.price&&item?.quote){setErr('Indique le montant convenu pour cette prestation sur devis.');return}
  const result=await save(v);
  if(result){if(!isQuote)selectDate(v.date);show({type:'detail',id:v.id})}
 }
 return <Sheet title={row.rev?'Modifier la fiche':isQuote?'Nouveau devis':'Nouvelle intervention'} back={row.rev?()=>show({type:'detail',id:row.id}):undefined} wide>
 <form onSubmit={submit} className="form">
  {keepPrice&&<div className="info"><Info/><span>Nouvelle fiche aux mêmes tarifs. Vérifie le créneau. Le rapport, la signature et le règlement restent sur l’original.</span></div>}
  <div className="tools bottom"><label className="grow">Client<select aria-label="Client" value={v.clientId} onChange={e=>reprice({clientId:e.target.value})}><option value="">Choisir un client</option>{rows.people.map(p=><option key={p.id} value={p.id}>{p.name}{p.city?' · '+p.city:''}</option>)}</select></label>
  <button type="button" className="btn outline" onClick={()=>show({type:'person',row:newPerson(),back:v})}><Plus/>Client</button></div>
  <label>Prestation<select value={v.service} onChange={e=>choose(e.target.value)}><option value="custom">Prestation libre</option>
  {[false,true].map(pro=><optgroup key={String(pro)} label={pro?'Professionnels':'Particuliers'}>{catalog.filter(i=>i.pro===pro).map(i=><option key={i.id} value={i.id}>{short(i.name)} · {i.quote?'Sur devis':euros(i.price*100)}</option>)}</optgroup>)}</select></label>
  <label>Intitulé<input required maxLength={120} value={v.label} onChange={e=>update({label:e.target.value})}/></label>
  <div className="pair"><label>Statut<select value={v.state} onChange={e=>update({state:e.target.value as Visit['state']})}>{Object.entries(statusLabel).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
  <label>Intervention<select value={v.remote?'remote':'onsite'} onChange={e=>reprice({remote:e.target.value==='remote'})}><option value="onsite">Sur place</option><option value="remote">À distance</option></select></label></div>
  <div className="pair dates"><label>{isQuote?'Date prévue':'Date'}<input type="date" lang="fr" required min="2000-01-01" max="2099-12-31" value={v.date} onChange={e=>update({date:e.target.value})}/></label><label>Heure<input type="time" required value={v.time} onChange={e=>update({time:e.target.value})}/></label></div>
  <label>Durée en minutes<input type="number" required min="5" max="1440" inputMode="numeric" value={v.minutes||''} onChange={e=>update({minutes:Number(e.target.value)})}/></label>
  {external&&<p className="warning">Une plage occupée importée chevauche ce créneau. Vérifie tes agendas.</p>}
  {overlap&&<p className="warning">Créneau déjà occupé à {overlap.time} · {overlap.label} ({readable(overlap.minutes)}). Vérifie les heures avant d’enregistrer.</p>}
  {p&&!v.remote&&suggestion.tour&&<label className="check"><input type="checkbox" checked={urgent} onChange={e=>{setUrgent(e.target.checked);reprice({},e.target.checked)}}/>Intervention urgente hors tournée</label>}
  <section className="pricebox">
    {p&&<p className="hint">{v.remote?'À distance · trajet gratuit':suggestion.known?(p.city+' · '+suggestion.km+' km estimés'):'Commune hors barème · saisis le déplacement.'}{p.plan==='Club ITPRO'&&!item?.pro&&!item?.quote&&item?' · Tarif Club':''}</p>}
    <div className="prices">{money('price','Service (€)')}{!v.remote&&money('travel','Trajet (€)')}{money('parts','Pièces (€)')}</div>
    <div className="billtotal"><button type="button" className="link" onClick={()=>reprice({})}><Calculator size={16}/>Recalculer</button><b>{Number.isFinite(total(v))?euros(total(v)):'—'}</b></div>
  </section>
  <label>{isQuote?'Précisions':'Compte rendu'}<textarea value={v.work} onChange={e=>update({work:e.target.value})} placeholder="Détails visibles sur le document client" maxLength={3000}/></label>
  {err&&<p className="errorblock" role="alert">{err}</p>}<Submit row={row} label={isQuote?'Enregistrer le devis':'Enregistrer l’intervention'}/>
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
 <label>Libellé<input name="label" required defaultValue={row.label} maxLength={120} placeholder="Ex. Disque SSD 1 To"/></label>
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
export function Report({row}:{row:Visit}){
 const {show,save,getPerson}=useWork();
 const back=()=>show({type:'detail',id:row.id});
 const [ink,draw]=useState(''),writing=useRef<number|null>(null),[error,setError]=useState('');
 const point=(e:PointerEvent<SVGSVGElement>)=>{
  const rect=e.currentTarget.getBoundingClientRect();
  const x=Math.max(0,Math.min(500,Math.round(500*(e.clientX-rect.x)/rect.width)));
  const y=Math.max(0,Math.min(170,Math.round(170*(e.clientY-rect.y)/rect.height)));
  return x+','+y
 };
 const stop=(e:PointerEvent<SVGSVGElement>)=>{if(e.pointerId===writing.current)writing.current=null};
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget),work=stringValue(f,'work');
  if(ink&&(ink.length<18||!ink.includes('L'))){setError('Trace une signature complète ou efface le tracé.');return}
  if(ink.length>=21900){setError('Le tracé est trop long. Efface-le et recommence.');return}
  if(await save({...row,state:'fini',work,signature:ink,signer:ink?stringValue(f,'signer'):''}))back()
 }
 return <Sheet title="Compte rendu" back={back}><form onSubmit={submit} className="form">
 <div className="billtotal"><span>{row.label}</span><b>{euros(total(row))}</b></div>
 <label>Travail réalisé<textarea name="work" required maxLength={3000} defaultValue={row.work} placeholder="Diagnostic, actions et résultat…" rows={4}/></label>
 <label>Nom du signataire<input name="signer" maxLength={120} required={!!ink} defaultValue={getPerson(row.clientId)?.name}/></label>
 <div className="siglabel">Signature du client · facultative<button className="link" type="button" onClick={()=>{draw('');setError('')}}><Undo2 size={16}/>Effacer</button></div>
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
 <path d={ink||undefined} fill="none" stroke="#132551" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/></svg></div>
 <small>Une signature fige le rapport dans cette fiche.</small>
 {error&&<p className="errorblock" role="alert">{error}</p>}
 <Submit row={row} label={row.state==='fini'?'Enregistrer le rapport':'Terminer l’intervention'}/></form></Sheet>
}
