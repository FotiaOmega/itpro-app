'use client';
import {useState} from 'react';
import {Boxes,Check,ShieldCheck} from 'lucide-react';
import {euros,normalized} from './model';
import {FileError,fileLimit} from './importing';
import {amount} from './stock';
import {articleLimit,parcels,readArticles,type Found,type Reading} from './stocklist';
import {SpotSelect} from './StockView';
import {Empty,Notice,SearchBox,Sheet,useWork} from './ui';

// Importer les articles d'un tableau. Le fichier se lit sur l'appareil, l'aperçu montre ce qui sera rangé, et rien ne part avant « Ajouter ».
const articles=(n:number)=>n.toLocaleString('fr-FR')+(n>1?' articles':' article');
type Opened={name:string;reading:Reading};
export function StocklistSheet({first=null}:{first?:Opened|null}){
 const [file,open]=useState<Opened|null>(first);
 return file?<Preview file={file} back={()=>open(null)}/>:<Choose open={open}/>;
}
function Choose({open}:{open:(file:Opened)=>void}){
 const {rows}=useWork(),[error,warn]=useState(''),[running,mark]=useState(false);
 async function read(file?:File){
  if(!file||running)return;
  warn('');mark(true);
  try{
   if(file.size>fileLimit)throw new FileError('Ce fichier dépasse 32\u00a0Mo. Coupe ton tableau en plusieurs fichiers.');
   open({name:file.name,reading:readArticles(new Uint8Array(await file.arrayBuffer()),rows)});
  }catch(e){warn(e instanceof FileError?e.message:'Lecture impossible. Choisis de nouveau ce fichier.');mark(false)}
 }
 return <Sheet title="Importer des articles"><div className="form">
  <div className="info"><ShieldCheck/><span>Le fichier se lit sur ton appareil. Rien ne s’enregistre avant ta validation.</span></div>
  <label data-help="stocklist.file">Tableau de tes articles (.csv)<input type="file" accept=".csv,.txt,text/csv,text/comma-separated-values,text/plain,application/vnd.ms-excel" disabled={running} onChange={e=>{const chosen=e.currentTarget.files?.[0];e.currentTarget.value='';void read(chosen)}}/></label>
  <Notice message={error?{text:error,error:true}:running?{text:'Lecture du fichier…'}:null}/>
  <div className="subsection"><h3>Comment préparer ce tableau&nbsp;?</h3></div>
  <ol className="installation"><li>La première ligne nomme les colonnes. Seule «&nbsp;Nom&nbsp;» ou «&nbsp;Désignation&nbsp;» est obligatoire.</li>
   <li>Arwetowa reconnaît aussi&nbsp;: Référence, Code-barres, Fournisseur, Unité, Prix d’achat, Prix de vente, Quantité, Stock mini et Stock maxi.</li>
   <li>Dans ton tableur, enregistre-le au format CSV, puis choisis-le ici. {articleLimit.toLocaleString('fr-FR')} articles au plus à la fois.</li></ol>
 </div></Sheet>
}
const words=({item:i,supplier}:Found)=>normalized([i.label,i.ref,i.code,supplier].join(' '));
function Preview({file,back}:{file:Opened;back:()=>void}){
 const {rows,day,snapshot,saveAll,busy,issue,go,msg,show}=useWork(),{found,unnamed}=file.reading;
 const [chosen,choose]=useState(()=>new Set(found.flatMap((f,i)=>f.twin?[]:[i]))),[query,setQuery]=useState(''),[limit,setLimit]=useState(50),[tab,setTab]=useState(Number(found.every(f=>f.twin))),[spotId,setSpot]=useState('');
 const [step,move]=useState<'choice'|'adding'|'stopped'>('choice'),[sent,prepare]=useState<ReturnType<typeof parcels>>([]),[there,count]=useState(0);
 const picked=found.filter((_,i)=>chosen.has(i));
 function tick(list:number[],on:boolean){
  const next=new Set(chosen);
  for(const i of list)if(on)next.add(i);else next.delete(i);
  choose(next);
 }
 async function add(){
  if(step==='adding'||busy||!picked.length)return;
  // Les mêmes fiches repartent après une coupure : leurs identifiants disent au serveur ce qui est déjà arrivé.
  const list=sent.length?sent:parcels(rows,picked,{day,spotId});
  prepare(list);move('adding');
  try{
   const {more}=(await snapshot()).rows,known=new Set([...more.item,...more.supplier].map(r=>r.id));
   let done=0;
   for(const group of list){
    // Un envoi passe en entier ou pas du tout : une seule de ses fiches suffit à savoir s'il est arrivé.
    if(!group.some(r=>known.has(r.id))&&!await saveAll(group))throw Error();
    count(done+=group.filter(r=>r.kind==='item').length);
   }
   go('stock');msg(articles(picked.length)+(picked.length>1?' ajoutés':' ajouté'));
  }catch{move('stopped')}
 }
 if(step!=='choice')return <Sheet title="Importer des articles" blocked={step==='adding'}><div className="form">
  <div className="making"><p role="status">{step==='adding'?'Ajout de tes articles… Garde cette page ouverte.':'Import interrompu. «\u00a0Continuer\u00a0» ajoute les articles qui manquent, sans doublon.'}</p>
   <progress aria-label="Articles ajoutés" max={picked.length} value={there}/><small>{articles(there)+' sur '+picked.length.toLocaleString('fr-FR')}</small></div>
  {step==='stopped'&&<><Notice message={issue?null:{text:'Connexion indisponible. Réessaie.',error:true}}/>
   <button className="btn primary full" data-help="stocklist.again" disabled={busy} onClick={add}><Boxes/>Continuer</button>
   <button className="btn outline full" data-help="sheet.close" onClick={()=>show(null)}>Fermer</button></>}
 </div></Sheet>;
 const lists=[0,1].map(twin=>found.flatMap((f,i)=>Number(!!f.twin)===twin?[i]:[])),twins=lists[1].length>0,shown=lists[twins?tab:0].filter(i=>words(found[i]).includes(normalized(query))),full=shown.length>0&&shown.every(i=>chosen.has(i));
 const unclear=found.filter(f=>f.odd).length,counted=picked.some(f=>f.qty>0);
 return <Sheet title="Importer des articles" back={back}><div className="form">
  <small className="contact-file">Dans «&nbsp;{file.name}&nbsp;».{unnamed>0&&' '+unnamed.toLocaleString('fr-FR')+(unnamed>1?' lignes sans nom laissées':' ligne sans nom laissée')+' de côté.'}</small>
  {unclear>0&&<p className="warning" role="status">{unclear>1?unclear.toLocaleString('fr-FR')+' articles ont une case illisible. Elle reste vide, et son texte va dans les notes.':'Un article a une case illisible. Elle reste vide, et son texte va dans les notes.'}</p>}
  {counted&&rows.more.spot.length>0&&<SpotSelect help="stocklist.spot" label={'Où sont ces pièces\u00a0?'} value={spotId} set={setSpot}/>}
  <div className="contact-list" data-draft>
   {twins&&<div className="tabs" data-help="stocklist.tabs">{['Nouveaux','Déjà là'].map((name,i)=><button key={name} className={tab===i?'on':''} aria-pressed={tab===i} onClick={()=>{setTab(i);setLimit(50)}}>{name+' · '+lists[i].length.toLocaleString('fr-FR')}</button>)}</div>}
   <div className="filters"><SearchBox value={query} set={setQuery} placeholder="Nom, référence, fournisseur…"/>
    <button className="btn outline" data-help="stocklist.all" disabled={!shown.length} onClick={()=>tick(shown,!full)}>{full?'Tout décocher':'Tout cocher'}</button></div>
   <div className="options" data-help="stocklist.pick" role="group" aria-label="Articles du fichier">{shown.slice(0,limit).map(i=>{
    const {item:a,qty,supplier,twin}=found[i],lines=[[a.ref,a.code,supplier].filter(Boolean).join(' · '),[qty>0&&amount(qty,a.unit)+' en stock',a.buy>0&&'achat '+euros(a.buy),a.sell>0&&'vente '+euros(a.sell)].filter(Boolean).join(' · '),a.notes].filter(Boolean);
    return <label key={i}><input type="checkbox" checked={chosen.has(i)} onChange={e=>tick([i],e.target.checked)}/><span><b>{a.label}</b>{lines.map((line,n)=><small key={n}>{line}</small>)}{twin&&<em>{twin}</em>}</span></label>
   })}</div>
   {!shown.length&&<Empty title={query?'Aucun article trouvé':'Aucun nouvel article'}/>}
   {shown.length>limit&&<button className="link full" data-help="list.more" onClick={()=>setLimit(limit+50)}>Voir la suite</button>}
  </div>
  <div className="advance"><button className="btn primary full" data-help="stocklist.add" disabled={!picked.length||busy} onClick={add}><Check/>{picked.length?'Ajouter '+articles(picked.length):'Coche les articles à ajouter'}</button></div>
 </div></Sheet>
}
