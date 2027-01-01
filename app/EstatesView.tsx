'use client';
import {useState} from 'react';
import {Building2,CalendarPlus,Check,ChevronRight,Copy,ExternalLink,FileCheck2,FileText,Landmark,Phone,Plus,UserRound} from 'lucide-react';
import {visitFor} from './company';
import {BillPDF} from './Billing';
import {billName,billTotal,emptyBook} from './invoicing';
import {chorusSite,estatesOf,estateText,missingOrders,onSpot,toFile,type Estate} from './estates';
import {newRow} from './kinds';
import {cap,euros,sectors,shortDate,type Person,type Visit} from './model';
import {NewButton,RecordLine} from './Records';
import {VisitLine} from './screens';
import {Empty,Long,Notice,Sheet,useJob,useModules,useRole,useWork,type Message} from './ui';
import {useNewQuote} from './QuotesView';

// Les clients qui paient pour d'autres adresses. En tête, ce qui retarde un paiement : un numéro qui manque, une facture pas encore déposée.
export function EstatesPanel(){
 const {rows,book=emptyBook(),getPerson,show}=useWork(),{can,may}=useRole(),has=useModules(),job=useJob(),billed=has('billing')&&may('money'),bills=billed?toFile(rows,book):[],orders=billed?missingOrders(rows,book):[],filed=[...rows.more.filing],payers=rows.people.filter(p=>estatesOf(rows,p.id).length);
 return <div className="board">
  {bills.length>0&&<section className="card pad"><div className="section-title"><h2>À déposer sur Chorus Pro <span className="count">{bills.length}</span></h2></div>
   <Long items={bills}>{b=><button key={b.id} className="clientline" data-help="chorus.open" onClick={()=>show({type:'chorus',id:b.number})}><span className="tile"><Landmark/></span><span className="grow"><b>{billName(b)+' '+b.number}</b><small>{getPerson(b.draft.clientId)?.name??b.draft.buyer}</small></span><strong>{euros(billTotal(b))}</strong><ChevronRight size={17}/></button>}</Long></section>}
  {orders.length>0&&<section className="card pad"><div className="section-title"><h2>Bon de commande à demander <span className="count">{orders.length}</span></h2></div>
   <p className="hint">{'Ces clients refusent une facture sans leur numéro. Écris-le sur la fiche '+job.of+'.'}</p><Long items={orders}>{v=><VisitLine key={v.id} v={v} withDate/>}</Long></section>}
  <section className="card pad"><div className="section-title"><h2>Lieux <span className="count">{rows.more.estate.length}</span></h2><NewButton kind="estate" row={()=>newRow('estate')}/></div>
   {payers.map(p=><div key={p.id} className="subsection"><h3>{p.name}</h3><Long items={estatesOf(rows,p.id)}>{e=><RecordLine key={e.id} row={e}/>}</Long></div>)}
   {!payers.length&&<Empty title="Aucun lieu enregistré" icon={Building2}>Ajoute une résidence, un logement loué ou une école, pour le client qui paie. Son adresse se remplira ensuite toute seule.</Empty>}</section>
  {billed&&filed.length>0&&<section className="card pad"><details className="fold"><summary data-help="chorus.past"><span className="grow">Factures déposées<small>{filed.length}</small></span></summary><Long items={filed}>{f=><RecordLine key={f.id} row={f} client sub={f.bill}/>}</Long></details></section>}
  {can('person')&&!rows.people.some(p=>p.sector)&&<p className="hint">Sur la fiche d’un client professionnel, dis s’il est syndic, agence ou mairie.</p>}</div>
}
// La fiche d'un lieu : y aller, y prévoir un travail, et ce qui s'y est déjà fait.
export function EstateSection({row:e}:{row:Estate}){
 const {rows,company,day,show}=useWork(),{can}=useRole(),has=useModules(),job=useJob(),draft=useNewQuote(),past=rows.visits.filter(v=>v.estate===e.id).reverse(),site=estateText(e);
 return <>{e.phone&&<a className="btn outline full" data-help="estate.call" href={'tel:'+e.phone.replace(/[^+0-9]/g,'')}><Phone/>{'Appeler '+(e.contact||'sur place')}</a>}
  <div className="tools split">{can('visit')&&<button className="btn primary" data-help="estate.visit" onClick={()=>show({type:'visit',row:{...visitFor(company,day,e.clientId),place:'onsite',estate:e.id,site}})}><CalendarPlus/>{cap(job.name)+' ici'}</button>}
   {has('estimates')&&can('quote')&&<button className="btn outline" data-help="estate.quote" onClick={()=>draft(e.clientId,undefined,'',{estate:e.id,address:site})}><Plus/>Devis ici</button>}</div>
  <section className="subsection"><h3>Déjà fait ici</h3><Long items={past}>{v=><VisitLine key={v.id} v={v} withDate/>}</Long>{!past.length&&<p className="muted">Rien pour l’instant.</p>}</section></>
}
// Sur la fiche du client qui paie.
export function ClientEstates({p}:{p:Person}){
 const {rows}=useWork(),list=estatesOf(rows,p.id);
 if(!list.length&&!p.sector)return null;
 return <section className="subsection"><div className="section-title"><h3>{(p.sector?sectors[p.sector]+', ':'')+(list.length>1?list.length+' lieux':list.length?'1 lieu':'aucun lieu')}</h3><NewButton kind="estate" row={()=>newRow('estate',{clientId:p.id})}/></div>
  <Long items={list} step={6}>{e=><RecordLine key={e.id} row={e}/>}</Long></section>
}
// Sur la fiche d'un travail : la personne à prévenir sur place, et le numéro que la facture devra porter.
export function JobPlace({v,p}:{v:Visit;p:Person}){
 const {rows}=useWork(),{may}=useRole(),has=useModules(),spot=onSpot(rows,v),need=!!p.ordered&&!v.po&&v.state!=='annule'&&may('money')&&has('billing');
 return <>{spot&&<p className="metainfo" data-help="job.spot"><UserRound/>{'Sur place\u00a0: '+(spot.contact||'une personne à prévenir')+(spot.phone?', ':'')}{spot.phone&&<><a href={'tel:'+spot.phone.replace(/[^+0-9]/g,'')}>{spot.phone}</a></>}</p>}
  {v.po&&<p className="metainfo"><FileCheck2/>{'Bon de commande '+v.po}</p>}{need&&<p className="warning" role="status">Ce client demande un bon de commande. Écris son numéro avec «&nbsp;Modifier&nbsp;» avant de facturer.</p>}</>
}
// Déposer une facture sur Chorus Pro : les trois numéros à recopier, le fichier, puis la note que c'est fait.
export function ChorusSheet({id}:{id:string}){
 const {rows,book=emptyBook(),day,show,save,busy}=useWork(),{can}=useRole(),[info,tell]=useState<Message|null>(null),b=book.docs.find(x=>x.number===id);
 if(!b)return <Sheet title="Facture introuvable">Actualise les données.</Sheet>;
 const {buyerSiret='',desk='',purchase,clientId,buyer}=b.draft,filing=rows.more.filing.find(f=>f.bill===b.number),numbers=[['SIRET du client',buyerSiret],['Code du service',desk],['Numéro d’engagement',purchase]] as const;
 async function copy(name:string,value:string){try{await navigator.clipboard.writeText(value);tell({text:name+' copié.'})}catch{tell({text:'Copie indisponible. Recopie le numéro à la main.',error:true})}}
 return <Sheet title="Déposer sur Chorus Pro" back={()=>show({type:'document',bill:b})}><h2>{billName(b)+' '+b.number}</h2><p>{buyer+', '+euros(billTotal(b))}</p>
  <dl className="values">{numbers.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value?<button type="button" className="link" data-help="chorus.copy" aria-label={'Copier '+value+'\u00a0: '+name} onClick={()=>void copy(name,value)}>{value}<Copy size={15}/></button>:'Non renseigné'}</dd></div>)}</dl>
  {(!desk||!purchase)&&<p className="hint">Beaucoup de services refusent une facture sans leur code et sans le numéro d’engagement. Les deux sont sur leur bon de commande.</p>}
  <Notice message={info}/><BillPDF bill={b}/>
  <a className="btn outline full" data-help="chorus.site" href={chorusSite} target="_blank" rel="noopener noreferrer"><ExternalLink/>Ouvrir Chorus Pro</a>
  <p className="hint">Connecte-toi avec ton compte, choisis «&nbsp;Déposer une facture&nbsp;», puis donne ce PDF. Relis bien ces numéros sur le site&nbsp;: depuis septembre 2026, une erreur fait rejeter la facture, et il faut en refaire une. Arwetowa n’envoie rien à ta place.</p>
  {filing?<button className="btn outline full" data-help="record.line" onClick={()=>show({type:'card',kind:'filing',id:filing.id})}><FileText/>{'Déposée le '+shortDate(filing.date)}</button>
   :can('filing')&&<button className="btn primary full" data-help="chorus.done" disabled={busy} onClick={async()=>{const row=newRow('filing',{clientId,bill:b.number,date:day});if(await save(row))show({type:'card',kind:'filing',id:row.id})}}><Check/>C’est déposé</button>}</Sheet>
}
export function FilingSection({row}:{row:{bill:string}}){
 const {book=emptyBook(),show}=useWork(),b=book.docs.find(x=>x.number===row.bill);
 return b?<button className="btn outline full" data-help="bill.line" onClick={()=>show({type:'document',bill:b})}><FileText/>{'Voir '+(b.kind==='credit'?'l’avoir ':'la facture ')+b.number}</button>:null
}
