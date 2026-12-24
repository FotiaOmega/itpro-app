'use client';
import {useState} from 'react';
import {CalendarClock,CalendarPlus,Download,Smartphone} from 'lucide-react';
import {download,eventFile,openVisit} from './activity';
import {emptySources,eventLink,overlaps,period,phoneLinks,slots,type Sources} from './agenda';
import {newVisit,pretty,readable,type Visit} from './model';
import {Notice,Sheet,useWork,type Message} from './ui';

export function CalendarExport({items,month}:{items:Visit[];month?:string}){
 const {show}=useWork();
 if(!month&&!items.some(v=>openVisit(v)||v.state==='annule'))return null;
 return <div className="export-cal"><button className="btn outline" onClick={()=>show({type:'diary',id:month?undefined:items[0].id})}>
  <CalendarPlus/>{month?'Apple et Google Agenda':'Gérer dans mes agendas'}</button></div>
}
export function Suggestions(){
 const {date,show,rows,sources=emptySources()}=useWork();
 const [duration,setDuration]=useState(60),[buffer,setBuffer]=useState(15);
 const available=slots(date,duration,buffer,rows.visits,sources);
 const all=[...sources.apple,...sources.google];
 const conflicts=rows.visits.filter(v=>v.date===date&&openVisit(v)&&all.some(b=>overlaps(b,period(v))));
 return <section className="card pad slot-picker">
  <div className="section-title"><h2>Créneaux libres</h2><CalendarClock color="var(--blue)"/></div>
  <p className="hint">{pretty(date)} · 8 h à 18 h, heure de Paris</p>
  <div className="bill-filters"><label>Durée<select value={duration} onChange={e=>setDuration(+e.target.value)}>{[30,60,90,120,180].map(n=><option key={n} value={n}>{readable(n)}</option>)}</select></label>
  <label>Marge avant et après<select value={buffer} onChange={e=>setBuffer(+e.target.value)}>{[0,15,30,45,60].map(n=><option key={n} value={n}>{readable(n)}</option>)}</select></label></div>
  {conflicts.map(v=><button className="warning full" key={v.id} onClick={()=>show({type:'detail',id:v.id})}>Conflit d’agenda à {v.time} · {v.label}</button>)}
  <div className="slots-grid">{available.map(time=><button key={time} onClick={()=>show({type:'visit',row:{...newVisit(date),time,minutes:duration}})}>{time}</button>)}</div>
  {!available.length&&<p>Aucun créneau disponible sur cette plage.</p>}
  <small>{all.length?'Interventions ouvertes et horaires importés, séries non prises en charge exclues.':'Selon tes interventions ouvertes. Importe les plages occupées de tes agendas pour les prendre en compte.'}</small>
  <button className="link full" onClick={()=>show({type:'diary'})}>Gérer mes agendas</button>
 </section>
}

export function Diary({id}:{id?:string}){
 const {rows,date,day,sources=emptySources(),replaceSource,show}=useWork();
 const [details,include]=useState(false),[lead,alarm]=useState(30);
 const [info,notify]=useState<Message|null>(null),[loading,spin]=useState(false);
 const fail=(text:string)=>notify({text,error:true});
 const month=date.slice(0,7);
 const items=rows.visits.filter(v=>id?v.id===id:v.date.startsWith(month));
 const selected=items.filter(openVisit);
 const links=phoneLinks(items);
 const google=id&&selected.length?eventLink(selected[0]):'';
 function exportFile(){
  try{
   const data=eventFile(selected,rows.people,Date.now(),details,lead);
   download('ITPRO68-'+(id?selected[0].date+'-'+id.slice(0,6):month)+'.ics',data,'text/calendar;charset=utf-8');
   notify({text:'Export préparé. Un nouvel import manuel peut créer des doublons.'});
  }catch{fail('Vérifie les heures de tes rendez-vous.')}
 }
 async function read(file:File,key:keyof Sources){
  if(file.size>2_000_000){fail('Choisis un fichier .ics de moins de 2 Mo.');return}
  spin(true);
  try{
   const {readAvailability}=await import('./readAgenda');
   const {blocks,skipped}=readAvailability(await file.text(),day);
   replaceSource(key,blocks);
   notify({text:blocks.length+' plages retenues. '+(skipped?skipped+' entrées ou séries non prises en charge. Vérifie ton agenda avant de confirmer un rendez-vous.':'')});
  }catch{fail('Format non reconnu ou agenda trop volumineux. Les horaires précédents sont conservés.')}
  finally{spin(false)}
 }
 return <Sheet title="Apple et Google Agenda" blocked={loading} back={id?()=>show({type:'detail',id}):undefined}>
  <div className="info"><CalendarClock/><span>{id&&items.length?pretty(items[0].date)+' à '+items[0].time:pretty(date,{month:'long',year:'numeric'})} · {selected.length} {selected.length>1?'RDV ouverts':'RDV ouvert'}</span></div>
  {links.length>0&&<><h3>Mettre à jour depuis l’iPhone</h3>
   <p className="hint">Avec l’app iPhone ITPRO68 1.2 installée, envoie les horaires et les annulations. Choisis ensuite iCloud, Google ou les deux sur l’iPhone et confirme. Les noms et les adresses restent ici.</p>
   {links.map((link,index)=><a key={index} className="btn primary full" href={link}><Smartphone/>Ouvrir ITPRO68 sur iPhone{links.length>1?' · '+(index+1)+'/'+links.length:''}</a>)}</>}
  {selected.length>0&&<>
   <h3>Ajout ponctuel sans l’app</h3>
   <p className="hint">Choisis un seul mode d’ajout par agenda. Les exports et liens ne suivent pas les modifications ultérieures.</p>
   {google&&<a className="btn outline full" href={google} target="_blank" rel="noreferrer noopener"><CalendarPlus/>Ouvrir dans Google Agenda</a>}
   {google&&<p className="hint">Vérifie l’horaire puis enregistre dans Google. Le titre reste générique.</p>}
   <div className="form"><label>Rappel du fichier calendrier<select value={lead} onChange={e=>alarm(+e.target.value)}>{[0,15,30,60,120].map(n=><option key={n} value={n}>{n?readable(n)+' avant':'Sans rappel'}</option>)}</select></label>
   <label className="check"><input type="checkbox" checked={details} onChange={e=>include(e.target.checked)}/>Inclure les noms, prestations et adresses dans le fichier</label></div>
   <button className="btn outline full" onClick={exportFile}><Download/>Apple ou Google · fichier .ics</button>
  </>}
  <h3>Comparer les disponibilités</h3>
  <p className="hint">Importe un fichier .ics par compte. Seuls les horaires sont conservés en mémoire jusqu’au rechargement. Période de 30 jours passés à 365 jours à venir, séries quotidiennes et hebdomadaires simples incluses.</p>
  {(['apple','google'] as const).map(key=><div key={key} className="source-row">
   <label className="import-file">{key==='apple'?'Calendrier Apple':'Google Agenda'} · {sources[key].length} plages
   <input type="file" disabled={loading} onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';if(f)void read(f,key)}}/></label>
   {!!sources[key].length&&<button className="link" disabled={loading} onClick={()=>{replaceSource(key,[]);notify({text:'Plages retirées.'})}}>Retirer ces horaires</button>}
  </div>)}
  {loading&&<p role="status">Lecture en cours…</p>}<Notice message={info}/>
 </Sheet>
}
