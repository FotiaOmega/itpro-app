'use client';
import {useState,type FormEvent} from 'react';
import {Check,ChevronDown,Languages,Trash2} from 'lucide-react';
import type {Quote} from './model';
import {parties} from './quotes';
import {translation} from './quoteWords';
import {OtherSheet} from './sheets';
import {retold} from './retell';
import {quoteTexts,tongueIds,tongues,untold,untranslated,type QuoteText,type Tongue} from './tongues';
import {Sheet,useIssuer,useLock,useWork} from './ui';

// Le choix de l'entreprise : les langues proposées à ses clients en plus du français. Rien n'en parle ailleurs tant qu'aucune n'est cochée.
export function TonguesForm(){
 const {company,saveCompany,show,busy}=useWork(),lock=useLock('languages'),[list,set]=useState<Tongue[]>(company.tongues),[error,warn]=useState('');
 async function submit(e:FormEvent){e.preventDefault();const problem=await saveCompany({...company,tongues:tongueIds.filter(t=>list.includes(t))},list.length?'Langues enregistrées':'Tes documents restent en français seulement');warn(problem);if(!problem)show(null)}
 return <Sheet title="Langues"><form className="form" onSubmit={submit}>
  <p>Pour un client qui lit une autre langue&nbsp;: son devis, tes messages et son espace. Tes documents restent en français, avec la traduction à la suite.</p>
  {lock?<><p className="info">{lock}</p><button type="button" className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button></>:<>
   <fieldset data-help="tongues.pick"><legend>Langues proposées en plus du français</legend>{tongueIds.map(t=><label key={t} className="check"><input type="checkbox" checked={list.includes(t)} onChange={e=>set(e.target.checked?[...list,t]:list.filter(x=>x!==t))}/>{tongues[t]}</label>)}</fieldset>
   <p className="hint">Arwetowa connaît les prestations de tous ses métiers. Ce qu’elle ne connaît pas, tu l’écris toi-même, ou ton client le lit en français.</p>
   {error&&<p className="errorblock" role="alert">{error}</p>}<button className="btn primary full" data-help="rate.save" disabled={busy}><Check/>Enregistrer</button></>}</form></Sheet>
}
const lower=(t:Tongue)=>tongues[t].toLowerCase();
// Sur la fiche d'un devis en attente : le traduire d'une touche, puis relire ce qui a été écrit.
export function TongueBox({q}:{q:Quote}){
 const {company,getPerson,save,show,busy}=useWork(),lock=useLock('languages'),lang=getPerson(q.clientId)?.lang,offers=lock||q.tongue?[]:lang&&company.tongues.includes(lang)?[lang]:company.tongues,left=untold(q).length;
 async function turn(tongue:Tongue){const next=await retold(q,tongue);if(await save(next)&&untold(next).length)show({type:'tongue',id:q.id})}
 if(q.tongue)return <button className="btn outline" data-help="tongue.edit" onClick={()=>show({type:'tongue',id:q.id})}><Languages/>{'Traduction en '+lower(q.tongue)+(left?'\u00a0: '+left+' à écrire':'')}</button>;
 return <>{offers.map(t=><button key={t} className="btn outline" data-help="tongue.turn" disabled={busy} onClick={()=>void turn(t)}><Languages/>{'Traduire en '+lower(t)}</button>)}</>
}
const names:Record<QuoteText,string>={label:'Objet du devis',timing:'Délai ou date de réalisation',waste:'Déchets du chantier',note:'Note pour ton client'},most:Record<QuoteText,number>={label:200,timing:240,waste:700,note:800};
// Chaque texte du devis à côté de sa traduction. Le français ne se change pas ici : il se corrige sur le devis.
export function TongueSheet({id}:{id:string}){
 const {rows,save,show,busy}=useWork(),q=rows.quotes.find(x=>x.id===id),[error,warn]=useState('');
 if(!q?.tongue||q.accepted||q.refused)return <Sheet title="Traduction indisponible">Actualise les données.</Sheet>;
 const back=()=>show({type:'quote',id}),said=lower(q.tongue),lines=[...new Map(q.lines.map(l=>[l.label,l.also??''])).entries()],left=untold(q).length;
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget),get=(name:string)=>String(f.get(name)??'').trim(),also=Object.fromEntries(quoteTexts.map(name=>[name,q![name]?get(name):''])) as NonNullable<Quote['also']>,own=new Map(lines.map(([label],i)=>[label,get('line-'+i)]));
  if(await save({...q!,also,lines:q!.lines.map(l=>{const text=own.get(l.label);return text?{...l,also:text}:untranslated(l)})}))back();else warn('La traduction n’a pas été enregistrée. Réessaie.');
 }
 async function drop(){if(await save(await retold(q!,'')))back()}
 return <Sheet title={'Traduction en '+said} back={back} wide><form className="form" onSubmit={submit}>
  <p>{left?'Il reste '+(left>1?left+' textes':'un texte')+' à écrire. Laissé vide, il s’affiche en français, avec un astérisque.':'Tout est traduit. Relis, puis corrige ce que tu veux.'}</p>
  {quoteTexts.filter(name=>q[name]).map(name=><label key={name} data-help="tongue.text">{names[name]}<small className="told-from" lang="fr">{q[name]}</small>{name==='waste'||name==='note'?<textarea name={name} rows={3} lang={q.tongue} maxLength={most[name]} defaultValue={q.also?.[name]}/>:<input name={name} lang={q.tongue} maxLength={most[name]} defaultValue={q.also?.[name]}/>}</label>)}
  {lines.map(([label,also],i)=><label key={label} data-help="tongue.text">{'Ligne '+(i+1)}<small className="told-from" lang="fr">{label}</small><input name={'line-'+i} lang={q.tongue} maxLength={200} defaultValue={also}/></label>)}
  <p className="hint">Les dates, les prix et les mentions se traduisent tout seuls. Seul le texte français engage&nbsp;: la traduction le dit à ton client.</p>
  {error&&<p className="errorblock" role="alert">{error}</p>}
  <button type="button" className="link minor" data-help="tongue.remove" disabled={busy} onClick={()=>void drop()}><Trash2 size={16}/>Enlever la traduction</button>
  <button className="btn primary full" data-help="tongue.save" disabled={busy}><Check/>Enregistrer la traduction</button></form></Sheet>
}
// Ce que le client lit en plus du français, replié sous le devis.
export function TonguePaper({q}:{q:Quote}){
 const {getPerson}=useWork(),{issuer,buyer,address}=parties(q,useIssuer(),getPerson(q.clientId)),t=issuer&&translation(q,issuer,buyer);
 return t&&<details className="fold not-paper"><summary data-help="tongue.paper"><span className="grow">{'La traduction en '+lower(t.tongue)}<small>{t.partial?'Une partie reste en français':'Complète'}</small></span><ChevronDown size={18}/></summary><OtherSheet t={t} issuer={issuer} buyer={buyer} address={address}/></details>
}
