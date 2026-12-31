'use client';
import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {CalendarOff,Check,ChevronLeft,ChevronRight,Download,History,MapPinned,Plus,Send,Trash2,UserPlus,X} from 'lucide-react';
import {csv,download,relative} from './activity';
import {BranchSelect} from './BranchSelect';
import {Compose} from './Compose';
import {awaySoon,hoursOf,hoursTable,mateName,talk} from './crew';
import {answers,newRow,titleOf,type Row} from './kinds';
import {cap,pretty,readable,shift,shortDate,today,week,type Entry,type Visit} from './model';
import {fieldName} from './outbox';
import {parisTime} from './paris';
import {lockOf,type FeatureId} from './plans';
import {RecordLine} from './Records';
import {baseOf,optionsOf,rightsText,roleIds,roleNames,roleTexts,type Option,type Role} from './roles';
import type {Mate} from './scope';
import {Avatar,Empty,Long,Notice,Sheet,useRole,useWork,type Message} from './ui';

// L'équipe : qui en fait partie, ses absences, ses heures et ses messages. Le serveur décide de tout, l'écran montre ce qu'il a répondu.
export type Invite={id:string;email:string;name:string;role:Role;rights:string;branch:string;expires:number};
type Roster={members:(Mate&{rights:string;email?:string})[];invites?:Invite[];limit?:number};
const useLock=(feature:FeatureId)=>{const {rights}=useWork();return rights?lockOf(rights,feature):''};
const roleOf=(role:string)=>{const base=baseOf(role);return base?roleNames[base]:'Sans rôle'},dayOf=(at:number)=>today(new Date(at));
// Les adresses et les invitations ne sont pas dans les fiches : la page les demande quand elle s'ouvre, à qui gère l'équipe.
function useRoster(known:Roster|null=null){
 const {act,team=[]}=useWork(),{may}=useRole(),manages=may('team'),[roster,set]=useState(known),[problem,tell]=useState('');
 const ask=useCallback(async(body:object)=>{const {data,problem}=await act<Roster>('/api/team',body,'members');if(data)set(data);tell(problem);return problem},[act]);
 // « team » change quand quelqu'un arrive, part ou change de rôle : la liste se redemande.
 useEffect(()=>{if(!manages)return;const timer=window.setTimeout(()=>void ask({action:'see'}));return ()=>window.clearTimeout(timer)},[manages,ask,team]);
 return {roster,problem,ask};
}
const tabs=['Personnes','Absences','Heures','Messages'];
export function Team(){
 const {me}=useRole(),{keepPrefs,rows}=useWork(),[tab,turn]=useState(0),last=rows.more.post.reduce((n,p)=>Math.max(n,Date.parse(p.at)||0),0),fresh=tab===3&&last>me.prefs.seen;
 // Ouvrir les messages les marque comme lus, sur tous ses appareils.
 useEffect(()=>{if(!fresh)return;const timer=window.setTimeout(()=>void keepPrefs({seen:last}),800);return ()=>window.clearTimeout(timer)},[fresh,last,keepPrefs]);
 return <section className="card pad team"><div className="tabs" data-help="team.tabs">{tabs.map((name,i)=><button key={name} className={tab===i?'on':''} aria-pressed={tab===i} onClick={()=>turn(i)}>{name}</button>)}</div>
  {[<People key="0"/>,<Absences key="1"/>,<HoursTab key="2"/>,<Talk key="3"/>][tab]}</section>
}
export function People({known}:{known?:Roster}){
 const {team=[],show,busy}=useWork(),{may,me}=useRole(),{roster,problem,ask}=useRoster(known),manages=may('team'),[leaving,ask2]=useState(false),lock=useLock('team');
 return <><div className="section-title"><h2>Ton équipe <span className="count">{team.length}</span></h2>{manages&&<button className="btn primary compact" data-help="team.invite" onClick={()=>show({type:'invite'})}><UserPlus/>Inviter</button>}</div>
  {team.map(m=>{const text=<><Avatar name={m.name||'?'}/><span className="grow"><b>{(m.name||'Sans nom')+(m.id===me.id?' (toi)':'')}</b><small>{roleOf(m.role)}{m.branch&&<><em>·</em>{m.branch}</>}</small></span></>;
   return manages?<button key={m.id} className="clientline" data-help="team.line" onClick={()=>show({type:'member',id:m.id})}>{text}<ChevronRight size={17}/></button>:<div key={m.id} className="clientline">{text}</div>})}
  {manages&&!!roster?.invites?.length&&<><h3>Invitations en attente</h3>{roster.invites.map(i=><div className="clientline" key={i.id}><Avatar name={i.name}/><span className="grow"><b>{i.name}</b><small>{i.email}<em>·</em>{roleOf(i.role)}<em>·</em>{'jusqu’au '+shortDate(dayOf(i.expires))}</small></span>
   <button className="iconbtn danger" data-help="team.cancel" aria-label={'Annuler l’invitation de '+i.name} disabled={busy} onClick={()=>void ask({action:'cancel',id:i.id})}><Trash2/></button></div>)}</>}
  {manages&&<p className="hint">{lock||(roster?.limit?'Ta formule compte jusqu’à '+roster.limit+(roster.limit>1?' personnes':' personne')+', invitations comprises.':'Chacun se connecte avec sa propre adresse e-mail. Ne partage jamais un code de connexion.')}</p>}
  {problem&&<p className="errorblock" role="alert">{problem}</p>}
  {manages&&may('profile')&&<button className="btn outline full" data-help="branches.open" onClick={()=>show({type:'branches'})}><MapPinned/>Mes agences</button>}
  {!may('close')&&team.length>1&&(leaving?<div className="unsaved" role="alert" data-help="team.leave"><strong>Quitter cette équipe&nbsp;?</strong><p>Tu ne verras plus ses fiches. Ce que tu y as noté reste à l’entreprise, avec ton nom.</p>
   <div className="tools split"><button className="btn outline" onClick={()=>ask2(false)}>Rester</button><Leave id={me.id}/></div></div>:<button className="link full" data-help="team.leave" onClick={()=>ask2(true)}>Quitter l’équipe</button>)}</>
}
function Leave({id}:{id:string}){
 const {act,reload}=useWork(),[problem,tell]=useState('');
 return <><button className="btn delete" data-help="team.leave" onClick={async()=>{const {problem}=await act('/api/team',{action:'remove',id},'');if(problem)tell(problem);else reload()}}>Quitter</button>{problem&&<p className="errorblock" role="alert">{problem}</p>}</>
}
// Le rôle, puis ce qui s'ajoute ou s'enlève pour cette personne seulement.
function RolePick({role,pick,chosen,choose}:{role:Role;pick:(role:Role)=>void;chosen:Partial<Record<Option,boolean>>;choose:(next:Partial<Record<Option,boolean>>)=>void}){
 const {may}=useRole(),lock=useLock('permissions');
 return <><label data-help="team.role">Rôle<select value={role} onChange={e=>{pick(e.target.value as Role);choose({})}}>{roleIds.filter(id=>id!=='gerant'||may('close')).map(id=><option key={id} value={id}>{roleNames[id]}</option>)}</select></label>
  <p className="hint">{roleTexts[role]}</p>
  {role!=='gerant'&&role!=='comptable'&&<details className="restore-list" data-help="team.rights"><summary>Permissions de cette personne</summary><div className="form">
   {lock?<p className="hint">{lock}</p>:optionsOf(role+rightsText(role,chosen)).map(({id,name,on})=><label className="check" key={id}><input type="checkbox" checked={on} onChange={e=>choose({...chosen,[id]:e.target.checked})}/>{name}</label>)}</div></details>}</>
}
// L'invitation est faite. Le message est prêt, et c'est l'artisan qui l'envoie.
export function InviteReady({invite}:{invite:Invite}){
 const {company}=useWork(),site=typeof window==='undefined'?'':window.location.origin;
 return <Sheet title="Prévenir la personne"><p className="info" role="status">{invite.name+' peut maintenant se connecter avec son adresse. Envoie-lui ce message.'}</p>
  <Compose person={{id:invite.id,phone:'',email:invite.email}} subject={'Rejoins l’équipe de '+company.name} body={'Bonjour '+invite.name+',\n\nJe t’invite à rejoindre '+company.name+' sur Arwetowa.\n\n1. Ouvre '+site+'\n2. Connecte-toi avec cette adresse\u00a0: '+invite.email+'\n3. Touche «\u00a0Rejoindre\u00a0».\n\nL’invitation est valable jusqu’au '+pretty(dayOf(invite.expires))+'.\n\n'+company.contact}/></Sheet>
}
export function InviteSheet(){
 const {show}=useWork(),{roster,ask}=useRoster(),lock=useLock('team'),[email,write]=useState(''),[name,call]=useState(''),[role,pick]=useState<Role>('terrain'),[chosen,choose]=useState<Partial<Record<Option,boolean>>>({}),[branch,place]=useState(''),[busy,wait]=useState(false),[info,tell]=useState<Message|null>(null),[sent,made]=useState(false);
 const invite=sent?roster?.invites?.find(i=>i.email===email.trim().toLowerCase()):undefined;
 async function submit(e:FormEvent){
  e.preventDefault();wait(true);tell(null);
  const problem=await ask({action:'invite',email,name:name.trim(),role,rights:rightsText(role,chosen),branch});
  wait(false);if(problem)tell({text:problem,error:true});else made(true);
 }
 if(invite)return <InviteReady invite={invite}/>;
 return <Sheet title="Inviter une personne">{lock?<><p className="info">{lock}</p><button className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button></>:<form className="form" onSubmit={submit}>
  <label data-help="team.name">Son nom<input required maxLength={80} value={name} onChange={e=>call(e.target.value)} autoComplete="off"/></label>
  <label data-help="team.mail">Son adresse e-mail<input required type="email" maxLength={254} value={email} onChange={e=>{write(e.target.value);tell(null)}} autoComplete="off" autoCapitalize="none"/></label>
  <RolePick role={role} pick={pick} chosen={chosen} choose={choose}/><BranchSelect value={branch} set={place} help="team.branch"/>
  <Notice message={info}/><button className="btn primary full" data-help="team.send" disabled={busy}><UserPlus/>Inviter</button></form>}</Sheet>
}
export function MemberSheet({id}:{id:string}){
 const {team=[],busy,act,reload,show}=useWork(),{may,me,on}=useRole(),mate=team.find(m=>m.id===id),base=baseOf(mate?.role??'')||'terrain';
 const [name,call]=useState(mate?.name??''),[role,pick]=useState<Role>(base),[chosen,choose]=useState<Partial<Record<Option,boolean>>>(()=>Object.fromEntries(optionsOf(mate?.role??'').map(o=>[o.id,o.on]))),[branch,place]=useState(mate?.branch??''),[cost,price]=useState(mate?.hourly?String(mate.hourly/100).replace('.',','):''),[info,tell]=useState<Message|null>(null),[sure,ask]=useState(false);
 if(!mate)return <Sheet title="Personne introuvable"><p>Cette personne n’est plus dans ton équipe.</p></Sheet>;
 // Un responsable ne touche pas à un administrateur.
 const fixed=base==='gerant'&&!may('close');
 async function send(body:object){tell(null);const {problem}=await act('/api/team',body,'members');if(problem)tell({text:problem,error:true});else{reload();show(null)}}
 function submit(e:FormEvent){
  e.preventDefault();const hourly=cost.trim()?Math.round(Number(cost.replace(',','.'))*100):0;
  if(!Number.isFinite(hourly)||hourly<0||hourly>1_000_000)return tell({text:'Vérifie le coût d’une heure.',error:true});
  void send({action:'change',id,name:name.trim(),role,rights:rightsText(role,chosen),hourly,branch});
 }
 return <Sheet title={fixed?'Membre de l’équipe':'Modifier une personne'}>{fixed?<><h2>{mate.name}</h2><p>{roleOf(mate.role)+'. Seul un administrateur change cette fiche.'}</p></>:<form className="form" onSubmit={submit}>
  <label data-help="team.name">Son nom<input required maxLength={80} value={name} onChange={e=>call(e.target.value)} autoComplete="off"/></label>
  <RolePick role={role} pick={pick} chosen={chosen} choose={choose}/><BranchSelect value={branch} set={place} help="team.branch"/>
  {on('profit')&&<label data-help="team.cost">Coût d’une heure (€)<input inputMode="decimal" maxLength={8} value={cost} onChange={e=>price(e.target.value)} placeholder="Salaire et cotisations"/></label>}
  <Notice message={info}/><button className="btn primary full" data-help="team.save" disabled={busy}><Check/>Enregistrer</button></form>}
  {!fixed&&id!==me.id&&(sure?<div className="unsaved" role="alert" data-help="team.remove"><strong>{'Retirer '+mate.name+' de l’équipe\u00a0?'}</strong><p>Son accès s’arrête tout de suite, sur tous ses appareils. Ce que cette personne a noté reste, avec son nom.</p>
   <div className="tools split"><button className="btn outline" onClick={()=>ask(false)}>Garder</button><button className="btn delete" onClick={()=>void send({action:'remove',id})}>Retirer</button></div></div>
   :<button className="link full danger" data-help="team.remove" onClick={()=>ask(true)}><Trash2 size={16}/>Retirer de l’équipe</button>)}</Sheet>
}
export function BranchesSheet(){
 const {company,saveCompany,show,busy}=useWork(),lock=useLock('branches'),[list,set]=useState(company.branches.length?company.branches:['']),[problem,tell]=useState('');
 async function submit(e:FormEvent){
  e.preventDefault();const branches=[...new Set(list.map(n=>n.trim()).filter(Boolean))],problem=await saveCompany({...company,branches},'Agences enregistrées');
  if(problem)tell(problem);else show(null);
 }
 return <Sheet title="Mes agences">{lock?<p className="info">{lock}</p>:<form className="form" onSubmit={submit}><p className="hint">Une agence sert à trier le planning et l’équipe. Toute l’entreprise garde les mêmes clients et les mêmes factures.</p>
  {list.map((name,i)=><div className="line-end" key={i}><label data-help="branches.name">{'Agence '+(i+1)}<input maxLength={40} value={name} onChange={e=>set(list.map((n,k)=>k===i?e.target.value:n))}/></label><button type="button" className="iconbtn danger" data-help="branches.drop" aria-label={'Enlever l’agence '+(i+1)} onClick={()=>set(list.filter((_,k)=>k!==i))}><Trash2/></button></div>)}
  {list.length<10&&<button type="button" className="btn outline" data-help="branches.more" onClick={()=>set([...list,''])}><Plus/>Ajouter une agence</button>}
  {problem&&<p className="errorblock" role="alert">{problem}</p>}<button className="btn primary full" data-help="branches.save" disabled={busy}><Check/>Enregistrer</button></form>}</Sheet>
}

