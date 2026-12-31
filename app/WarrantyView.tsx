'use client';
import {useState,type FormEvent} from 'react';
import {Check,FileText,Printer,QrCode,ShieldCheck,ShieldOff,Wrench} from 'lucide-react';
import {useCode} from './CardView';
import type {Person} from './model';
import {useNewQuote} from './QuotesView';
import {LogoImage,Long,Notice,Sheet,useModules,useRole,useWork,type Message} from './ui';
import {backUnderCover,coversOf,coverText,covered,guarantees,repairLabel,type Cover} from './warranty';

// La garantie, dite de la même façon sur la fiche du client, celle d'un travail et celle d'un matériel : encore couvert, ou non, et quoi faire ensuite.
function Next({label,on,client}:{label:string;on:boolean;client:string}){
 const {company,day,show}=useWork(),has=useModules(),{can}=useRole(),draft=useNewQuote();
 return on?can('visit')&&<button type="button" className="btn outline compact" data-help="cover.visit" onClick={()=>show({type:'visit',row:backUnderCover(company,day,{label},client)})}><Wrench/>Passage sous garantie</button>
  :has('estimates')&&can('quote')&&<button type="button" className="btn outline compact" data-help="cover.quote" onClick={()=>draft(client,undefined,repairLabel({label}))}><FileText/>Devis de dépannage</button>
}
// Sur une seule fiche. « until » vide : rien n'est couvert ni ne l'a été, et rien ne s'affiche.
export function CoverNote({until,label,client}:{until:string;label:string;client:string}){
 const {day}=useWork(),on=covered(until,day);
 return !!until&&<div className={'cover '+(on?'on':'off')} data-help="cover.state">{on?<ShieldCheck/>:<ShieldOff/>}<span className="grow">{coverText(until,day)}</span><Next label={label} on={on} client={client}/></div>
}
// Tout ce qui est couvert chez ce client, puis ce qui ne l'est plus.
export function ClientCovers({p}:{p:Person}){
 const {rows,company,day,show}=useWork(),{may}=useRole(),list=coversOf(rows,company,p.id,day),on=list.filter(c=>c.on),off=list.filter(c=>!c.on),[late,look]=useState(!on.length);
 const open=(c:Cover)=>{const device=c.of==='device'&&rows.devices.find(d=>d.id===c.id);show(device?{type:'device',row:device}:{type:'detail',id:c.id})};
 // Aucune garantie annoncée, et du travail déjà fait : c'est le moment d'en parler, une fois.
 if(!list.length)return !company.cover&&guarantees(company.trade)&&may('profile')&&rows.visits.some(v=>v.clientId===p.id&&v.state==='fini')?<button className="link full" data-help="cover.open" onClick={()=>show({type:'cover'})}><ShieldCheck size={16}/>Annoncer une garantie sur mon travail</button>:null;
 return <section className="subsection" data-help="cover.list"><h3>Garanties</h3>
  <div className="tabs">{([[false,'Sous garantie · '+on.length],[true,'Hors garantie · '+off.length]] as const).map(([id,name])=><button key={name} type="button" className={late===id?'on':''} aria-pressed={late===id} onClick={()=>look(id)}>{name}</button>)}</div>
  <Long items={late?off:on} step={5}>{c=><div key={c.id} className={'cover '+(c.on?'on':'off')}><button type="button" className="grow" data-help="cover.line" onClick={()=>open(c)}><b>{c.label}</b><small>{coverText(c.until,day)}</small></button><Next label={c.label} on={c.on} client={p.id}/></div>}</Long>
  {!(late?off:on).length&&<p className="hint">{late?'Rien n’est sorti de garantie depuis deux ans.':'Rien n’est sous garantie en ce moment.'}</p>}</section>
}
const months=[0,3,6,12,24,36,60,120],spoken=(n:number)=>!n?'Je n’en annonce pas':n<12?n+' mois':n/12+(n>12?' ans':' an');
// La garantie que l'entreprise donne elle-même. L'application n'en suppose aucune.
export function CoverForm(){
 const {company,saveCompany,show,busy}=useWork(),[chosen,pick]=useState(String(company.cover)),[error,warn]=useState('');
 async function submit(e:FormEvent){e.preventDefault();const problem=await saveCompany({...company,cover:Number(chosen)},'Garantie enregistrée');warn(problem);if(!problem)show(null)}
 return <Sheet title="Garantie sur mon travail"><form className="form" onSubmit={submit}>
  <label data-help="cover.months">Tu garantis ton travail pendant<select value={chosen} onChange={e=>pick(e.target.value)}>{[...new Set([...months,company.cover])].sort((a,b)=>a-b).map(n=><option key={n} value={n}>{spoken(n)}</option>)}</select></label>
  <p className="hint">Elle part du jour où le travail est terminé, et s’affiche sur ses fiches et dans l’espace de ton client. Les garanties de la loi s’ajoutent à la tienne&nbsp;: Arwetowa ne les calcule pas.</p>
  {error&&<p className="errorblock" role="alert">{error}</p>}<button className="btn primary full" data-help="rate.save" disabled={busy}><Check/>Enregistrer</button></form></Sheet>
}
// L'étiquette à coller sur un matériel. Le secret du QR code ne se montre qu'une fois : la base n'en garde que l'empreinte.
export function TagSheet({id,ready=''}:{id:string;ready?:string}){
 const {rows,company,act,show}=useWork(),d=rows.devices.find(x=>x.id===id),[token,set]=useState(ready),[info,tell]=useState<Message|null>(null),[working,wait]=useState(false),code=useCode((typeof location==='undefined'?'':location.origin)+'/materiel#'+token);
 if(!d)return <Sheet title="Fiche indisponible">Ce matériel n’existe plus. Actualise les données.</Sheet>;
 async function make(){wait(true);tell(null);const {data,problem}=await act<{token:string}>('/api/tag',{action:'make',device:id},'token');wait(false);if(data)set(data.token);else if(problem)tell({text:problem,error:true})}
 return <Sheet title="Étiquette à coller" back={()=>show({type:'device',row:d})}>
  <p className="not-paper">Qui la scanne lit si le matériel est sous garantie, et ton numéro. Rien n’y parle de ton client. Toi, tu y retrouves cette fiche.</p>
  {token?<><div className="document paper device-tag"><LogoImage image={code} alt="QR code de l’étiquette"/><div><b>{company.name}</b><strong>{company.phone}</strong><small>Scannez pour la garantie et le dépannage</small></div></div>
    <button className="btn primary full" data-help="tag.print" onClick={()=>window.print()}><Printer/>Imprimer l’étiquette</button><p className="hint not-paper">Imprime-la maintenant&nbsp;: pour en refaire une plus tard, il faudra préparer un nouveau code. Celle déjà collée continuera de marcher.</p></>
   :<button className="btn primary full" data-help="tag.make" disabled={working} onClick={()=>void make()}><QrCode/>Préparer l’étiquette</button>}
  <Notice message={info}/></Sheet>
}
