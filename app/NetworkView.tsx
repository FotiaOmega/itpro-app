'use client';
import {useState,type FormEvent} from 'react';
import {Handshake,Send,UsersRound} from 'lucide-react';
import {Compose} from './Compose';
import type {Company} from './company';
import {newRow,relayStates,type Row} from './kinds';
import {pretty,shortDate} from './model';

import {MissionList} from './MissionView';
import {NewButton,RecordLine,RecordList} from './Records';
import {ClientLine,filterPeople} from './screens';
import {Empty,Long,SearchBox,Sheet,useLock,useRole,useWork} from './ui';

// L'entraide : ses confrères, et les chantiers qu'on leur passe. Le client dit oui d'abord : ses coordonnées sont à lui.
export function NetworkPanel(){
 const {rows,show,getPerson}=useWork(),{can}=useRole(),relays=[...rows.more.relay].sort((a,b)=>b.date.localeCompare(a.date)),missions=rows.more.errand,name=(r:Row<'relay'>)=>rows.more.mate.find(m=>m.id===r.mateId)?.label??'Un confrère';
 return <div className="board"><section className="card pad" data-help="errands.list"><div className="section-title"><h2>Travaux confiés <span className="count">{missions.length}</span></h2></div>
   <Long items={missions}>{m=><MissionList key={m.id} items={[m]}/>}</Long>
   {!missions.length&&<Empty title="Aucun travail confié" icon={Handshake}>Ton client reste le tien, un confrère fait le travail. Ouvre la fiche du travail, puis touche «&nbsp;Confier&nbsp;»&nbsp;: il reçoit l’adresse, le matériel et les plans, sans aucun prix.</Empty>}</section>
  <section className="card pad"><div className="section-title"><h2>Chantiers transmis <span className="count">{relays.length}</span></h2>{can('relay')&&<button className="btn primary compact" data-help="relay.new" onClick={()=>show({type:'relay',id:''})}><Handshake/>Passer un chantier</button>}</div>
   <Long items={relays}>{r=><RecordLine key={r.id} row={r} sub={[getPerson(r.clientId)?.name,name(r),shortDate(r.date)].filter(Boolean).join(' · ')}/>}</Long>
   {!relays.length&&<Empty title="Aucun chantier transmis" icon={Handshake}>Trop de travail, ou pas ton métier&nbsp;? Passe le chantier à un confrère en qui tu as confiance. Ton client est servi, et ton confrère s’en souvient.</Empty>}</section>
  <section className="card pad"><div className="section-title"><h2>Mes confrères <span className="count">{rows.more.mate.length}</span></h2><NewButton kind="mate" row={()=>newRow('mate')}/></div>
   <RecordList items={rows.more.mate} none={['Aucun confrère','Ajoute ceux à qui tu fais confiance, avec leur métier et leur commune.']}/></section></div>
}
// Le message part de l'artisan. Il ne contient ni le nom, ni le téléphone du client : le confrère les lit quand il prend le chantier.
const relayText=(company:Company,need:string,city:string,link:string)=>'Bonjour,\n\nJ’ai un chantier pour vous'+(city?' à '+city:'')+'\u00a0:\n'+need+'\n\nLe client est d’accord. Pour le prendre et avoir ses coordonnées\u00a0:\n'+link+'\n\nMerci,\n'+[...new Set([company.contact,company.name])].join(' · ')+(company.phone?'\n'+company.phone:'');
type Made={token:string;id:string};
// « ask » : la demande d'où vient ce chantier. Son texte et ses photos sont repris.
export function RelaySheet({id,ask='',ready=null}:{id:string;ask?:string;ready?:Made|null}){
 const {rows,getPerson,company,act,show,reload}=useWork(),lock=useLock('network'),p=getPerson(id),from=rows.more.ask.find(a=>a.id===ask),[text,search]=useState(''),[need,write]=useState(from?.text.slice(0,1000)??''),[mate,pick]=useState(''),[agreed,say]=useState(false),[made,set]=useState(ready),[problem,tell]=useState(''),[working,wait]=useState(false);
 if(lock)return <Sheet title="Passer un chantier"><p className="info">{lock}</p><button className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button></Sheet>;
 if(!p){
  const list=filterPeople(rows,text).slice(0,12);
  return <Sheet title="Passer un chantier"><p>Choisis le client qui en a besoin.</p><SearchBox value={text} set={search} placeholder="Nom, ville ou téléphone"/>{list.map(x=><ClientLine key={x.id} p={x} open={()=>show({type:'relay',id:x.id})}/>)}{!list.length&&<Empty title="Aucun client trouvé">Ajoute d’abord sa fiche.</Empty>}</Sheet>
 }
 const friend=rows.more.mate.find(m=>m.id===mate);
 async function submit(e:FormEvent){
  e.preventDefault();wait(true);tell('');
  const {data,problem}=await act<Made>('/api/relay',{action:'make',client:p!.id,mate,need:need.trim(),agreed,shots:from?.shots??[]},'token');wait(false);
  if(data){set(data as Made);reload()}else tell(problem);
 }
 if(made)return <Sheet title="Le lien est prêt"><p className="info">Ton confrère voit le besoin et la commune. Le nom et le téléphone de {p.name} s’affichent quand il prend le chantier, et tu es prévenu.</p>
  <Compose person={friend?{id:p.id,phone:friend.phone,email:friend.mail}:undefined} subject="Un chantier pour vous" body={relayText(company,need.trim(),p.city,(typeof location==='undefined'?'':location.origin)+'/entraide#'+made.token)}/></Sheet>;
 return <Sheet title="Passer un chantier" back={()=>show({type:'contact',id:p.id})}><h2>{p.name}</h2><form className="form" onSubmit={submit}>
  <label data-help="relay.mate">À quel confrère<select value={mate} onChange={e=>pick(e.target.value)}><option value="">Quelqu’un d’autre</option>{rows.more.mate.map(m=><option key={m.id} value={m.id}>{[m.label,m.job].filter(Boolean).join(', ')}</option>)}</select></label>
  <label data-help="relay.need">Ce qu’il lui faut<textarea rows={4} required maxLength={1000} value={need} onChange={e=>write(e.target.value)} placeholder="Ex. Tableau électrique à refaire, maison de 1970"/></label><small className="hint">N’écris pas son nom ni son téléphone ici.</small>
  <label className="check" data-help="relay.agreed"><input type="checkbox" required checked={agreed} onChange={e=>say(e.target.checked)}/>Mon client est d’accord pour que je donne ses coordonnées à ce confrère</label>
  {!!from?.shots.length&&<p className="hint">{from.shots.length>1?'Les '+from.shots.length+' photos jointes à sa demande partent avec.':'La photo jointe à sa demande part avec.'}</p>}
  {problem&&<p className="errorblock" role="alert">{problem}</p>}<button className="btn primary full" data-help="relay.make" disabled={working||!agreed}><Send/>Préparer le lien</button></form></Sheet>
}
// Sur la fiche d'un chantier transmis : où il en est, et de quoi le reprendre.
export function RelayPart({row:r}:{row:Row<'relay'>}){
 const {act,reload,msg,rows}=useWork(),{can}=useRole(),[problem,tell]=useState(''),[working,wait]=useState(false),mate=rows.more.mate.find(m=>m.id===r.mateId);
 async function back(){wait(true);const {data,problem}=await act('/api/relay',{action:'back',relay:r.id},'');wait(false);if(data){msg('Chantier repris');reload()}else tell(problem)}
 return <><p>{[mate?'Transmis à '+mate.label:'Transmis',relayStates[r.state].toLowerCase()+(r.answered?' le '+pretty(r.answered):'')].join(', ')+'.'}</p>{problem&&<p className="errorblock" role="alert">{problem}</p>}
  {can('relay')&&(r.state==='envoye'||r.state==='refuse')&&<button className="btn outline full" data-help="relay.back" disabled={working} onClick={()=>void back()}><UsersRound/>Reprendre ce chantier</button>}</>
}
