'use client';
import {useEffect,useRef,useState} from 'react';
import {Camera,PenLine,RefreshCw} from 'lucide-react';
import {relative} from './activity';
import {useNote} from './assist';
import {ReportForm} from './forms';
import {PhotoBox} from './PhotosView';
import type {Shot} from './photos';
import {readable,today} from './model';
import {parisTime} from './paris';
import {already,pocket,written,type Day,type Job,type Report,type Said} from './pocket';
import {Contacts} from './ui';
import {useFilm,type Album} from './useAlbum';
import {jobFor,placeName} from './words';

const moment=(at:number,day:string)=>relative(today(new Date(at)),day).toLowerCase()+' à '+parisTime(new Date(at).toISOString());
// Un écran en remplace un autre : son titre reçoit le focus, le lecteur d'écran l'annonce et la page revient en haut.
const announce=(title:HTMLElement|null)=>title?.focus();
// Un compte rendu que la fiche a retenu ne part pas seul : l'écran ne le promet pas.
const Waiting=({r}:{r:Report})=><div className="info" role="status">Compte rendu gardé sur cet appareil. {r.problem?'Il ne partira pas tout seul\u00a0: ouvre cette fiche au retour du réseau.':'Il partira au retour du réseau.'}</div>;

// Ce que voit l'artisan quand le serveur ne répond pas : sa journée, telle que l'appareil l'a gardée, et de quoi terminer un travail.
// « hold » : pendant qu'il écrit un compte rendu, ni le réseau revenu ni la vérification de sa session ne remplacent cet écran.
export function PocketView({about,reports,day,trying,retry,hold}:{about:Day;reports:Report[];day:string;trying:boolean;retry:()=>void;hold:(on:boolean)=>void}){
 const root=useRef<HTMLDivElement>(null),[writing,write]=useState<Job|null>(null),[framing,frame]=useState<Job|null>(null),words=jobFor(about.trade),{shots,add}=useFilm(about.space);
 // Gardée hier, la journée d'aujourd'hui est celle qui était prévue. Celle de demain n'est pas connue.
 const fresh=about.day===day;
 const on=(id:string)=>reports.find(r=>r.id===id),days=[...new Set(about.jobs.map(j=>j.date))].sort(),alone=reports.filter(r=>r.ready&&!about.jobs.some(j=>j.id===r.id));
 // Le bouton qui termine un travail, ou rien : celui de demain attend, celui qui a son compte rendu est fait.
 const act=(j:Job)=>on(j.id)?.ready||j.state!=='actif'&&j.date>day?'':on(j.id)?'Reprendre':'Terminer';
 useNote({report:!!writing,photos:!!framing,camera:!!about.photos,open:about.jobs.map(act).find(Boolean)??''});
 const open=(job:Job|null)=>{write(job);hold(!!job)},focus=(job:Job|null)=>{frame(job);hold(!!job)};
 // L'aperçu des applications ouvertes, sur le téléphone, ne montre pas les clients.
 useEffect(()=>{
  const cover=()=>{root.current?.toggleAttribute('data-away',document.hidden)};
  document.addEventListener('visibilitychange',cover);
  return ()=>document.removeEventListener('visibilitychange',cover);
 },[]);
 return <div className="pocket" ref={root}>{writing?<PocketReport job={writing} about={about} begun={on(writing.id)} close={()=>open(null)}/>:framing?<PocketPhotos job={framing} shots={shots} add={add} close={()=>focus(null)}/>:<>
  <h1 ref={announce} tabIndex={-1}>Pas de connexion</h1>
  <p>{fresh?'Voici ta journée et celle de demain, telles qu’elles étaient ':'Voici ta journée, telle qu’elle était '}{moment(about.at,day)}. Tes autres fiches reviennent avec le réseau.</p>
  <button className="btn outline full" data-help="offline.retry" onClick={retry} disabled={trying}><RefreshCw className={trying?'spin':''}/>Réessayer</button>
  {!about.jobs.length&&<p>{words.none} en cours, ni prévu{words.e} aujourd’hui{fresh&&' ou demain'}.</p>}
  <div data-help="pocket.day">{days.map(date=><section key={date}><h2>{relative(date,day)}</h2>
   {about.jobs.filter(j=>j.date===date).map(j=>{
    const report=on(j.id),waiting=shots.filter(s=>s.visit===j.id).length;
    return <div key={j.id} className="next-job">
     <div className={'vline '+j.state}><span className="timecell"><b>{j.time}</b><small>{readable(j.minutes)}</small></span><span className="stripe"/>
      <span className="grow"><b>{j.label}</b><small>{j.name||'Client'}</small><small>{j.site||placeName(j.place,about.trade)}</small></span></div>
     <Contacts p={{phone:j.phone,email:''}} to={j.site} mail={false}>
      {act(j)&&<button className="btn primary" data-help="pocket.finish" onClick={()=>open(j)}><PenLine/>{act(j)}</button>}
      {about.photos&&<button className="btn outline compact" data-help="pocket.photos" onClick={()=>focus(j)}><Camera/>{'Photos'+(waiting?' · '+waiting:'')}</button>}
     </Contacts>
     {report?.ready&&<Waiting r={report}/>}
    </div>
   })}</section>)}</div>
  {alone.map(r=><section key={r.id}><h2>{relative(r.date,day)}</h2><p>{r.label} · {r.name||'Client'}</p><Waiting r={r}/></section>)}
 </>}</div>
}
// Des photos sans réseau : elles se gardent sous clé, et l'application les envoie quand elle s'ouvre.
export function PocketPhotos({job,shots,add,close}:{job:Job;shots:Shot[];add:Album['add'];close:()=>void}){
 return <>
  <h1 ref={announce} tabIndex={-1}>Photos</h1>
  <div><h2>{job.label}</h2><p>{job.name||'Client'}</p></div>
  <PhotoBox bare photos={shots} visit={job.id} stalled add={add}/>
  <p className="info" role="status">Gardées sur cet appareil, chiffrées. Elles partiront au retour du réseau. Celles déjà envoyées ne se voient pas ici.</p>
  <button type="button" className="btn outline full" data-help="pocket.back" onClick={close}>Retour</button>
 </>
}
export function PocketReport({job,about,begun,close}:{job:Job;about:Day;begun?:Report;close:()=>void}){
 const words=jobFor(about.trade);
 // Un brouillon commencé dans l'application l'a été avec le texte de la fiche sous les yeux, si elle n'a pas changé depuis.
 const [noted]=useState(()=>job.noted&&(!begun||!!begun.problem||begun.rev!==job.rev)),report=(said:Said,ready:boolean)=>written(about.space,{...job,noted},said,ready);
 function done(said:Said){
  if(begun?.ready)return already;
  if(!pocket.keepReport(report(said,true)))return 'Ton compte rendu n’a pas pu être gardé. Laisse cet écran ouvert et réessaie.';
  close();return '';
 }
 return <>
  <h1 ref={announce} tabIndex={-1}>Compte rendu</h1>
  <ReportForm blank={{work:'',signer:job.name,signature:''}} begun={begun} rev={job.rev} keep={said=>pocket.keepDraft(job.id,said&&report(said,false))} back={close} done={done}
   top={<><div><h2>{job.label}</h2><p>{job.name}</p></div>
    {noted&&<div className="warning">Cette fiche a déjà un texte, que tu ne vois pas ici. Il ne sera pas remplacé sans ton accord.</div>}
    <div className="info">Le prix n’est pas gardé sur cet appareil. Donne-le à ton client avant qu’il signe.</div></>}>
   <button type="submit" className="btn primary grow" data-help="pocket.save"><PenLine/>Terminer {words.the}</button>
  </ReportForm>
 </>
}
