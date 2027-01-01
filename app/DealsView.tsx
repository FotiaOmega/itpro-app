'use client';
import {useState,type FormEvent} from 'react';
import {BellOff,ChevronRight,Copy,FileText,GitMerge,ListOrdered,MoonStar,Plus,RotateCcw,ThumbsDown,ThumbsUp,Trash2} from 'lucide-react';
import {Compose} from './Compose';
import {advance,byOrigin,dormant,due,funnel,linked,reopened,silent,stageOf,stagesOf,stateOf,twins,wakeText,type Deal,type Stage} from './deals';
import {newRow} from './kinds';
import {euros,pretty,shortDate,type Person} from './model';
import {newQuote} from './quotes';
import {NewButton,RecordLine,RecordList} from './Records';
import {Avatar,Contacts,Empty,Long,Notice,Sheet,useModules,useRole,useWork,type Message} from './ui';
import {relative} from './activity';

const when=(d:Deal,day:string)=>d.next?'À relancer '+relative(d.next,day).toLocaleLowerCase('fr-FR'):'Reçue le '+shortDate(d.date);
export function Pipeline(){
 const {rows,company,day,show}=useWork(),{may}=useRole(),{stages,hoped,open,won,rate}=funnel(rows,company,day),late=due(rows,day);
 const [at,setAt]=useState(0),{list,sum,stage}=stages[Math.min(at,stages.length-1)],past=rows.more.deal.filter(d=>d.closed),sources=byOrigin(rows).filter(o=>o.origin);
 return <div className="board"><section className="card pad"><div className="section-title"><h2>Prospects <span className="count">{open}</span></h2><NewButton kind="deal" row={()=>newRow('deal',{date:day,stage:stages[0].stage.id})}/></div>
  {late.length>0&&<div className="subsection first"><h3>À relancer</h3>{late.map(d=><RecordLine key={d.id} row={d} client sub={d.label+' · '+when(d,day)} end={d.amount?euros(d.amount):undefined}/>)}</div>}
  <div className="tabs scrolling" data-help="deal.tabs">{stages.map(({stage,list},i)=><button key={stage.id} className={at===i?'on':''} aria-pressed={at===i} onClick={()=>setAt(i)}>{stage.label+' · '+list.length}</button>)}</div>
  {sum>0&&<p className="hint">{'Montant espéré\u00a0: '+euros(sum)}</p>}
  <RecordList<'deal'> key={stage.id} items={list} client none={['Aucune affaire à cette étape','Une affaire garde ce que ton client demande, avant même de parler du prix.']} end={d=>d.amount?euros(d.amount):undefined} sub={d=>d.label+' · '+when(d,day)}/>
  {past.length>0&&<details className="restore-list" data-help="deal.past"><summary>Affaires classées ({past.length})</summary><Long items={past}>{d=><RecordLine key={d.id} row={d} client sub={d.label+' · '+(d.lost?'Perdue\u00a0: '+d.lost:'Gagnée')} end={d.amount?euros(d.amount):undefined}/>}</Long></details>}
 </section>
 <section className="card pad"><h2>Tes résultats</h2>
  <div className="totals" data-help="deal.rate"><div><small>Espéré</small><b>{euros(hoped)}</b></div><div><small>Gagnées sur un an</small><b>{won}</b></div><div><small>Réussite</small><b>{rate===null?'—':rate+'\u00a0%'}</b></div></div>
  {sources.length>0&&<div className="subsection" data-help="deal.origins"><h3>D’où viennent tes clients</h3><table className="plain"><thead><tr><th>Origine</th><th>Clients</th><th>Travaux</th></tr></thead><tbody>{sources.map(o=><tr key={o.origin}><td>{o.origin}</td><td>{o.clients}</td><td>{euros(o.sum)}</td></tr>)}</tbody></table></div>}
  <div className="actionrows">
   <button data-help="dormant.open" onClick={()=>show({type:'dormant'})}><span className="tile"><MoonStar/></span>Clients à recontacter</button>
   <button data-help="twins.open" onClick={()=>show({type:'twins'})}><span className="tile"><Copy/></span>Fiches en double</button>
   {may('profile')&&<button data-help="stages.open" onClick={()=>show({type:'stages'})}><span className="tile"><ListOrdered/></span>Mes étapes</button>}</div>
 </section></div>
}
// Ce qu'une affaire permet, sous ses informations : avancer, chiffrer, classer, et ce qui s'est dit.
const reasons=['Trop cher','Trop long','Un autre artisan','Projet abandonné','Pas de réponse','Hors de mon métier'];
export function DealSection({row}:{row:Deal}){
 const {company,rows,day,book,show,save,busy}=useWork(),has=useModules(),[losing,lose]=useState(false),state=stateOf(row),next=advance(company,row),quotes=rows.quotes.filter(q=>q.clientId===row.clientId&&q.date>=row.date);
 const issuer=book?.issuer??null,write=()=>{const draft={type:'estimate' as const,row:{...newQuote(company,day,row.clientId,issuer,undefined,rows.quotes),label:row.label}};show(issuer?draft:{type:'issuer',next:draft})};
 async function close(lost:string){
  const person=rows.people.find(p=>p.id===row.clientId);
  if(!await save({...row,closed:day,lost,next:''}))return;
  // Une affaire gagnée fait du prospect un client.
  if(!lost&&person?.prospect)await save({...person,prospect:false});
  lose(false);
 }
 return <><p className={state==='won'?'info ok':'info'} role="status">{state==='open'?'Étape\u00a0: '+stageOf(company,row).label:state==='won'?'Gagnée le '+pretty(row.closed):'Perdue le '+pretty(row.closed)+'\u00a0: '+row.lost}</p>
  <div className="stack">{state==='open'?<>
   {next&&<button className="btn primary" data-help="deal.forward" disabled={busy} onClick={()=>save(next)}>{'Passer à «\u00a0'+stageOf(company,next).label+'\u00a0»'}</button>}
   {has('estimates')&&<button className="btn outline" data-help="deal.write" onClick={write}><FileText/>Préparer le devis</button>}
   {losing?<div className="unsaved" role="alert" data-help="deal.lost"><strong>Pourquoi cette affaire est-elle perdue&nbsp;?</strong><div className="chips">{reasons.map(r=><button key={r} type="button" className="btn outline compact" disabled={busy} onClick={()=>void close(r)}>{r}</button>)}</div><button type="button" className="link" onClick={()=>lose(false)}>Revenir</button></div>
    :<div className="tools split"><button className="btn outline" data-help="deal.won" disabled={busy} onClick={()=>void close('')}><ThumbsUp/>Gagnée</button><button className="btn outline" data-help="deal.lost" onClick={()=>lose(true)}><ThumbsDown/>Perdue</button></div>}</>
   :<button className="btn outline" data-help="deal.reopen" disabled={busy} onClick={()=>save(reopened(row))}><RotateCcw/>Rouvrir cette affaire</button>}</div>
  {quotes.length>0&&<><h3>Devis faits depuis</h3>{quotes.map(q=><button key={q.id} className="clientline" data-help="quote.line" onClick={()=>show({type:'quote',id:q.id})}><span className="tile"><FileText/></span><span className="grow"><b>{q.label}</b><small>{shortDate(q.date)}</small></span><ChevronRight size={17}/></button>)}</>}
  <Talks person={row.clientId}/></>
}
function Talks({person}:{person:string}){
 const {rows,day}=useWork(),list=rows.more.exchange.filter(x=>x.clientId===person);
 return <><div className="section-title subsection"><h3>{'Échanges · '+list.length}</h3></div>
  <Long items={list} step={5}>{x=><RecordLine key={x.id} row={x} sub={shortDate(x.date)+' · '+x.notes}/>}</Long>
  <NewButton kind="exchange" compact={false} row={()=>newRow('exchange',{clientId:person,date:day})}/></>
}
// Le suivi, sur la fiche du client.
export function ClientFollow({p}:{p:Person}){
 const {rows,day,company}=useWork(),{reads}=useRole(),deals=rows.more.deal.filter(d=>d.clientId===p.id);
 return <>{reads('deal')&&<div className="section-title subsection"><h3>{'Affaires · '+deals.length}</h3></div>}{deals.map(d=><RecordLine key={d.id} row={d} sub={stateOf(d)==='open'?stageOf(company,d).label:stateOf(d)==='won'?'Gagnée':'Perdue'} end={d.amount?euros(d.amount):undefined}/>)}
  <NewButton kind="deal" compact={false} row={()=>newRow('deal',{clientId:p.id,date:day,stage:stagesOf(company)[0].id})}/><Talks person={p.id}/></>
}
// Remplir le mois : les clients qu'on n'a pas vus depuis un ou deux ans, un message à la fois.
export function DormantSheet(){
 const {rows,day,company,save,busy,show}=useWork(),[months,since]=useState(12),[chosen,choose]=useState(''),list=dormant(rows,day,months),one=list.find(({person})=>person.id===chosen);
 if(one)return <Sheet title="Recontacter ce client" back={()=>choose('')}><div className="customer"><Avatar name={one.person.name}/><div className="grow"><h2>{one.person.name}</h2><small>{one.last.label+' · '+pretty(one.last.date)}</small></div></div>
  <Contacts p={one.person} to="" mail={false}/>
  <Compose key={one.person.id} person={one.person} subject={'Des nouvelles de '+company.name} body={wakeText(company,one.last)} other={(l,t)=>l.wakeLetter(t,company,one.last)} note="Message pour reprendre contact"/>
  <button className="link full" data-help="dormant.quiet" disabled={busy} onClick={async()=>{if(await save({...one.person,quiet:true}))choose('')}}><BellOff size={16}/>Ne plus le recontacter</button></Sheet>;
 return <Sheet title="Clients à recontacter"><p className="hint">Leur dernier travail est ancien, et rien n’est prévu avec eux. Écris seulement à tes propres clients, pour un service du même genre.</p>
  <div className="tabs" data-help="dormant.since">{[12,24].map(n=><button key={n} className={months===n?'on':''} aria-pressed={months===n} onClick={()=>since(n)}>{'Plus de '+n+' mois'}</button>)}</div>
  <Long items={list}>{({person,last})=><button key={person.id} className="clientline" data-help="dormant.line" onClick={()=>choose(person.id)}><Avatar name={person.name}/><span className="grow"><b>{person.name}</b><small>{last.label+' · '+pretty(last.date)}</small></span><ChevronRight size={17}/></button>}</Long>
  {!list.length&&<Empty title="Personne à recontacter" icon={MoonStar}>Tous tes clients ont eu un travail récent, ou ont une suite prévue.</Empty>}
  {rows.people.some(p=>p.quiet)&&<p className="hint">Les clients qui ont refusé ces messages ne sont pas dans cette liste.</p>}
  <button className="btn outline full" data-help="sheet.close" onClick={()=>show(null)}>Fermer</button></Sheet>
}
// Les fiches à effacer, parce que rien n'en parle plus depuis trois ans. Chacune s'ouvre d'abord : c'est l'artisan qui décide.
export function SilentSheet(){
 const {rows,day,show}=useWork(),list=silent(rows,day);
 return <Sheet title="Prospects oubliés"><p className="hint">Rien ne parle plus d’eux depuis trois ans. Leur nom et leur téléphone ne se gardent pas plus longtemps sans raison{'\u00a0'}: ouvre chaque fiche, puis efface-la. Si vous êtes encore en contact, note un échange.</p>
  <Long items={list}>{({person,last})=><button key={person.id} className="clientline" data-help="silent.line" onClick={()=>show({type:'contact',id:person.id})}><Avatar name={person.name}/><span className="grow"><b>{person.name}</b><small>{'Dernière trace le '+pretty(last)}</small></span><ChevronRight size={17}/></button>}</Long>
  {!list.length&&<Empty title="Aucun prospect oublié" icon={MoonStar}>Tous tes prospects ont donné des nouvelles depuis moins de trois ans.</Empty>}</Sheet>
}
export function TwinsSheet(){
 const {rows,show}=useWork(),groups=twins(rows);
 return <Sheet title="Fiches en double"><p className="hint">Ces fiches ont le même téléphone, le même e-mail, ou le même nom dans la même ville. Garde celle qui a le plus de dossiers, et supprime celle qui n’en a aucun.</p>
  {groups.map(({people})=><section key={people[0].id} className="subsection" data-help="twins.line">{people.map(p=>{const count=linked(rows,p.id);return <button key={p.id} className="clientline" onClick={()=>show({type:'contact',id:p.id})}><Avatar name={p.name}/><span className="grow"><b>{p.name}</b><small>{[p.phone,p.email,p.city].filter(Boolean).join(' · ')}</small></span><strong>{count?count+(count>1?' dossiers':' dossier'):'Vide'}</strong><ChevronRight size={17}/></button>})}</section>)}
  {!groups.length&&<Empty title="Aucun doublon" icon={GitMerge}>Tes fiches clients sont toutes différentes.</Empty>}</Sheet>
}
export function StagesSheet(){
 const {company,saveCompany,show}=useWork(),[list,edit]=useState<Stage[]>(()=>stagesOf(company)),[info,tell]=useState<Message|null>(null);
 async function submit(e:FormEvent){
  e.preventDefault();
  const problem=await saveCompany({...company,stages:list.map(s=>({...s,label:s.label.trim()}))},'Étapes enregistrées');
  if(problem)tell({text:problem,error:true});else show(null);
 }
 return <Sheet title="Mes étapes"><form className="form" onSubmit={submit}><p className="hint">Ce que traverse une demande, de la première à la dernière étape avant ta réponse. Une étape effacée renvoie ses affaires dans la première.</p>
  {list.map((s,i)=><div className="row-edit" key={s.id}><label data-help="stages.name">{'Étape '+(i+1)}<input required maxLength={40} value={s.label} onChange={e=>edit(list.map(x=>x.id===s.id?{...x,label:e.target.value}:x))}/></label>
   {list.length>1&&<button type="button" className="iconbtn danger" data-help="stages.drop" aria-label={'Enlever l’étape '+(i+1)} onClick={()=>edit(list.filter(x=>x.id!==s.id))}><Trash2/></button>}</div>)}
  {list.length<12&&<button type="button" className="btn outline" data-help="stages.add" onClick={()=>edit([...list,{id:crypto.randomUUID().slice(0,8),label:''}])}><Plus/>Ajouter une étape</button>}
  <Notice message={info}/><button className="btn primary full" data-help="stages.save">Enregistrer</button></form></Sheet>
}
