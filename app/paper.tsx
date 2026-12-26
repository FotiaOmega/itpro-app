'use client';
import {useEffect,useState} from 'react';
import {Download,Plus,Share2,Trash2} from 'lucide-react';
import {PrintButton} from './PrintButton';
import {LogoImage,Notice} from './ui';
import {amounts,measures,parseQty,rateText,rates,type Line,type Measure} from './lines';
import {euros,parseMoney} from './model';
import {headName,type Seller} from './seller';

// Ce que les devis et les factures partagent : un en-tête, des lignes à remplir et un PDF à envoyer.
// L'en-tête dit le nom que les clients connaissent, avec le logo s'il y en a un. Le nom légal est dans le bloc de l'entreprise.
export function PaperHead({issuer,image,title}:{issuer:Seller;image:string;title:string}){
 return <div className="section-title"><div className="letterhead">{image&&<LogoImage image={image}/>}<strong>{headName(issuer)}</strong></div><h2>{title}</h2></div>
}
export type EditLine={label:string;qty:string;unit:string;rate:number;measure?:Measure};
export const emptyLine=(rate:number):EditLine=>({label:'',qty:'1',unit:'',rate});
// Une ligne enregistrée redevient du texte. Sans prix, la case reste vide : Burodepoche n'invente pas de montant.
export const typedLine=(l:Line,taxed:boolean):EditLine=>({label:l.label,qty:Number.isFinite(l.qty)?String(l.qty).replace('.',','):'',
 unit:l.unit?(l.unit/100).toFixed(2).replace('.',','):'',rate:taxed?l.rate||2000:0,measure:l.measure});
export const readLine=({label,qty,unit,rate,measure}:EditLine):Line=>({label,qty:parseQty(qty),unit:parseMoney(unit),rate,...(measure&&{measure})});
export function LineEditor({lines,edit,taxed}:{lines:EditLine[];edit:(next:EditLine[])=>void;taxed:boolean}){
 const set=(i:number,patch:Partial<EditLine>)=>edit(lines.map((l,j)=>j===i?{...l,...patch}:l));
 return <>{lines.map((l,i)=>{
  const {gross}=amounts(readLine(l));
  return <div className="bill-edit" key={i}>
   <label>Désignation {i+1}<input required maxLength={160} value={l.label} onChange={e=>set(i,{label:e.target.value})}/></label>
   <div className="bill-qty">
    <label>Quantité<input required inputMode="decimal" maxLength={7} value={l.qty} onChange={e=>set(i,{qty:e.target.value})}/></label>
    <label>Unité<select value={l.measure??''} onChange={e=>set(i,{measure:measures.find(m=>m===e.target.value)})}><option value="">unité</option>{measures.map(m=><option key={m} value={m}>{m}</option>)}</select></label>
    <label>{taxed?'Prix TTC (€)':'Prix (€)'}<input required inputMode="decimal" maxLength={9} value={l.unit} onChange={e=>set(i,{unit:e.target.value})}/></label>
   </div>
   <div className="line-foot">
    {taxed&&<label>TVA<select value={l.rate} onChange={e=>set(i,{rate:Number(e.target.value)})}>{rates.filter(r=>r>0).map(r=><option value={r} key={r}>{rateText(r)}</option>)}</select></label>}
    <b>{Number.isFinite(gross)&&euros(gross)}</b>
    <button type="button" className="iconbtn danger" aria-label={'Supprimer la ligne '+(i+1)} disabled={lines.length===1} onClick={()=>edit(lines.filter((_,j)=>j!==i))}><Trash2/></button>
   </div>
  </div>
 })}
 <button className="btn outline" type="button" disabled={lines.length>=30} onClick={()=>edit([...lines,emptyLine(taxed?2000:0)])}><Plus/>Ajouter une ligne</button></>
}
export function PDFButtons({name,title,build,print=true}:{name:string;title:string;build:()=>Promise<Uint8Array>;print?:boolean}){
 const [file,set]=useState<{url:string;file:File}|null>(null),[failed,fail]=useState(false);
 const [message,notify]=useState('');
 useEffect(()=>{
  let stopped=false,url='';
  set(null);fail(false);
  void build().then(bytes=>{
   if(stopped)return;
   const file=new File([new Uint8Array(bytes)],name+'.pdf',{type:'application/pdf'});
   url=URL.createObjectURL(file);set({url,file});
  }).catch(()=>{if(!stopped)fail(true)});
  return ()=>{stopped=true;if(url)URL.revokeObjectURL(url)};
 },[build,name]);
 async function share(){
  if(!file)return;
  try{await navigator.share({files:[file.file],title})}
  catch(e){if((e as Error).name!=='AbortError')notify('Partage indisponible. Télécharge le PDF puis partage-le depuis Fichiers.')}
 }
 return <div className="not-paper pdf-buttons">
  {file?<><a className="btn primary full" download={file.file.name} href={file.url}><Download/>Télécharger le PDF</a>
    {navigator.canShare?.({files:[file.file]})&&<button type="button" className="btn outline full" onClick={share}><Share2/>Partager le PDF</button>}</>:
    failed?<Notice message={{text:'PDF direct indisponible pour ce texte. Utilise l’impression.',error:true}}/>:<p role="status">Préparation du PDF…</p>}
  <Notice message={message?{text:message,error:true}:null}/>
  {print&&<PrintButton full/>}
 </div>
}
