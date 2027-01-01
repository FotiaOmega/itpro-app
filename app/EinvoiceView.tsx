'use client';
import {useEffect,useMemo,useRef,useState,type FormEvent} from 'react';
import {Check,ChevronDown,ChevronRight,Download,ExternalLink,FileDown,PackagePlus} from 'lucide-react';
import {download} from './activity';
import {dailyMoney,dailySales,gaps,officialList,paces,periods,receiving,reportCsv,sending,type Pace,type Period} from './einvoice';
import {emptyBook} from './invoicing';
import {rateText} from './lines';
import {euros,pretty,shortDate,today} from './model';
import {expenseFrom,received,toStock,type Received} from './received';
import {Avatar,Sheet,useModules,useRole,useService,useWork} from './ui';

// La facture électronique : ce qui est déjà obligatoire, ce qui arrive, et les totaux que l'artisan donnera à sa plateforme. Arwetowa ne transmet rien ici.
const spanText=({from,until}:Period)=>'Du '+pretty(from,{day:'numeric',month:'long'})+' au '+pretty(until,{day:'numeric',month:'long',year:'numeric'});
const limit=({opens,due}:Period)=>due<sending?'Rien à transmettre pour ces jours\u00a0: l’obligation commence le '+pretty(sending)+'.':'À transmettre entre le '+pretty(opens,{day:'numeric',month:'long'})+' et le '+pretty(due)+', par ta plateforme.';
// Une liste de totaux, avec son choix de période. « help » : les deux listes portent chacune leur explication.
function Totals({title,help,list,at,pick,lines,empty,save}:{title:string;help:'sales'|'money';list:Period[];at:number;pick:(n:number)=>void;lines:{name:string;value:string;more:string}[];empty:string;save:()=>void}){
 return <section className="subsection" data-help={'einvoice.'+help}><h3>{title}</h3><div className="form"><label data-help={'einvoice.'+help+'.span'}>Période<select value={at} onChange={e=>pick(Number(e.target.value))}>{list.map((p,i)=><option key={p.from} value={i}>{spanText(p)}</option>)}</select></label></div>
  <p className="hint">{limit(list[at])}</p>
  {lines.length?<><dl className="values">{lines.map(l=><div key={l.name}><dt>{l.name}</dt><dd>{l.value}{l.more&&<small>{l.more}</small>}</dd></div>)}</dl>
   <button type="button" className="btn outline full" data-help={'einvoice.'+help+'.csv'} onClick={save}><Download/>{help==='sales'?'Télécharger ces ventes':'Télécharger ces encaissements'}</button></>:<p className="muted">{empty}</p>}</section>
}
export function EinvoiceSheet(){
 const {company,rows,book=emptyBook(),day,show,saveCompany,busy}=useWork(),{can}=useRole(),{issuer}=book,taxed=issuer?.tax==='tva',pace:Pace=taxed?company.einvoice.pace:'franchise';
 const [name,write]=useState(company.einvoice.platform),[editing,edit]=useState(!company.einvoice.platform),[problem,warn]=useState(''),[sold,pickSold]=useState(0),[paid,pickPaid]=useState(0);
 const spans=useMemo(()=>periods(pace,day),[pace,day]),missing=gaps(rows,day),sales=dailySales(book.docs,spans.sales[sold]),money=dailyMoney(rows,book.docs,spans.money[paid]),tax=(n:number,rate:number)=>n?'dont '+euros(n)+' de TVA à '+rateText(rate):'';
 const keep=async(next:Partial<typeof company.einvoice>)=>{const problem=await saveCompany({...company,einvoice:{...company.einvoice,...next}},'Enregistré');warn(problem);return !problem};
 async function submit(e:FormEvent){e.preventDefault();if(await keep({platform:name.trim()}))edit(!name.trim())}
 const save=(kind:string,span:Period,text:string)=>download('Arwetowa-'+kind+'-'+span.from+'.csv',text,'text/csv;charset=utf-8');
 return <Sheet title="Facture électronique">
  <section className="subsection" data-help="einvoice.platform"><h3>Recevoir tes factures</h3><p className="hint">{'Depuis le '+pretty(receiving)+', chaque entreprise doit pouvoir recevoir celles de ses fournisseurs, par une plateforme agréée par l’État.'}</p>
   {editing?<form className="form" onSubmit={submit}><label data-help="einvoice.name">Ta plateforme agréée<input maxLength={80} value={name} placeholder="Son nom" onChange={e=>write(e.target.value)}/></label>
     <a className="btn outline full" data-help="einvoice.list" href={officialList} target="_blank" rel="noopener noreferrer"><ExternalLink/>Voir la liste officielle</a>
     <button className="btn primary full" data-help="einvoice.save" disabled={busy||name.trim()===company.einvoice.platform}><Check/>Enregistrer</button></form>
    :<p className="info ok" role="status"><Check/><span className="grow">{company.einvoice.platform}</span><button type="button" className="link" data-help="einvoice.edit" onClick={()=>edit(true)}>Changer</button></p>}
   {can('expense')&&<button type="button" className="btn outline full" data-help="received.open" onClick={()=>show({type:'received'})}><FileDown/>Noter une facture reçue</button>}</section>
  <section className="subsection" data-help="einvoice.ready"><h3>{(day<sending?'Te préparer à les':'Les')+' envoyer'}</h3><p className="hint">{(day<sending?'À partir du '+pretty(sending)+', tes':'Tes')+' factures aux professionnels passent par ta plateforme. Chaque facture émise ici se télécharge déjà au bon format, Factur-X. Arwetowa ne l’envoie pas\u00a0: tu la déposes sur ta plateforme.'}</p>
   {!issuer?<button type="button" className="btn outline full" data-help="issuer.open" onClick={()=>show({type:'issuer'})}>Remplir mes informations légales</button>
    :missing.length?<><p className="warning" role="status">{missing.length>1?missing.length+' clients professionnels n’ont pas de SIRET\u00a0: leur plateforme ne les trouverait pas.':'Un client professionnel n’a pas de SIRET\u00a0: sa plateforme ne le trouverait pas.'}</p><div className="stack">{missing.slice(0,8).map(p=><button type="button" className="customer clickable" data-help="einvoice.client" key={p.id} onClick={()=>show({type:'person',row:p})}><Avatar name={p.name}/><div className="grow"><b>{p.name}</b><small>Ajouter son SIRET</small></div><ChevronRight/></button>)}</div>{missing.length>8&&<p className="muted">{'Et '+(missing.length-8)+' de plus.'}</p>}</>
    :<p className="info ok" role="status"><Check/><span>Tes clients professionnels récents ont tous leur SIRET.</span></p>}</section>
  {issuer&&<>{taxed&&<div className="form"><label data-help="einvoice.pace">Tu déclares ta TVA<select value={company.einvoice.pace} disabled={busy} onChange={e=>void keep({pace:e.target.value as keyof typeof paces})}>{Object.entries(paces).map(([id,text])=><option key={id} value={id}>{text}</option>)}</select></label></div>}
   {problem&&<p className="errorblock" role="alert">{problem}</p>}
   <Totals title="Tes ventes aux particuliers" help="sales" list={spans.sales} at={sold} pick={pickSold} empty="Aucune facture à un particulier sur ces jours." save={()=>save('ventes',spans.sales[sold],reportCsv(sales,[]))} lines={sales.map(s=>({name:shortDate(s.day)+', '+s.nature.toLowerCase(),value:euros(s.net+s.tax),more:tax(s.tax,s.rate)}))}/>
   {issuer.debits?<p className="hint">Tu paies la TVA sur les débits&nbsp;: l’argent reçu n’a pas à être déclaré en plus.</p>
    :<Totals title="L’argent reçu des particuliers" help="money" list={spans.money} at={paid} pick={pickPaid} empty="Aucun règlement d’un particulier sur ces jours." save={()=>save('encaissements',spans.money[paid],reportCsv([],money))} lines={money.map(m=>({name:shortDate(m.day),value:euros(m.gross),more:tax(m.tax,m.rate)}))}/>}
   <p className="hint">Ces totaux viennent de tes factures et de ton journal. Aucun nom de client n’y est. Un travail réglé sans facture n’est pas dans tes ventes&nbsp;: émets sa facture, ou ajoute-le chez ta plateforme.</p></>}
 </Sheet>
}

