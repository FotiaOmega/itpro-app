'use client';
import {useEffect,useRef,useState} from 'react';
import {Download,Share2,SquarePen,Trash2} from 'lucide-react';
import {PrintButton} from './PrintButton';
import {LogoImage,Notice,holdStill,useWork} from './ui';
import {addLine,blank,complete,emptyLine,nextSpot,readLine,sharedRate,typedLine,written,type EditLine} from './drafting';
import {amounts,measures,quantity,rateText,rates,sums,unitPrice} from './lines';
import {euros} from './model';
import {headName,type Seller} from './seller';
import {worksite} from './trades';
import type {Service} from './company';

// Ce que les devis et les factures partagent : un en-tête, des lignes à remplir et un PDF à envoyer.
// L'en-tête dit le nom que les clients connaissent, avec le logo s'il y en a un. Le nom légal est dans le bloc de l'entreprise.
export function PaperHead({issuer,image,title}:{issuer:Seller;image:string;title:string}){
 return <div className="section-title"><div className="letterhead">{image&&<LogoImage image={image}/>}<strong>{headName(issuer)}</strong></div><h2>{title}</h2></div>
}
// Ce qu'un taux réduit veut dire dans le bâtiment et les espaces verts.
const reasons:Record<number,string>={1000:', logement de plus de 2 ans',550:', rénovation énergétique'};
const highFirst=rates.filter(r=>r>0).reverse();
// Les lignes à remplir. Une ligne finie tient sur une rangée, qui se rouvre d'une touche. La suivante s'écrit tout de suite, sans bouton.
export function LineEditor({lines,edit,taxed,catalogue,rated}:{lines:EditLine[];edit:(next:EditLine[])=>void;taxed:boolean;
 // Les prestations de l'entreprise, et ce qu'il faut faire quand l'une d'elles est choisie.
 catalogue?:{services:Service[];pick:(s:Service,next:EditLine[])=>void};
 // Un taux vient d'être choisi pour toutes les lignes.
 rated?:(rate:number)=>void}){
 const site=worksite(useWork().company.trade),rate=sharedRate(lines,taxed?2000:0);
 const [each,split]=useState(()=>lines.some(l=>l.rate!==lines[0].rate));
 // « spare » attend la ligne suivante : elle garde sa case, et le clavier, quand sa première lettre en fait une vraie ligne.
 const [open,setOpen]=useState(''),[spare,renew]=useState(()=>emptyLine(rate));
 const frame=useRef<HTMLDivElement>(null),target=useRef('');
 useEffect(()=>{
  const to=target.current;target.current='';
  if(to)frame.current?.parentElement?.querySelector<HTMLElement>(to)?.focus();
 });
 const waiting=lines.length<30&&!lines.some(blank),at=nextSpot(lines),kept=written(lines);
 const shown=waiting?[...lines.slice(0,at),spare,...lines.slice(at)]:lines;
 const t=sums(lines.filter(complete).map(readLine));
 function set(l:EditLine,patch:Partial<EditLine>){
  if(l!==spare)return edit(lines.map(o=>o===l?{...l,...patch}:o));
  edit(addLine(lines,{...l,...patch,rate}));renew(emptyLine(rate));
 }
 function pick(id:string){
  const s=catalogue?.services.find(s=>s.id===id);if(!s)return;
  const line=typedLine({label:s.label,qty:1,unit:s.price??0,rate},taxed),hole=lines.find(blank);
  // La case vide où l'artisan vient de choisir sert à la ligne suivante.
  if(hole)renew({...emptyLine(rate),id:hole.id});
  // Sans prix au catalogue, le clavier s'ouvre sur la case du prix.
  if(s.price===null)target.current='#line-'+line.id+' [data-price]';
  setOpen(s.price===null?line.id:'');
  catalogue!.pick(s,addLine(lines,line));
 }
 return <div className="bill-lines" id="bill-lines" ref={frame} role="group" aria-label="Lignes" tabIndex={-1}>
  {shown.map(l=>{
   const line=readLine(l),done=complete(l),{gross}=amounts(line),n=lines.indexOf(l)+1,needed=kept.includes(l);
   if(done&&l.id!==open)return <button type="button" className="line-row" data-help="line.row" key={l.id} title="Modifier cette ligne" onClick={()=>{target.current='#line-'+l.id;setOpen(l.id)}}>
    <span className="grow">{l.label}{(!!l.measure||line.qty!==1||each)&&<small>{quantity(line,'unité')+' × '+unitPrice(line.unit)+(each?' · TVA '+rateText(line.rate):'')}</small>}</span><b>{euros(gross)}</b><SquarePen/></button>;
   // Seule une case à écrire replie la ligne d'avant : sous un bouton ou une liste, l'écran bougerait pendant la touche.
   return <div className="bill-edit" key={l.id} id={'line-'+l.id} role="group" aria-label={n?'Ligne '+n:'Ligne suivante'} tabIndex={-1} onFocus={({target:field})=>{if(field instanceof HTMLInputElement&&open!==l.id)holdStill(field,()=>setOpen(l.id))}}>
    <div className="line-name"><label data-help="line.label">{n?'Désignation '+n:'Ajouter une ligne'}<input required={needed} maxLength={160} enterKeyHint="next" value={l.label} onChange={e=>set(l,{label:e.target.value})}/></label>
     {blank(l)&&!!catalogue?.services.length&&<select data-help="line.catalogue" aria-label="Ajouter depuis le catalogue" value="" onChange={e=>pick(e.target.value)}><option value="">Catalogue</option>{catalogue.services.map(s=><option key={s.id} value={s.id}>{s.label+(s.price===null?'':' · '+euros(s.price))}</option>)}</select>}</div>
    {n>0&&<div className="bill-qty">
     <label data-help="line.qty">Quantité<input required={needed} inputMode="decimal" enterKeyHint="next" maxLength={7} value={l.qty} onChange={e=>set(l,{qty:e.target.value})}/></label>
     <label data-help="line.unit">Unité<select value={l.measure??''} onChange={e=>set(l,{measure:measures.find(m=>m===e.target.value)})}><option value="">unité</option>{measures.map(m=><option key={m} value={m}>{m}</option>)}</select></label>
     <label data-help="line.price">{taxed?'Prix TTC (€)':'Prix (€)'}<input data-price required={needed} inputMode="decimal" enterKeyHint="next" maxLength={9} value={l.unit} onChange={e=>set(l,{unit:e.target.value})}/></label>
     <button type="button" className="iconbtn danger" data-help="line.remove" aria-label={'Supprimer la ligne '+n} disabled={lines.length===1} onClick={()=>{target.current='#bill-lines';edit(lines.filter(o=>o!==l))}}><Trash2/></button>
    </div>}
    {n>0&&(each||done&&line.qty!==1)&&<div className="line-foot">
     {each&&<label data-help="line.rate">TVA<select value={l.rate} onChange={e=>set(l,{rate:Number(e.target.value)})}>{highFirst.map(r=><option value={r} key={r}>{rateText(r)}</option>)}</select></label>}
     <b>{done&&euros(gross)}</b>
    </div>}
   </div>
  })}
  {lines.length>=30&&<small className="line-full">30 lignes au maximum.</small>}
  <div className="bill-sum">
   {taxed&&<label data-help="line.tax">Taux de TVA<select value={each?'':rate} onChange={e=>{
    const next=Number(e.target.value);split(!next);
    if(next){edit(lines.map(l=>({...l,rate:next})));rated?.(next)}
   }}>{highFirst.map(r=><option value={r} key={r}>{rateText(r)+(site?reasons[r]??'':'')}</option>)}<option value="">Un taux par ligne</option></select></label>}
   <div className="billtotal" data-help="line.total">{taxed?<><b>{euros(t.gross)} TTC</b><small>{euros(t.net)} HT</small><small>TVA {euros(t.tax)}</small></>:<><span>Total</span><b>{euros(t.gross)}</b></>}</div>
  </div>
 </div>
}
export function PDFButtons({name,title,build,print=true,polite=false}:{name:string;title:string;build:()=>Promise<Uint8Array>;print?:boolean;
 // Sur la page du client, qui est vouvoyé.
 polite?:boolean}){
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
  catch(e){if((e as Error).name!=='AbortError')notify(polite?'Partage indisponible. Téléchargez le PDF, puis partagez-le depuis Fichiers.':'Partage indisponible. Télécharge le PDF puis partage-le depuis Fichiers.')}
 }
 return <div className="not-paper pdf-buttons">
  {file?<><a className="btn primary full" data-help="pdf.download" download={file.file.name} href={file.url}><Download/>Télécharger le PDF</a>
    {navigator.canShare?.({files:[file.file]})&&<button type="button" className="btn outline full" data-help="pdf.share" onClick={share}><Share2/>Partager le PDF</button>}</>:
    failed?<Notice message={{text:'PDF direct indisponible pour ce texte. '+(polite?'Utilisez':'Utilise')+' l’impression.',error:true}}/>:<p role="status">Préparation du PDF…</p>}
  <Notice message={message?{text:message,error:true}:null}/>
  {print&&<PrintButton full/>}
 </div>
}
