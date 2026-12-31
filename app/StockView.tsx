'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {ArrowLeftRight,Ban,Boxes,Check,ClipboardCheck,MapPinned,PackageCheck,Plus,Printer,QrCode,ScanBarcode,Send,ShoppingCart,Store,Truck} from 'lucide-react';
import {Compose} from './Compose';
import {newRow,orderStates} from './kinds';
import {cap,euros,pretty,shift,shortDate,type Visit} from './model';
import {NewButton,RecordLine,RecordList} from './Records';
import {amount,askSupplier,average,counted,effect,findCode,levels,loading,loadOf,margin,matches,placed,received,shortages,toOrder,transferred,worth,type Article,type Kit,type Order} from './stock';
import {Empty,LogoImage,Long,Notice,SearchBox,Sheet,useJob,useModules,useRole,useWork,type Message} from './ui';

const number=(text:string)=>text.trim()?Number(text.replace(',','.').replace(/\s/g,'')):0,good=(n:number)=>Number.isFinite(n)&&n>=0&&n<=99999&&Math.round(n*100)/100===n;
const text=(n:number)=>String(n).replace('.',','),blank='data:image/svg+xml;utf8,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E';
// Où vont ou d'où viennent les pièces. Le dépôt est toujours là, sans fiche à créer.
function SpotSelect({help,label,value,set}:{help:string;label:string;value:string;set:(id:string)=>void}){
 const {rows}=useWork();
 return <label data-help={help}>{label}<select value={value} onChange={e=>set(e.target.value)}><option value="">Dépôt</option>{rows.more.spot.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
}
type Detector={detect:(image:ImageBitmap)=>Promise<{rawValue:string}[]>};
// Lire un code avec l'appareil photo. Seuls certains navigateurs savent le faire : ailleurs, le bouton n'est pas là.
function Scan({found}:{found:(code:string)=>void}){
 const [able,set]=useState(false);
 useEffect(()=>{const timer=window.setTimeout(()=>set('BarcodeDetector' in window));return ()=>window.clearTimeout(timer)},[]);
 async function read(file?:File){
  if(!file)return;
  try{const Reader=(window as unknown as {BarcodeDetector:new()=>Detector}).BarcodeDetector,[code]=await new Reader().detect(await createImageBitmap(file));found(code?.rawValue??'')}catch{found('')}
 }
 return able&&<label className="btn outline compact filebtn" data-help="stock.scan"><ScanBarcode/>Scanner<input type="file" accept="image/*" capture="environment" onChange={e=>{void read(e.target.files?.[0]);e.target.value=''}}/></label>
}
export function Stock(){
 const {rows,show}=useWork(),{may,can,reads}=useRole(),[q,setQ]=useState(''),[low,only]=useState(false),[info,tell]=useState<Message|null>(null),all=levels(rows),missing=new Set(shortages(rows).map(s=>s.item.id)),coming=rows.more.order.filter(o=>o.state==='brouillon'||o.state==='envoyee').length;
 const list=rows.more.item.filter(i=>(!low||missing.has(i.id))&&matches(i,q)),supplier=(id:string)=>rows.more.supplier.find(s=>s.id===id)?.label;
 function scanned(code:string){const one=findCode(rows,code);if(one)show({type:'card',kind:'item',id:one.id});else tell({text:code?'Aucun article ne porte le code '+code+'.':'Aucun code lisible sur cette photo.',error:true})}
 return <div className="board"><section className="card pad"><div className="section-title"><h2>Articles <span className="count">{rows.more.item.length}</span></h2><NewButton kind="item" row={()=>newRow('item')}/></div>
  <form className="filters" data-passing="" onSubmit={e=>{e.preventDefault();const one=findCode(rows,q);if(one)scanned(q)}}><SearchBox value={q} set={v=>{setQ(v);tell(null)}} placeholder="Nom, référence ou code"/><Scan found={scanned}/></form><Notice message={info}/>
  <div className="tabs" data-help="stock.tabs">{[false,true].map(v=><button key={String(v)} className={low===v?'on':''} aria-pressed={low===v} onClick={()=>only(v)}>{v?'À commander · '+missing.size:'Tout'}</button>)}</div>
  <Long items={list}>{i=><RecordLine key={i.id} row={i} sub={[i.ref,supplier(i.supplierId)].filter(Boolean).join(' · ')} end={<span className={missing.has(i.id)?'alert-text':''}>{amount(all.get(i.id)!.free,i.unit)}</span>}/>}</Long>
  {!list.length&&<Empty title={q?'Aucun article trouvé':low?'Rien à commander':'Aucun article pour l’instant'} icon={Boxes}>{q?'Essaie un seul mot, ou la référence entière.':low?'Tous tes articles sont au-dessus de leur seuil.':'Un article garde sa référence, ses prix et ce qu’il t’en reste.'}</Empty>}
 </section>
 <section className="card pad"><h2>Gérer</h2>{reads('order')&&<div className="totals two" data-help="stock.worth">{may('books')&&<div><small>Valeur du stock</small><b>{euros(worth(rows))}</b></div>}<div><small>Commandes en cours</small><b>{coming}</b></div></div>}
  <div className="actionrows">{reads('order')&&<button data-help="orders.open" onClick={()=>show({type:'orders'})}><span className="tile"><ShoppingCart/></span>Commandes</button>}
   {can('move')&&<button data-help="count.open" onClick={()=>show({type:'count'})}><span className="tile"><ClipboardCheck/></span>Faire l’inventaire</button>}
   <button data-help="stock.suppliers" onClick={()=>show({type:'list',kind:'supplier'})}><span className="tile"><Store/></span>Fournisseurs</button>
   <button data-help="stock.spots" onClick={()=>show({type:'list',kind:'spot'})}><span className="tile"><MapPinned/></span>Lieux de stock</button>
   <button data-help="stock.labels" onClick={()=>show({type:'labels'})}><span className="tile"><QrCode/></span>Étiquettes</button></div></section></div>
}
export function ItemSection({row}:{row:Article}){
 const {rows,day,show}=useWork(),{can}=useRole(),level=levels(rows).get(row.id)!,rate=margin(row),name=(id:string)=>id?rows.more.spot.find(s=>s.id===id)?.label??'Lieu effacé':'Dépôt',moves=rows.more.move.filter(m=>m.itemId===row.id);
 return <><div className="totals" data-help="stock.level"><div><small>En stock</small><b>{amount(level.total,row.unit)}</b></div><div><small>Réservé</small><b>{amount(level.held,row.unit)}</b></div><div><small>Disponible</small><b>{amount(level.free,row.unit)}</b></div></div>
  {level.spots.length>0&&<dl className="values">{level.spots.map(id=><div key={id}><dt>{name(id)}</dt><dd>{amount(level.at(id),row.unit)}</dd></div>)}</dl>}
  {(average(rows,row)>0||rate!==null)&&<dl className="values">{average(rows,row)>0&&<div><dt>Prix moyen payé</dt><dd>{euros(average(rows,row))}</dd></div>}{rate!==null&&<div><dt>Marge sur le prix de vente</dt><dd>{rate+'\u00a0%'}</dd></div>}</dl>}
  {can('move')&&<div className="stack"><button className="btn primary" data-help="move.new" onClick={()=>show({type:'record',row:newRow('move',{itemId:row.id,date:day,cost:row.buy})})}><Plus/>Entrée ou sortie</button>
   <div className="tools split"><button className="btn outline" data-help="transfer.open" onClick={()=>show({type:'transfer',id:row.id})}><ArrowLeftRight/>Changer de lieu</button>
    {can('order')&&<button className="btn outline" data-help="stock.order" onClick={()=>show({type:'record',row:newRow('order',{supplierId:row.supplierId,date:day,lines:[{item:row.id,label:row.label,qty:Math.max(1,row.target-level.free),price:row.buy}]})})}><ShoppingCart/>Commander</button>}</div></div>}
  <h3>{'Mouvements · '+moves.length}</h3><Long items={moves} step={8}>{m=><RecordLine key={m.id} row={m} sub={[shortDate(m.date),name(m.spotId),m.notes].filter(Boolean).join(' · ')} end={(effect(m)>0?'+':'−')+amount(m.qty,row.unit)}/>}</Long></>
}
export function OrdersSheet(){
 const {rows,day,saveAll,busy,show}=useWork(),{can}=useRole(),missing=shortages(rows).length,name=(o:Order)=>rows.more.supplier.find(s=>s.id===o.supplierId)?.label??'Fournisseur à choisir';
 const sum=(o:Order)=>o.lines.reduce((n,l)=>n+Math.round(l.qty*l.price),0),order={brouillon:0,envoyee:1,recue:2,annulee:3},list=[...rows.more.order].sort((a,b)=>order[a.state]-order[b.state]);
 return <Sheet title="Commandes"><div className="section-title"><h2>{list.length+(list.length>1?' commandes':' commande')}</h2><NewButton kind="order" row={()=>newRow('order',{date:day})}/></div>
  {missing>0&&can('order')&&<button className="btn outline full" data-help="orders.fill" disabled={busy} onClick={async()=>{const made=await saveAll(toOrder(rows,day));if(made?.length===1)show({type:'card',kind:'order',id:made[0].id})}}><ShoppingCart/>{'Préparer ce qui manque · '+missing}</button>}
  <RecordList<'order'> items={list} none={['Aucune commande','Une commande garde ce que tu as demandé, puis entre en stock à la réception.']} sub={o=>[name(o),orderStates[o.state],shortDate(o.date)].join(' · ')} end={o=>sum(o)?euros(sum(o)):undefined}/></Sheet>
}
export function OrderSection({row}:{row:Order}){
 const {rows,company,save,busy,show}=useWork(),{can}=useRole(),[writing,write]=useState(false),supplier=rows.more.supplier.find(s=>s.id===row.supplierId),items=new Map(rows.more.item.map(i=>[i.id,i]));
 return <><p className={row.state==='recue'?'info ok':'info'} role="status">{'Commande '+orderStates[row.state].toLocaleLowerCase('fr-FR')+(row.state==='envoyee'&&row.due?', prévue le '+pretty(row.due):'')}</p>
  <table className="plain"><thead><tr><th>Article</th><th>Quantité</th><th>Reçu</th></tr></thead><tbody>{row.lines.map((l,i)=><tr key={i}><td>{l.label}</td><td>{amount(l.qty,items.get(l.item)?.unit)}</td><td>{amount(l.got??0,items.get(l.item)?.unit)}</td></tr>)}</tbody></table>
  {writing&&<Compose person={supplier&&{id:'',phone:supplier.phone,email:supplier.mail}} subject={'Commande de '+company.name} body={askSupplier(company,row,rows)}/>}
  {can('order')&&<div className="stack">{row.state==='brouillon'&&<>{!writing&&<button className="btn primary" data-help="order.write" onClick={()=>write(true)}><Send/>Préparer le message</button>}
    <button className={'btn '+(writing?'primary':'outline')} data-help="order.sent" disabled={busy} onClick={()=>save({...row,state:'envoyee'})}><Check/>Commande envoyée</button></>}
   {row.state==='envoyee'&&<button className="btn primary" data-help="order.receive" onClick={()=>show({type:'receive',id:row.id})}><PackageCheck/>Recevoir</button>}
   {(row.state==='brouillon'||row.state==='envoyee')&&<button className="link minor" data-help="order.cancel" disabled={busy} onClick={()=>save({...row,state:'annulee'})}><Ban size={16}/>Annuler la commande</button>}</div>}</>
}
// Trois fenêtres au même dessin : des quantités à vérifier, un lieu, puis tout s'enregistre ensemble.
function Quantities({title,hint,list,start,help,spot,button,submit,back}:{title:string;hint:string;list:{name:string;unit:string}[];start:number[];help:string;spot:string;button:string;submit:(qty:number[],spot:string)=>Promise<void>;back:()=>void}){
 const {busy}=useWork(),[typed,type]=useState(()=>start.map(text)),[place,choose]=useState(''),[info,tell]=useState<Message|null>(null);
 async function send(e:FormEvent){
  e.preventDefault();const qty=typed.map(number);
  if(!qty.every(good))return tell({text:'Vérifie les quantités\u00a0: des nombres, avec deux décimales au plus.',error:true});
  try{await submit(qty,place)}catch(problem){tell({text:problem instanceof Error?problem.message:'Vérifie les quantités.',error:true})}
 }
 return <Sheet title={title} back={back}><form className="form" onSubmit={send}><p className="hint">{hint}</p>{list.map(({name,unit},i)=><label key={i} data-help={help+'.qty'}>{name+unit}<input inputMode="decimal" maxLength={9} value={typed[i]} onChange={e=>{type(typed.map((t,n)=>n===i?e.target.value:t));tell(null)}}/></label>)}
  <SpotSelect help={help+'.spot'} label={spot} value={place} set={choose}/><Notice message={info}/><button className="btn primary full" data-help={help+'.save'} disabled={busy}><Check/>{button}</button></form></Sheet>
}
export function ReceiveSheet({id}:{id:string}){
 const {rows,day,saveAll,show}=useWork(),order=rows.more.order.find(o=>o.id===id),items=new Map(rows.more.item.map(i=>[i.id,i])),back=()=>show({type:'card',kind:'order',id});
 if(!order)return <Sheet title="Recevoir">Commande introuvable. Actualise les données.</Sheet>;
 return <Quantities title="Recevoir la commande" hint="Corrige ce qui n’est pas arrivé. Le reste attendra une prochaine livraison." help="receive" spot="Ranger dans" button="Entrer en stock" back={back}
  list={order.lines.map(l=>({name:l.label,unit:unitOf(items.get(l.item))}))} start={order.lines.map(l=>Math.round((l.qty-(l.got??0))*100)/100)} submit={async(qty,spot)=>{if(await saveAll(received(order,qty,day,spot)))back()}}/>
}
const unitOf=(i?:Article)=>i&&i.unit!=='u'?' ('+amount(0,i.unit).slice(2)+')':'';
export function PlaceSheet({id}:{id:string}){
 const {rows,day,saveAll,show}=useWork(),kit=rows.more.kit.find(k=>k.id===id),visit=rows.visits.find(v=>v.id===kit?.visitId),items=new Map(rows.more.item.map(i=>[i.id,i]));
 if(!kit||!visit)return <Sheet title="Pièces posées">Liste introuvable. Actualise les données.</Sheet>;
 const back=()=>show({type:'detail',id:visit.id});
 return <Quantities title="Pièces posées" hint="Écris ce qui a vraiment été posé. Mets 0 pour ce qui n’a pas servi." help="place" spot="Prises dans" button="Sortir du stock" back={back}
  list={kit.lines.map(l=>({name:l.label,unit:unitOf(items.get(l.item))}))} start={kit.lines.map(l=>l.qty)} submit={async(qty,spot)=>{if(await saveAll(placed(kit,visit,qty,day,spot)))back()}}/>
}
export function TransferSheet({id}:{id:string}){
 const {rows,day,saveAll,busy,show}=useWork(),item=rows.more.item.find(i=>i.id===id),[from,leave]=useState(''),[to,reach]=useState(''),[qty,type]=useState('1'),[info,tell]=useState<Message|null>(null),back=()=>show({type:'card',kind:'item',id});
 if(!item)return <Sheet title="Changer de lieu">Article introuvable. Actualise les données.</Sheet>;
 async function send(e:FormEvent){
  e.preventDefault();const n=number(qty);
  if(from===to)return tell({text:'Choisis deux lieux différents.',error:true});
  if(!good(n)||!n)return tell({text:'Écris une quantité plus grande que zéro.',error:true});
  if(await saveAll(transferred(item!,from,to,n,day)))back();
 }
 return <Sheet title="Changer de lieu" back={back}><form className="form" onSubmit={send}><h2>{item.label}</h2><SpotSelect help="transfer.from" label="Prendre dans" value={from} set={v=>{leave(v);tell(null)}}/><SpotSelect help="transfer.to" label="Ranger dans" value={to} set={v=>{reach(v);tell(null)}}/>
  <label data-help="transfer.qty">{'Quantité'+unitOf(item)}<input inputMode="decimal" maxLength={9} value={qty} onChange={e=>type(e.target.value)}/></label>{!rows.more.spot.length&&<p className="hint">Ajoute d’abord un lieu, comme ton camion, dans «&nbsp;Lieux de stock&nbsp;».</p>}
  <Notice message={info}/><button className="btn primary full" data-help="transfer.save" disabled={busy}><Check/>Déplacer</button></form></Sheet>
}
// L'inventaire : ce que l'artisan compte vraiment, lieu par lieu. Une case laissée vide n'est pas comptée.
export function CountSheet(){
 const {rows,day,saveAll,busy,show,msg}=useWork(),[spot,choose]=useState(''),[typed,type]=useState<Record<string,string>>({}),[q,setQ]=useState(''),[info,tell]=useState<Message|null>(null),all=levels(rows),list=rows.more.item.filter(i=>matches(i,q));
 async function send(e:FormEvent){
  e.preventDefault();const found=Object.fromEntries(Object.entries(typed).filter(([,t])=>t.trim()).map(([id,t])=>[id,number(t)]));
  if(!Object.values(found).every(good))return tell({text:'Vérifie les quantités\u00a0: des nombres, avec deux décimales au plus.',error:true});
  const gaps=counted(rows,spot,found,day);
  if(!Object.keys(found).length)return tell({text:'Écris au moins une quantité.',error:true});
  // Quatre-vingts lignes au plus par envoi.
  for(let i=0;i<gaps.length;i+=80)if(!await saveAll(gaps.slice(i,i+80)))return;
  show(null);msg(gaps.length?gaps.length+(gaps.length>1?' écarts corrigés':' écart corrigé'):'Tout est juste\u00a0: aucun écart');
 }
 return <Sheet title="Inventaire"><form className="form" onSubmit={send}><p className="hint">Compte ce qu’il y a vraiment. Laisse vide ce que tu n’as pas compté.</p><SpotSelect help="count.spot" label="Lieu compté" value={spot} set={v=>{choose(v);type({});tell(null)}}/>
  {rows.more.item.length>5&&<SearchBox value={q} set={setQ} placeholder="Nom, référence ou code"/>}
  <Long items={list}>{i=><label key={i.id} className="count-line" data-help="count.value"><span>{i.label}<small>{'Prévu\u00a0: '+amount(all.get(i.id)!.at(spot),i.unit)}</small></span><input inputMode="decimal" maxLength={9} aria-label={'Compté, '+i.label} value={typed[i.id]??''} onChange={e=>{type({...typed,[i.id]:e.target.value});tell(null)}}/></label>}</Long>
  {!rows.more.item.length&&<Empty title="Aucun article à compter" icon={Boxes}>Ajoute d’abord tes articles.</Empty>}<Notice message={info}/>
  {rows.more.item.length>0&&<button className="btn primary full" data-help="count.save" disabled={busy}><Check/>Corriger les écarts</button>}</form><button className="btn outline full" data-help="sheet.close" onClick={()=>show(null)}>Fermer</button></Sheet>
}
// Une planche d'étiquettes à coller sur les bacs. Le dessin contient le code-barres, sinon la référence.
export function LabelsSheet(){
 const {rows}=useWork(),list=rows.more.item.filter(i=>i.code||i.ref),[images,draw]=useState<Record<string,string>>({}),codes=list.map(i=>i.code||i.ref).join('\n');
 useEffect(()=>{let open=true;void import('uqr').then(({renderSVG})=>{if(open)draw(Object.fromEntries(codes.split('\n').filter(Boolean).map(code=>[code,'data:image/svg+xml;utf8,'+encodeURIComponent(renderSVG(code,{border:1}))])))});return ()=>{open=false}},[codes]);
 return <Sheet title="Étiquettes" wide><p className="hint not-paper">Une étiquette par article qui a un code-barres ou une référence. Colle-les sur tes bacs, puis scanne-les ou tape leur code dans le stock.</p>
  {list.length?<div className="document paper labels">{list.map(i=><div key={i.id} className="tag"><LogoImage image={images[i.code||i.ref]??blank}/><b>{i.label}</b><small>{i.ref||i.code}</small></div>)}</div>:<Empty title="Aucune étiquette à imprimer" icon={QrCode}>Donne une référence ou un code-barres à tes articles.</Empty>}
  {list.length>0&&<button className="btn primary full" data-help="labels.print" onClick={()=>window.print()}><Printer/>Imprimer les étiquettes</button>}</Sheet>
}
// Sur la fiche d'un travail : le matériel prévu, puis ce qui a été posé.
export function VisitKit({v}:{v:Visit}){
 const {rows,show}=useWork(),has=useModules(),{can}=useRole(),kits=rows.more.kit.filter(k=>k.visitId===v.id),open=can('kit')&&(v.state==='plan'||v.state==='actif');
 if(!kits.length&&!open)return null;
 return <section className="subsection"><h3>À emporter</h3>{kits.map(k=><KitLine key={k.id} k={k} ready={has('stock')&&v.state!=='plan'&&!k.used&&k.lines.some(l=>l.item)}/>)}
  {open&&!kits.some(k=>!k.used)&&<button className="btn outline full" data-help="kit.new" onClick={()=>show({type:'record',row:newRow('kit',{visitId:v.id})})}><Plus/>Prévoir ce qu’il faut emporter</button>}</section>
}
function KitLine({k,ready}:{k:Kit;ready:boolean}){
 const {show}=useWork();
 return <><RecordLine row={k} sub={k.used?'Sorti du stock le '+shortDate(k.used):k.lines.map(l=>text(l.qty)+' × '+l.label).join(', ')}/>{ready&&<button className="btn outline full" data-help="kit.place" onClick={()=>show({type:'place',id:k.id})}><PackageCheck/>Valider les pièces posées</button>}</>
}
// Le chargement du matin. Chaque case cochée s'enregistre peu après le dernier appui : deux personnes voient la même liste.
export function Loading(){
 const {rows,day,save,show}=useWork(),job=useJob(),[ahead,look]=useState(false),on=ahead?shift(day,1):day,list=loading(rows,on),kept=loadOf(rows,on),[mine,tick]=useState<{on:string;done:string[]}|null>(null);
 const done=mine?.on===on?mine.done:kept.done,all=list.flatMap(l=>l.things.map(t=>t.key)),count=all.filter(k=>done.includes(k)).length,waiting=mine?.on===on&&JSON.stringify(mine.done)!==JSON.stringify(kept.done);
 useEffect(()=>{if(!waiting||!mine)return;const timer=window.setTimeout(()=>void save({...kept,done:mine.done}),700);return ()=>window.clearTimeout(timer)},[waiting,mine,kept,save]);
 return <section className="card pad"><div className="section-title"><h2>{cap(pretty(on,{weekday:'long',day:'numeric',month:'long'}))}</h2>{all.length>0&&<span className="count">{count+' sur '+all.length}</span>}</div>
  <div className="tabs" data-help="loading.day">{['Aujourd’hui','Demain'].map((l,i)=><button key={l} className={ahead===!!i?'on':''} aria-pressed={ahead===!!i} onClick={()=>look(!!i)}>{l}</button>)}</div>
  {list.map(({visit,things})=><div className="subsection" key={visit.id}><button className="clientline" data-help="job.line" onClick={()=>show({type:'detail',id:visit.id})}><span className="tile"><Truck/></span><span className="grow"><b>{visit.time+' · '+visit.label}</b><small>{things.length?things.some(t=>t.from==='devis')?'D’après ce que le client a signé':'Prévu sur la fiche':'Rien de prévu. Ouvre la fiche pour l’ajouter.'}</small></span></button>
   <div className="ticks">{things.map(t=><label key={t.key} className="check" data-help="loading.tick"><input type="checkbox" checked={done.includes(t.key)} onChange={e=>tick({on,done:e.target.checked?[...done,t.key]:done.filter(k=>k!==t.key)})}/>{amount(t.qty,t.unit)+(t.unit==='u'?' × ':' de ')+t.label}</label>)}</div></div>)}
  {!list.length&&<Empty title={job.none+(ahead?' demain':' aujourd’hui')} icon={Truck}>Ce qu’il faut prendre s’affiche ici, d’après ce que tu as prévu et ce que tes clients ont signé.</Empty>}</section>
}