// Une facture d'un fournisseur, lue sur l'appareil, puis une dépense à relire. Le fichier ne part nulle part.
const biggest=15_000_000;
type Arrived={id:string;name:string;at:string};
// Celles que la plateforme a reçues pour l'entreprise, si elle est reliée.
function Arrivals({take,first}:{take:(file:string)=>void;first?:Arrived[]}){
 const {act}=useWork(),open=useService('facture'),[list,set]=useState(first),[closed,tell]=useState(''),[problem,warn]=useState(''),[working,wait]=useState('');
 useEffect(()=>{if(!open||first)return;let here=true;void act<{list:Arrived[]}>('/api/outside',{do:'recues'},'list').then(({data,problem})=>{if(!here)return;if(data)set(data.list);tell(problem)});return ()=>{here=false}},[act,open,first]);
 if(!open)return null;
 async function load(id:string){wait(id);warn('');const {data,problem}=await act<{file:string}>('/api/outside',{do:'recue',flow:id},'file',60_000);wait('');if(data)take(data.file);else warn(problem)}
 return <section className="subsection" data-help="received.list"><h3>Arrivées sur ta plateforme</h3>{closed&&<p className="hint" role="status">{closed}</p>}{problem&&<p className="errorblock" role="alert">{problem}</p>}
  {list?.length===0&&<p className="muted">Aucune facture depuis deux mois.</p>}{list?.map(f=><button type="button" className="customer clickable" data-help="received.load" key={f.id} disabled={!!working} onClick={()=>void load(f.id)}><div className="grow"><b>{f.name||'Facture sans nom'}</b><small>{working===f.id?'Lecture en cours…':f.at?pretty(today(new Date(f.at))):''}</small></div><ChevronRight/></button>)}</section>
}
export function ReceivedSheet({first=null,arrived}:{first?:Received|null;arrived?:Arrived[]}){
 const {rows,book=emptyBook(),day,show,saveAll,busy,msg}=useWork(),has=useModules(),{can}=useRole(),[found,set]=useState(first),[problem,warn]=useState(''),[reading,wait]=useState(false),box=useRef<HTMLInputElement>(null),{issuer}=book;
 const moves=found&&has('stock')&&can('move')?toStock(rows,found,day):[],enter=async()=>{if(await saveAll(moves))msg(moves.length>1?moves.length+' articles entrés en stock':'Article entré en stock')};
 const made=found&&expenseFrom(found,{day,taxed:issuer?.tax==='tva',siren:issuer?.siren??'',known:rows.expenses});
 const open=async(bytes:Uint8Array)=>{set(null);warn('');wait(true);const {invoice,problem}=await received(bytes);wait(false);set(invoice);warn(problem)};
 async function read(file?:File){
  if(!file)return;
  if(file.size>biggest){set(null);warn('Ce fichier est trop gros pour une facture\u00a0: 15 Mo au plus.')}else await open(new Uint8Array(await file.arrayBuffer()));
  if(box.current)box.current.value='';
 }
 return <Sheet title="Facture reçue"><p className="hint">Choisis le fichier donné par ton fournisseur ou par ta plateforme&nbsp;: un PDF Factur-X, ou un fichier XML. Arwetowa le lit sur cet appareil et prépare la dépense.</p>
  <label className={'btn full photo-pick '+(found?'outline':'primary')+(reading?' off':'')} data-help="received.file"><FileDown/>{reading?'Lecture en cours…':found?'Choisir un autre fichier':'Choisir le fichier'}<input ref={box} type="file" accept=".pdf,.xml,application/pdf,text/xml,application/xml" disabled={reading} onChange={e=>void read(e.target.files?.[0])}/></label>
  <Arrivals first={arrived} take={file=>void open(Uint8Array.from(atob(file),c=>c.charCodeAt(0)))}/>
  {problem&&<p className="errorblock" role="alert">{problem}</p>}
  {found&&made&&<section className="subsection" data-help="received.read"><h3>{found.seller.name}</h3><dl className="values"><div><dt>{found.credit?'Avoir':'Facture'}</dt><dd>{found.number}</dd></div><div><dt>Date</dt><dd>{pretty(found.day)}</dd></div>{found.due&&<div><dt>À payer le</dt><dd>{pretty(found.due)}</dd></div>}
    {found.tax>0&&<><div><dt>Total HT</dt><dd>{euros(found.net)}</dd></div><div><dt>TVA</dt><dd>{euros(found.tax)}</dd></div></>}<div><dt>Total TTC</dt><dd><b>{euros(found.gross)}</b></dd></div></dl>
   {found.lines.length>0&&<details className="fold"><summary data-help="received.lines"><span className="grow">{found.lines.length>1?'Ses '+found.lines.length+' lignes':'Sa ligne'}</span><ChevronDown size={18}/></summary><div className="form"><dl className="values">{found.lines.slice(0,200).map((l,i)=><div key={i}><dt>{l.qty.toLocaleString('fr-FR')+' × '+l.label+(l.ref?' ('+l.ref+')':'')}</dt><dd>{euros(l.price)}</dd></div>)}</dl></div></details>}
   {made.problem?<p className="warning" role="status">{made.problem}</p>:<>{made.warning&&<p className="warning" role="status">{made.warning}</p>}<button type="button" className="btn primary full" data-help="received.make" onClick={()=>show({type:'expense',row:made.row})}><Check/>Préparer la dépense</button></>}
   {moves.length>0&&<><p className="hint">{moves.length>1?moves.length+' articles de ton stock sont sur cette facture. Ne les entre pas si tu as déjà noté la réception de la commande.':'Un article de ton stock est sur cette facture. Ne l’entre pas si tu as déjà noté la réception de la commande.'}</p><button type="button" className="btn outline full" data-help="received.stock" disabled={busy} onClick={()=>void enter()}><PackagePlus/>Entrer en stock</button></>}</section>}</Sheet>
}
