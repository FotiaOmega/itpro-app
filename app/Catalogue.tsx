'use client';
import {useState,type FormEvent} from 'react';
import {BookOpen,Check,ChevronRight,Euro,FileText,Plus,Trash2} from 'lucide-react';
import {newPrices,newService,suggestions,usualPlace,type Service} from './company';
import {useNewQuote} from './QuotesView';
import {euros,normalized,parseMoney,readable,type Place} from './model';
import {priced} from './site';
import {rushPrices} from './surcharge';
import {trades} from './trades';
import {Empty,PlaceOptions,SearchBox,Sheet,useJob,useModules,useRole,useWork} from './ui';
import {guarantees} from './warranty';
import {placeName} from './words';

const typed=(cents:number)=>String(cents/100).replace('.',',');
export function Catalogue(){
 const {company,show,saveCompany,busy}=useWork(),{may}=useRole(),edits=may('profile'),job=useJob();
 const [q,setQ]=useState(''),[error,warn]=useState('');
 const list=company.services.filter(s=>normalized(s.label).includes(normalized(q))),missing=suggestions(company);
 return <section className="card pad"><div className="section-title"><h2>Mes prestations <span className="count">{company.services.length}</span></h2>{edits&&<button className="btn primary compact" data-help="rate.new" onClick={()=>show({type:'service',row:newService(usualPlace(company))})}><Plus/>Prestation</button>}</div>
  <SearchBox value={q} set={setQ} placeholder="Rechercher une prestation…"/>
  <p className="hint">Tes prix remplissent tes nouvelles fiches. Tu peux les ajuster à chaque fois.</p>
  {edits&&company.services.length>0&&!q&&<button className="btn outline full price-open" data-help="rate.prices" onClick={()=>show({type:'prices'})}><Euro/>Régler mes prix</button>}
  {list.map(s=><button className="rate" data-help="rate.line" key={s.id} disabled={!edits} onClick={()=>show({type:'service',row:s})}><span className="grow">{s.label}<small>{readable(s.minutes)}{s.place!=='onsite'&&' · '+placeName(s.place,company.trade)}</small></span>{s.price===null?<span className="muted">Prix à définir</span>:<b>{euros(s.price)}</b>}{edits&&<ChevronRight size={17}/>}</button>)}
  {!list.length&&<Empty title={q?'Aucun résultat':'Aucune prestation enregistrée'} icon={BookOpen}>{q?'Essaie un seul mot.':'Une prestation garde son nom, sa durée et son prix. Tu la choisis ensuite en un geste dans un devis.'}</Empty>}
  {edits&&missing.length>0&&!q&&<button className="link full" data-help="rate.suggested" disabled={busy} onClick={async()=>warn(await saveCompany({...company,services:[...company.services,...missing]},'Prestations ajoutées'))}><Plus size={16}/>Ajouter les prestations proposées · {trades[company.trade].name} ({missing.length})</button>}
  {error&&<p className="errorblock" role="alert">{error}</p>}
  <div className="subsection"><button className="rate" data-help="rate.travel" disabled={!edits} onClick={()=>show({type:'travel'})}><span className="grow">Déplacement<small>Proposé pour chaque {job.name} sur place</small></span><b>{euros(company.travel)}</b>{edits&&<ChevronRight size={17}/>}</button>
   {priced(company.trade)&&<button className="rate" data-help="surcharge.open" disabled={!edits} onClick={()=>show({type:'surcharge'})}><span className="grow">Dépannage urgent<small>Majorations du soir, du week-end et des jours fériés</small></span><b>{rushPrices(company.rush).length?'+\u00a0'+Math.max(company.rush.night,company.rush.saturday,company.rush.sunday)+'\u00a0% au plus':'Aucune'}</b>{edits&&<ChevronRight size={17}/>}</button>}
   {guarantees(company.trade)&&<button className="rate" data-help="cover.open" disabled={!edits} onClick={()=>show({type:'cover'})}><span className="grow">Garantie sur mon travail<small>Affichée sur les fiches et chez tes clients</small></span><b>{company.cover?company.cover+' mois':'Aucune'}</b>{edits&&<ChevronRight size={17}/>}</button>}</div>
 </section>
}
// Enregistre une modification du catalogue, puis ferme la fenêtre si elle est confirmée.
function useCatalogue(){
 const {company,saveCompany,show,busy}=useWork(),[error,warn]=useState('');
 async function store(change:Partial<Pick<typeof company,'services'|'travel'>>,done:string){
  const problem=await saveCompany({...company,...change},done);
  warn(problem);if(!problem)show(null);
 }
 return {company,busy,error,warn,store};
}
export function ServiceForm({row}:{row:Service}){
 const has=useModules(),draft=useNewQuote();
 const {company,busy,error,warn,store}=useCatalogue();
 const [removing,remove]=useState(false);
 const saved=company.services.some(s=>s.id===row.id),others=company.services.filter(s=>s.id!==row.id);
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget),get=(k:string)=>String(f.get(k)??'').trim();
  const price=get('price')?parseMoney(get('price')):null,label=get('label');
  if(Number.isNaN(price)){warn('Indique un prix positif avec au plus deux décimales, ou laisse le champ vide.');return}
  if(others.some(s=>normalized(s.label)===normalized(label))){warn('Cette prestation est déjà dans ton catalogue.');return}
  const next={...row,label,price,minutes:Number(get('minutes')),place:get('place') as Place};
  void store({services:saved?company.services.map(s=>s.id===row.id?next:s):[...company.services,next]},'Catalogue enregistré');
 }
 return <Sheet title={saved?'Modifier la prestation':'Nouvelle prestation'}><form className="form" onSubmit={submit}>
  <label data-help="rate.label">Nom<input name="label" required maxLength={120} defaultValue={row.label}/></label>
  <div className="pair"><label data-help="rate.price">Prix TTC (€)<input name="price" inputMode="decimal" maxLength={9} defaultValue={row.price===null?'':typed(row.price)}/></label>
  <label data-help="rate.minutes">Durée en minutes<input name="minutes" type="number" inputMode="numeric" required min="5" max="1440" defaultValue={row.minutes}/></label></div>
  <small>Laisse le prix vide si tu le fixes à chaque devis.</small>
  <label data-help="rate.place">Lieu<select name="place" defaultValue={row.place}><PlaceOptions/></select></label>
  {error&&<p className="errorblock" role="alert">{error}</p>}
  {removing?<div className="unsaved" role="alert" data-help="rate.remove"><strong>Retirer cette prestation du catalogue&nbsp;?</strong> Tes fiches déjà enregistrées ne changent pas.
   <div className="tools split"><button type="button" className="btn outline" onClick={()=>remove(false)}>Annuler</button><button type="button" className="btn delete" disabled={busy} onClick={()=>store({services:others},'Prestation retirée')}>Retirer</button></div></div>
  :<div className="tools footer">{saved&&<button type="button" className="iconbtn danger" data-help="rate.remove" aria-label="Retirer du catalogue" onClick={()=>remove(true)}><Trash2/></button>}<button className="btn primary grow" data-help="rate.save" disabled={busy}><Check/>Enregistrer</button></div>}
 </form>
 {saved&&has('estimates')&&<button className="link full" data-help="rate.quote" onClick={()=>draft('',row)}><FileText size={16}/>Préparer un devis</button>}
 </Sheet>
}
// Tous les prix sur un seul écran : une case par prestation, un seul enregistrement.
export function PriceList(){
 const {company,busy,error,warn,store}=useCatalogue();
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget),get=(k:string)=>String(f.get(k)??'');
  const {wrong,...next}=newPrices(company,Object.fromEntries(company.services.map(s=>[s.id,get(s.id)])),get('travel'));
  if(wrong)warn('Vérifie «\u00a0'+wrong+'\u00a0»\u00a0: indique un prix positif avec au plus deux décimales, ou laisse la case vide.');
  else void store(next,'Prix enregistrés');
 }
 const field=(name:string,label:string,price:number|null)=><label className="price-line" data-help={name==='travel'?'travel.price':'prices.line'} key={name}><span>{label}</span><input name={name} inputMode="decimal" enterKeyHint="next" maxLength={9} defaultValue={price===null?'':typed(price)}/></label>;
 return <Sheet title="Mes prix"><form className="form price-list" onSubmit={submit}>
  <p className="hint">Prix TTC, en euros. Laisse une case vide si tu fixes ce prix à chaque fois.</p>
  {company.services.map(s=>field(s.id,s.label,s.price))}
  {field('travel','Déplacement',company.travel)}
  {error&&<p className="errorblock" role="alert">{error}</p>}
  <button className="btn primary full" data-help="rate.save" disabled={busy}><Check/>Enregistrer</button>
 </form></Sheet>
}
export function TravelForm(){
 const {company,busy,error,warn,store}=useCatalogue();
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const travel=parseMoney(String(new FormData(e.currentTarget).get('travel')));
  if(Number.isNaN(travel))warn('Indique un prix positif avec au plus deux décimales.');
  else void store({travel},'Déplacement enregistré');
 }
 return <Sheet title="Déplacement"><form className="form" onSubmit={submit}>
  <label data-help="travel.price">Prix TTC (€)<input name="travel" inputMode="decimal" required maxLength={9} defaultValue={typed(company.travel)}/></label>
  <small>Ce prix remplit tes nouvelles fiches sur place. Indique 0 si tu ne le factures pas.</small>
  {error&&<p className="errorblock" role="alert">{error}</p>}
  <button className="btn primary full" data-help="rate.save" disabled={busy}><Check/>Enregistrer</button>
 </form></Sheet>
}
