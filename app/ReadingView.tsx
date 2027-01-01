'use client';
import {useState} from 'react';
import {Check,ScanText} from 'lucide-react';
import {active} from './fleet';
import {emptyBook} from './invoicing';
import {euros,pretty} from './model';
import {onRoad,paperTypes,rowFrom,type Paper} from './reading';
import {shrinkPhoto} from './shrink';
import {Notice,Sheet,useLock,useModules,useRole,useWork,type Message} from './ui';

// Lire un ticket ou une facture papier sur une photo. L'assistant propose, l'artisan compare, puis le formulaire habituel s'ouvre déjà rempli : rien ne s'enregistre ici.
const none='Rien de lisible. Reprends la photo bien à plat, en pleine lumière, ou remplis le ticket à la main.';
export function ReadingSheet({vehicleId='',first=null,lost=false}:{vehicleId?:string;first?:Paper|null;lost?:boolean}){
 const {rows,day,book=emptyBook(),act,show}=useWork(),has=useModules(),{can}=useRole(),lock=useLock('reading'),vans=has('vehicles')&&can('drive')?active(rows,day):[],simple=can('expense');
 // Un plein ou un péage va au véhicule, un autre achat aux dépenses. L'artisan change si besoin.
 const guess=(paper:Paper|null)=>vehicleId||(paper&&onRoad(paper.type)||!simple?vans[0]?.id??'':'');
 const [paper,keep]=useState(first),[where,go]=useState(()=>guess(first)),[left,count]=useState<number|null>(null),[info,tell]=useState<Message|null>(lost?{text:none,error:true}:null),[working,wait]=useState(false);
 async function read(file?:File){
  if(!file)return;
  wait(true);tell(null);keep(null);
  try{
   const {image}=await shrinkPhoto(file);let text='';for(let i=0;i<image.length;i+=8192)text+=String.fromCharCode(...image.subarray(i,i+8192));
   const {data,problem}=await act<{paper:Paper|null;left:number}>('/api/outside',{do:'lire',image:btoa(text)},'left',60_000);
   if(data){count(data.left);keep(data.paper);go(guess(data.paper));if(!data.paper)tell({text:none,error:true})}else tell({text:problem,error:true});
  }catch{tell({text:'Cette image ne peut pas être lue. Choisis une photo JPEG, PNG ou WebP.',error:true})}
  wait(false);
 }
 const line=(label:string,value:string)=><div key={label}><dt>{label}</dt><dd>{value||<span className="muted">Non lu</span>}</dd></div>;
 function prepare(){const row=rowFrom(paper!,{day,taxed:book.issuer?.tax==='tva',vehicleId:where});show(row.kind==='drive'?{type:'record',row}:{type:'expense',row})}
 return <Sheet title="Lire un ticket">{lock?<><p className="info">{lock}</p><button type="button" className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button></>:<>
  <p className="hint">Photographie le ticket ou la facture, bien à plat. Un assistant lit la photo et propose les cases.</p>
  <label className={'btn full photo-pick '+(paper?'outline':'primary')+(working?' off':'')} data-help="scan.photo"><ScanText/>{working?'Lecture en cours…':paper?'Lire une autre photo':'Choisir la photo'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={working} onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';void read(f)}}/></label>
  <Notice message={info}/>
  {paper&&<section className="subsection" data-help="scan.found"><h3>{paper.seller||paperTypes[paper.type]}</h3><dl className="values">{line('Ce que c’est',paperTypes[paper.type])}{line('Date',paper.date&&pretty(paper.date))}{line('Montant',paper.amount?euros(paper.amount):'')}{paper.tax>0&&line('Dont TVA',euros(paper.tax))}{paper.type==='carburant'&&line('Quantité',paper.liters?paper.liters.toLocaleString('fr-FR')+'\u00a0litres':'')}{paper.km>0&&line('Compteur',paper.km.toLocaleString('fr-FR').replace(/\s/g,'\u00a0')+'\u00a0km')}</dl>
   <p className="hint">{'Lu par une intelligence artificielle\u00a0: compare avec le ticket.'+(left===null?'':' Il t’en reste '+left+' ce mois-ci.')}</p>
   {vans.length>0&&<div className="form"><label data-help="scan.where">À noter sur<select value={where} onChange={e=>go(e.target.value)}>{simple&&<option value="">Mes dépenses, sans véhicule</option>}{vans.map(v=><option key={v.id} value={v.id}>{v.label}</option>)}</select></label></div>}
   {(simple||where)&&<button type="button" className="btn primary full" data-help="scan.make" onClick={prepare}><Check/>{where?'Préparer le ticket':'Préparer la dépense'}</button>}</section>}</>}</Sheet>
}
