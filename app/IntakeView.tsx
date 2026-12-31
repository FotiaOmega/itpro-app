'use client';
import {useCallback,useState,type FormEvent} from 'react';
import {Check,ClipboardCheck,PackageCheck,Plus,Trash2} from 'lucide-react';
import {SignaturePad,inkProblem} from './forms';
import {alertsOf,cleaned,notedOn,objectText} from './followed';
import {asksUsed,exampleOf,giveBack,harmsOf,hasParts,intakeName,markText,takeIn,takesIn,zonesOf,type Intake} from './intake';
import {kindOf,newRow} from './kinds';
import {euros,pretty,recordSchema,total,type Device,type Entry,type Person,type Visit} from './model';
import {PDFButtons} from './paper';
import {parisTime} from './paris';
import {albumOf} from './photos';
import {FieldBox} from './Records';
import {ownerOf} from './seller';
import {readPhoto} from './session';
import {SpecFields,rawOf,unreadable} from './SpecFields';
import {sheetOf,type BoxId} from './specs';
import {Sheet,useIssuer,useLogo,useRole,useWork,useWords} from './ui';

const thingOf=(devices:Device[],v?:Visit)=>v&&devices.find(d=>d.id===v.device&&d.clientId===v.clientId);
// Sur la fiche d'un travail à venir ou en cours : le papier à faire signer, puis ceux qui l'ont été.
export function JobIntake({v}:{v:Visit}){
 const {rows,company,show}=useWork(),{can}=useRole(),name=intakeName(company.trade),list=rows.more.intake.filter(i=>i.visitId===v.id),open=takesIn(company.trade)&&can('intake')&&(v.state==='plan'||v.state==='actif')&&!!thingOf(rows.devices,v);
 if(!open&&!list.length)return null;
 return <section className="subsection" data-help="intake.box">{list.map(row=><button key={row.id} type="button" className="clientline" data-help="record.line" onClick={()=>show({type:'card',kind:'intake',id:row.id})}><span className="tile"><ClipboardCheck/></span><span className="grow"><b>{name}</b><small>{(row.back?'Rendu le '+pretty(row.back):'Reçu le '+pretty(row.date)+(row.signature?', signé':', sans signature'))}</small></span></button>)}
  {open&&!list.some(i=>!i.back)&&<button className="btn outline full" data-help="intake.open" onClick={()=>show({type:'intake',id:v.id})}><ClipboardCheck/>Prendre en charge</button>}</section>
}
const typedFields=['asked','state','left','price','ready','used','old'] as const;
// Le papier se remplit debout, avec le client à côté : ce qu'il demande est déjà repris du travail, et l'état se touche au lieu de s'écrire.
export function IntakeForm({id}:{id:string}){
 const {rows,company,day,getPerson,show,save,saveAll,online,busy}=useWork(),{can,may,me,crew}=useRole(),words=useWords(),{trade}=company,v=rows.visits.find(x=>x.id===id),d=thingOf(rows.devices,v),p=getPerson(v?.clientId??''),fields=kindOf('intake').fields;
 const worth=v&&may('books')?total(v):0,[typed,type]=useState<Record<string,string>>({asked:v?[v.label,v.work].filter(Boolean).join('\n'):'',state:'',left:'',price:worth?String(worth/100).replace('.',','):'',ready:'',used:'',old:''}),ids:BoxId[]=d&&sheetOf(trade,d.family).has.includes('km')?['km','tank']:[],[raw,set]=useState(()=>rawOf(ids,{km:v?.specs?.km}));
 const zones=zonesOf(trade),[marks,mark]=useState<Intake['marks']>([]),[spot,where]=useState({zone:'',harm:'',note:''}),[ink,draw]=useState(''),[signer,name]=useState(p?.name??''),[error,warn]=useState(''),title=intakeName(trade);
 if(!v||!d||!p)return <Sheet title="Travail indisponible">Actualise les données.</Sheet>;
 const specs=cleaned(raw),pending=spot.zone&&spot.harm?[{...spot,note:spot.note.trim()}]:[],add=()=>{mark([...marks,...pending]);where({zone:'',harm:'',note:''})};
 async function submit(e:FormEvent){
  e.preventDefault();warn('');
  if(specs===null){warn(unreadable);return}
  const wrong=inkProblem(ink);if(wrong){warn(wrong);return}
  const price=typed.price.trim()?Math.round(Number(typed.price.replace(/\s/g,'').replace(',','.'))*100):0;
  const row=newRow('intake',{...typed,price,visitId:v!.id,object:objectText(d!,words,specs),date:day,time:parisTime(new Date().toISOString()),marks:[...marks,...pending],specs:specs??{},taker:crew?me.name:company.contact,signer:ink?signer.trim():'',signature:ink} as Partial<Intake>),checked=recordSchema.safeParse(row);
  if(!checked.success){const [{path,message}]=checked.error.issues,box=fields[String(path[0])];warn(path.length&&box?'Vérifie «\u00a0'+box.label+'\u00a0».':message);return}
  // Le papier d'abord. Le kilométrage et le lieu suivent sur le travail et sur la fiche, si cette personne peut les changer.
  const [paper,visit,device]=takeIn(v!,d!,row),list:Entry[]=[paper,...(visit!==v&&!v!.signature?[visit]:[]),...(device!==d&&can('device')?[device]:[])];
  if(online&&list.length>1){if(!await saveAll(list))return}else for(const one of list)if(!await save(one))return;
  show({type:'card',kind:'intake',id:row.id});
 }
 return <Sheet title={title} back={()=>show({type:'detail',id})}><form className="form" onSubmit={submit}><h2>{d.label}</h2><p>{p.name}</p>
  {ids.length>0&&<SpecFields ids={ids} raw={raw} set={next=>{set(next);warn('')}} help="intake.reading"/>}{specs&&alertsOf(specs,d).map(text=><p className="warning" role="alert" key={text}>{text}</p>)}
  {typedFields.slice(0,1).map(key=><FieldBox key={key} kind="intake" name={key} field={{...fields[key],hint:exampleOf(trade,key)}} value={typed[key]} set={value=>type({...typed,[key]:String(value)})}/>)}
  <fieldset className="lines" data-help="intake.marks"><legend>À signaler à l’arrivée</legend>{marks.map((m,i)=><div className="bill-row" key={i}><span className="grow">{markText(m)}</span><button type="button" className="iconbtn danger" data-help="record.drop" aria-label={'Enlever\u00a0: '+markText(m)} onClick={()=>mark(marks.filter((_,n)=>n!==i))}><Trash2/></button></div>)}
   <div className="pair"><label>Où<select value={spot.zone} onChange={e=>where({...spot,zone:e.target.value})}><option value="">Choisir</option>{zones.map(z=><option key={z}>{z}</option>)}</select></label><label>Quoi<select value={spot.harm} onChange={e=>where({...spot,harm:e.target.value})}><option value="">Choisir</option>{harmsOf(trade).map(h=><option key={h}>{h}</option>)}</select></label></div>
   <label>Précision<input maxLength={80} value={spot.note} placeholder="Facultatif" onChange={e=>where({...spot,note:e.target.value})}/></label>
   <button type="button" className="btn outline" data-help="intake.add" disabled={!pending.length||marks.length>39} onClick={add}><Plus/>Ajouter à la liste</button></fieldset>
  {typedFields.slice(1).filter(key=>key==='price'?may('books'):key!=='used'&&key!=='old'||hasParts(trade)).map(key=><FieldBox key={key} kind="intake" name={key} field={{...fields[key],hint:exampleOf(trade,key)}} value={typed[key]} set={value=>type({...typed,[key]:String(value)})}/>)}
  {asksUsed(trade)&&!typed.used&&<p className="info">Demande à ton client s’il accepte des pièces d’occasion, et note sa réponse&nbsp;: la loi te le demande avant de réparer.</p>}
  <label data-help="intake.signer">Nom du client qui signe<input maxLength={120} required={!!ink} value={signer} onChange={e=>name(e.target.value)}/></label>
  <SignaturePad label="Signature du client" help="intake.sign" ink={ink} draw={next=>{draw(next);warn('')}}/><small>Une fois signé, ce papier ne change plus. Seule la restitution s’y ajoute.</small>
  {error&&<p className="errorblock" role="alert">{error}</p>}<button className="btn primary full" data-help="intake.save" disabled={busy}><Check/>Enregistrer la prise en charge</button></form></Sheet>
}
const drawIntake=async(content:string)=>{
 const {shots:list,...rest}=JSON.parse(content),shots=[];
 for(const one of list)try{shots.push({...one,bytes:await readPhoto(one.id)})}catch{/* Une photo qui n'arrive pas n'empêche pas le papier. */}
 return (await (await import('./intakePdf')).makeIntakePDF({...rest,shots})).bytes;
};
function IntakePDF({row,v,p}:{row:Intake;v:Visit;p:Person}){
 const {company,photos}=useWork(),issuer=useIssuer(),logo=useLogo(company.logo),before=albumOf(photos?.list??[],v.id).flatMap(a=>a.list).filter(s=>s.when==='before').slice(0,8),[pictures,join]=useState(false);
 const content=JSON.stringify({row,title:intakeName(company.trade),trade:company.trade,owner:{...ownerOf(company,issuer),logo:logo||undefined},client:{name:p.name,lines:[p.street,p.city,p.phone].filter(Boolean)},shots:pictures?before:[]}),build=useCallback(()=>drawIntake(content),[content]);
 return <>{before.length>0&&<label className="check" data-help="photo.join"><input type="checkbox" checked={pictures} onChange={e=>join(e.target.checked)}/>Ajouter les photos prises avant</label>}
  <PDFButtons name={intakeName(company.trade).replace(/[’ ]/g,'-')+'-'+row.date} title={intakeName(company.trade)+', '+v.label} build={build} print={false}/></>
}
const Ink=({path,who}:{path:string;who:string})=><div className="signed"><small>Signature · {who}</small><svg className="paper" viewBox="0 0 500 170"><path d={path} stroke="#132551" strokeWidth="2.8" fill="none" strokeLinecap="round"/></svg></div>;
// Ce que la fiche ajoute à ses cases : l'objet, les dégâts, les relevés, les signatures, le PDF, puis la restitution.
export function IntakeSection({row,hands=false}:{row:Intake;hands?:boolean}){
 const {rows,day,getPerson,show,save,saveAll,online,busy}=useWork(),{can}=useRole(),v=rows.visits.find(x=>x.id===row.visitId),d=thingOf(rows.devices,v),p=getPerson(v?.clientId??''),[giving,give]=useState(hands),[taken,to]=useState(p?.name??''),[ink,draw]=useState(''),[error,warn]=useState(''),readings=notedOn(row.specs);
 async function hand(e:FormEvent){
  e.preventDefault();const wrong=inkProblem(ink);if(wrong){warn(wrong);return}
  const answer={back:day,taken:taken.trim(),receipt:ink},[paper,device]=d?giveBack(row,d,answer):[{...row,...answer}];
  if(online&&device&&can('device')?await saveAll([paper,device]):await save(paper)&&(!device||!can('device')||await save(device)))give(false);
 }
 return <><p><b>{row.object}</b><br/>{'Reçu le '+pretty(row.date)+' à '+row.time+(row.taker?' par '+row.taker:'')}</p>
  {row.marks.length>0&&<ul className="plain-list">{row.marks.map((m,i)=><li key={i}>{markText(m)}</li>)}</ul>}{readings.length>0&&<dl className="values">{readings.map(({id,label,text})=><div key={id}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>}
  {row.signature&&<Ink path={row.signature} who={row.signer}/>}{row.back&&<p className="info" role="status">{'Rendu le '+pretty(row.back)+(row.taken?' à '+row.taken:'')+'.'}</p>}{row.receipt&&<Ink path={row.receipt} who={row.taken}/>}
  {v&&p&&<IntakePDF row={row} v={v} p={p}/>}{v&&<button type="button" className="link full" data-help="job.line" onClick={()=>show({type:'detail',id:v.id})}>{v.label+(row.price?', '+euros(row.price):'')}</button>}
  {!row.back&&can('intake')&&(giving?<form className="form" onSubmit={hand}><label data-help="intake.taken">Rendu à<input required maxLength={120} value={taken} onChange={e=>to(e.target.value)}/></label><SignaturePad label="Sa signature · facultative" help="intake.receipt" ink={ink} draw={draw}/>{error&&<p className="errorblock" role="alert">{error}</p>}
    <button className="btn primary full" data-help="intake.back" disabled={busy}><Check/>Rendu aujourd’hui</button></form>:<button type="button" className="btn primary full" data-help="intake.give" onClick={()=>give(true)}><PackageCheck/>Rendre au client</button>)}</>
}
