'use client';
import {useCallback,useState,type FormEvent} from 'react';
import {BookOpen,CalendarPlus,Check,Gauge} from 'lucide-react';
import {bookName,cleaned,alertsOf,notedOn,historyOf,nextCare,objectText,readingsOf,specsText,withReadings} from './followed';
import {shortDate,type Device,type Visit} from './model';
import {PDFButtons} from './paper';
import {ownerOf} from './seller';
import {VisitLine} from './screens';
import {SpecFields,rawOf,unreadable} from './SpecFields';
import {isBox} from './specs';
import {DeviceLine} from './tracker';
import {Sheet,useIssuer,useLogo,useRole,useWork,useWords} from './ui';

const thingOf=(devices:Device[],v?:Visit)=>v&&devices.find(d=>d.id===v.device&&d.clientId===v.clientId);
// Sur la fiche d'un travail : la chose sur laquelle il porte, ce qui y a été relevé, ce que ces relevés disent, puis le passage suivant à noter d'une touche.
export function JobThing({v,editable}:{v:Visit;editable:boolean}){
 const {rows,company,show,save,busy}=useWork(),{can}=useRole(),words=useWords(),d=thingOf(rows.devices,v);
 if(!d)return null;
 const said=notedOn(v.specs),next=nextCare(v,d),alerts=alertsOf(v.specs,{specs:undefined});
 return <section className="subsection" data-help="job.thing"><DeviceLine device={d}/>
  {said.length>0&&<dl className="values">{said.map(({id,label,text})=><div key={id}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>}
  {alerts.map(text=><p className="warning" role="alert" key={text}>{text}</p>)}
  {editable&&(readingsOf(company.trade,d).length>0||said.length>0)&&<button className="btn outline full" data-help="reading.open" disabled={busy} onClick={()=>show({type:'readings',id:v.id})}><Gauge/>{said.length?'Corriger les relevés':'Noter les relevés'}</button>}
  {next&&can('device')&&<button className="btn outline full" data-help="device.next" disabled={busy} onClick={()=>void save({...d,maintenance:next})}><CalendarPlus/>{words.care+' le '+shortDate(next)+', à noter'}</button>}</section>
}
// Ce qui se relève à ce passage. Ce qui décrit aussi la chose, comme un kilométrage, met sa fiche à jour en même temps.
export function ReadingsSheet({id}:{id:string}){
 const {rows,company,show,save,saveAll,online,busy}=useWork(),{can}=useRole(),v=rows.visits.find(x=>x.id===id),d=thingOf(rows.devices,v);
 const ids=d?[...new Set([...readingsOf(company.trade,d),...Object.keys(v?.specs??{}).filter(isBox)])]:[],[raw,set]=useState(()=>rawOf(ids,v?.specs)),[error,warn]=useState('');
 if(!v||!d)return <Sheet title="Relevés indisponibles">Actualise les données.</Sheet>;
 const back=()=>show({type:'detail',id}),specs=cleaned(raw);
 async function submit(e:FormEvent){
  e.preventDefault();
  if(specs===null){warn(unreadable);return}
  const [visit,device]=withReadings(v!,d!,specs),list=device===d||!can('device')?[visit]:[visit,device];
  if(online&&list.length>1){if(!await saveAll(list))return}else for(const row of list)if(!await save(row))return;
  back();
 }
 return <Sheet title="Relevés du jour" back={back}><form className="form" onSubmit={submit}><h2>{d.label}</h2>
  <SpecFields ids={ids} raw={raw} set={next=>{set(next);warn('')}} help="reading.box"/>
  {specs&&alertsOf(specs,d).map(text=><p className="warning" role="alert" key={text}>{text}</p>)}
  <p className="hint">Laisse vide ce que tu n’as pas mesuré. Ces relevés vont sur le rapport et dans le carnet.</p>
  {error&&<p className="errorblock" role="alert">{error}</p>}<button className="btn primary full" data-help="reading.save" disabled={busy}><Check/>Enregistrer les relevés</button></form></Sheet>
}
const drawBook=async(content:string)=>{const [head,visits,thing]=JSON.parse(content),{entriesOf,makeBookPDF}=await import('./bookPdf');return makeBookPDF({...head,entries:entriesOf({visits},thing)})};
function BookPDF({content,name,title}:{content:string;name:string;title:string}){
 const build=useCallback(()=>drawBook(content),[content]);
 return <PDFButtons name={name} title={title} build={build} print={false}/>
}
// Le carnet, sur la fiche de la chose suivie : ses passages, puis le même en PDF à donner au client.
export function ThingBook({d}:{d:Device}){
 const {rows,company,getPerson,day}=useWork(),words=useWords(),issuer=useIssuer(),logo=useLogo(company.logo),list=historyOf(rows,d),p=getPerson(d.clientId),name=bookName(words),[made,make]=useState(false);
 const content=JSON.stringify([{title:name,owner:{...ownerOf(company,issuer),logo:logo||undefined},client:{name:p?.name??'',lines:[p?.street,p?.city].filter(Boolean)},object:objectText(d,words),about:specsText(d.specs),next:d.maintenance>=day?d.maintenance:'',day},list,d]);
 return <section className="subsection" data-help="device.book"><h3>{name+' · '+list.length}</h3>
  {list.map(v=><VisitLine key={v.id} v={v} withDate/>)}{!list.length&&<p className="hint">Choisis cette fiche dans un travail&nbsp;: il s’ajoutera ici, avec ses relevés.</p>}
  {list.some(v=>v.state==='fini')&&(made?<BookPDF content={content} name={name.replace(/[’ ]/g,'-')+'-'+(d.serial||d.label).replace(/[^\p{L}\d]+/gu,'-')} title={name+', '+d.label}/>:<button type="button" className="btn outline full" data-help="device.pdf" onClick={()=>make(true)}><BookOpen/>{'Préparer le PDF'}</button>)}</section>
}