const spanText=({from,to}:Row<'leave'>)=>from===to?'le '+shortDate(from):'du '+(from.slice(0,7)===to.slice(0,7)?String(+from.slice(8)):shortDate(from))+' au '+shortDate(to);
// 7 h 30 dans une case étroite.
const brief=(n:number)=>Math.floor(n/60)+'h'+(n%60?String(n%60).padStart(2,'0'):'');
export function Absences(){
 const {rows,day,show,team=[],former=[]}=useWork(),{me,can}=useRole(),office=can('leave',true),[who,pick]=useState(me.id),list=awaySoon(rows,day),past=rows.more.leave.filter(l=>!list.includes(l));
 const line=(l:Row<'leave'>)=><RecordLine key={l.id} row={l} sub={mateName(l.who,team,former)+' · '+spanText(l)} end={<span className={l.state==='demande'?'alert-text':''}>{answers[l.state]}</span>}/>;
 const several=office&&team.length>1,note=can('leave')&&<button className="btn primary compact" data-help="leave.ask" onClick={()=>show({type:'record',row:newRow('leave',{from:day,to:day,who:office?who:me.id,state:office?'ok':'demande'})})}><CalendarOff/>{office?'Noter':'Demander'}</button>;
 return <><div className="section-title"><h2>Absences</h2>{!several&&note}</div>
  {several&&<div className="line-end"><label data-help="leave.who">Noter pour<select value={who} onChange={e=>pick(e.target.value)}>{team.map(m=><option key={m.id} value={m.id}>{m.name||'Sans nom'}</option>)}</select></label>{note}</div>}
  {list.map(line)}{!list.length&&<Empty title="Aucune absence prévue" icon={CalendarOff}>{office?'Note un congé, ou attends la demande d’un collègue.':'Demande un congé ici. Ton responsable répond, et le planning le montre.'}</Empty>}
  {past.length>0&&<details className="restore-list" data-help="leave.past"><summary>{'Passées et refusées ('+past.length+')'}</summary><Long items={past}>{line}</Long></details>}
  <p className="hint">N’écris jamais de motif médical ici. «&nbsp;Autre absence&nbsp;» suffit.</p></>
}
// Sur la fiche d'une absence : qui, et la réponse du bureau.
export function LeaveSection({row}:{row:Row<'leave'>}){
 const {team=[],former=[],save,busy}=useWork(),{can}=useRole(),answer=(state:'ok'|'non')=>void save({...row,state});
 return <><dl className="values"><div><dt>Personne</dt><dd>{mateName(row.who,team,former)}</dd></div><div><dt>Réponse</dt><dd>{answers[row.state]}</dd></div></dl>
  {can('leave',true)&&<div className="tools split">{row.state!=='ok'&&<button className="btn primary" data-help="leave.yes" disabled={busy} onClick={()=>answer('ok')}><Check/>Accorder</button>}{row.state!=='non'&&<button className="btn outline" data-help="leave.no" disabled={busy} onClick={()=>answer('non')}><X/>Refuser</button>}</div>}</>
}
export function HoursTab(){
 const {rows,day,team=[],former=[]}=useWork(),{may,me,on}=useRole(),office=may('everything'),[from,go]=useState(()=>week(day)[0]),dates=week(from),list=hoursOf(rows,office?team:team.filter(m=>m.id===me.id),office?former:[],from);
 if(!on('profit'))return <Empty title="Le chrono n’est pas allumé">Allume le module Rentabilité dans les réglages&nbsp;: chacun note alors le temps passé sur ses travaux.</Empty>;
 return <><div className="month-jump" data-help="hours.week"><button className="iconbtn" aria-label="Semaine précédente" onClick={()=>go(shift(from,-7))}><ChevronLeft/></button><b>{shortDate(dates[0])} au {shortDate(dates[6])}</b><button className="iconbtn" aria-label="Semaine suivante" onClick={()=>go(shift(from,7))}><ChevronRight/></button></div>
  {list.map(h=><div className="hours" key={h.id} data-help="hours.line"><div className="section-title"><h3>{h.name||'Sans nom'}</h3><b>{h.total?readable(h.total):'—'}</b></div>
   <div className="week-hours">{h.days.map((n,i)=><span key={i}><small>{cap(pretty(dates[i],{weekday:'short'}).replace('.',''))}</small><b>{n?brief(n):'–'}</b></span>)}</div>
   {h.open>0&&<p className="hint">{h.open>1?h.open+' chronos encore ouverts ne comptent pas.':'Un chrono encore ouvert ne compte pas.'}</p>}</div>)}
  <button className="btn outline full" data-help="hours.csv" onClick={()=>download('Arwetowa-heures-'+dates[0]+'.csv',csv(hoursTable(rows,office?team:list.map(({id,name})=>team.find(m=>m.id===id)??{id,name,role:'',branch:''}),former,dates[0],dates[6]).filter((l,i)=>office||!i||l[1]===list[0]?.name)),'text/csv;charset=utf-8')}><Download/>Exporter la semaine en CSV</button>
  <p className="hint">Ces heures viennent des chronos et des temps écrits sur les travaux. {office?'Préviens chaque personne avant de t’en servir pour contrôler son temps de travail.':'Tes responsables les voient.'}</p></>
}
// Les messages de toute l'équipe, ou ceux d'un seul travail.
function Messages({visit=''}:{visit?:string}){
 const {rows,day,team=[],former=[],save,busy,show}=useWork(),{me,can}=useRole(),[text,write]=useState(''),list=visit?talk(rows,visit):talk(rows),jobs=new Map(rows.visits.map(v=>[v.id,v]));
 return <><ol className="talk">{list.slice(-40).map(p=>{const date=dayOf(Date.parse(p.at)),job=!visit&&jobs.get(p.visitId);return <li key={p.id} className={p.who===me.id?'mine':''}><p>{p.text}</p><small>{(p.who===me.id?'Toi':mateName(p.who,team,former))+' · '+relative(date,day)+' à '+parisTime(p.at)}</small>
   {(job||can('post',true))&&<div className="tools">{job&&<button className="link" data-help="job.line" onClick={()=>show({type:'detail',id:job.id})}>{job.label}</button>}
   {can('post',true)&&<button className="link" data-help="entry.remove" aria-label={'Supprimer le message\u00a0: '+titleOf(p).slice(0,40)} onClick={()=>show({type:'remove',row:p})}><Trash2 size={16}/></button>}</div>}</li>})}</ol>
  {!list.length&&<p className="muted">{visit?'Aucun message sur ce travail.':'Aucun message pour l’instant.'}</p>}
  {can('post')&&<form className="form" data-passing="" onSubmit={async e=>{e.preventDefault();if(text.trim()&&await save(newRow('post',{visitId:visit,text:text.trim(),who:me.id,at:new Date().toISOString()})))write('')}}>
   <label data-help="talk.text">{visit?'Écrire à l’équipe sur ce travail':'Écrire à toute l’équipe'}<textarea rows={2} maxLength={1000} value={text} onChange={e=>write(e.target.value)}/></label>
   <button className="btn primary full" data-help="talk.send" disabled={busy||!text.trim()}><Send/>Envoyer à l’équipe</button></form>}</>
}
export const Talk=()=><><h2>Messages</h2><p className="hint">Toute l’équipe les lit. Tes clients ne les voient jamais.</p><Messages/></>;
export function JobTalk({v}:{v:Visit}){
 const {rows}=useWork(),n=talk(rows,v.id).length;
 return <details className="restore-list" data-help="talk.job" open={n>0}><summary>{n?'Messages de l’équipe ('+n+')':'Écrire à l’équipe'}</summary><Messages visit={v.id}/></details>
}
// Qui a changé quoi sur une fiche. Le serveur n'a gardé que le nom des cases, jamais ce qu'elles contenaient.
type Change={who:string;at:number;what:string};
export function HistorySheet({id}:{id:string}){
 const {act}=useWork(),[list,set]=useState<Change[]|null>(null),[problem,tell]=useState('');
 useEffect(()=>{let on=true;void act<{changes:Change[]}>('/api/team',{action:'history',id},'changes').then(({data,problem})=>{if(!on)return;if(data)set(data.changes);tell(problem)});return ()=>{on=false}},[act,id]);
 return <Sheet title="Historique des modifications">{!list&&!problem&&<p role="status">Lecture de l’historique…</p>}{problem&&<p className="errorblock" role="alert">{problem}</p>}{list&&<Changes id={id} list={list}/>}</Sheet>
}
export function Changes({id,list}:{id:string;list:Change[]}){
 const {rows,team=[],former=[]}=useWork(),row=([...rows.visits,...rows.people,...rows.quotes,...rows.tasks,...rows.devices,...rows.expenses,...Object.values(rows.more).flat()] as Entry[]).find(r=>r.id===id);
 const told=(what:string)=>what==='+'?'Fiche créée':what==='-'?'Fiche supprimée':!what?'Enregistrée sans changement':'Changé\u00a0: '+[...new Set(what.split(',').map(key=>row?fieldName(row.kind,key):'').filter(Boolean))].join(', ');
 return <>{list.map((c,i)=><div className="clientline" key={i} data-help="history.line"><span className="tile"><History/></span><span className="grow"><b>{mateName(c.who,team,former)}</b><small>{told(c.what)}</small></span><small>{shortDate(dayOf(c.at))+' '+parisTime(new Date(c.at).toISOString())}</small></div>)}
  {!list.length&&<p className="muted">Aucun changement noté. L’historique commence dès que l’équipe compte deux personnes, et dure douze mois.</p>}</>
}
