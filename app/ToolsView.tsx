'use client';
import {useCallback,useState} from 'react';
import {Check,Drill,ShieldAlert} from 'lucide-react';
import {newRow,toolStates} from './kinds';
import {euros,normalized,pretty,shortDate} from './model';
import {PDFButtons} from './paper';
import {NewButton,RecordLine} from './Records';
import {ownerOf} from './seller';
import {claimProblems,deadline,held,pickable,pieces,stolen,theftRows,toCheck,worthOf,type Theft,type Tool} from './tools';
import {Empty,Long,SearchBox,useIssuer,useLogo,useRole,useWork} from './ui';

export function Tools(){
 const {rows,day,show}=useWork(),{can,reads}=useRole(),[q,setQ]=useState(''),[gone,see]=useState(false),here=held(rows),checks=toCheck(rows,day),worth=worthOf(here);
 const list=rows.more.tool.filter(t=>here.includes(t)!==gone&&normalized([t.label,t.brand,t.serial,t.holder].join(' ')).includes(normalized(q))),out=rows.more.tool.length-here.length;
 return <div className="board"><section className="card pad"><div className="section-title"><h2>Outils <span className="count">{here.length}</span></h2><NewButton kind="tool" row={()=>newRow('tool')}/></div>
  {rows.more.tool.length>5&&<SearchBox value={q} set={setQ} placeholder="Nom, marque ou numéro de série"/>}
  {out>0&&<div className="tabs" data-help="tools.tabs">{[false,true].map(v=><button key={String(v)} className={gone===v?'on':''} aria-pressed={gone===v} onClick={()=>see(v)}>{v?'Volés ou vendus · '+out:'Présents'}</button>)}</div>}
  <Long items={list}>{t=><RecordLine key={t.id} row={t} end={t.serial?undefined:<span className="alert-text">Sans numéro</span>}/>}</Long>
  {!list.length&&<Empty title={q?'Aucun outil trouvé':gone?'Aucun outil volé ou vendu':'Aucun outil pour l’instant'} icon={Drill}>{q?'Essaie un seul mot.':'Note tes outils avec leur numéro de série et leur preuve d’achat\u00a0: en cas de vol, ton dossier est déjà prêt.'}</Empty>}</section>
 {(reads('theft')||checks.length>0)&&<section className="card pad">{reads('theft')&&<h2>En cas de vol</h2>}{worth>0&&<div className="totals two" data-help="tools.worth"><div><small>Payés à l’achat</small><b>{euros(worth)}</b></div><div><small>Sans numéro de série</small><b>{here.filter(t=>!t.serial).length}</b></div></div>}
  {can('theft')&&<button className="btn outline full" data-help="theft.new" onClick={()=>show({type:'record',row:newRow('theft',{date:day})})}><ShieldAlert/>Déclarer un vol</button>}
  <Long items={rows.more.theft}>{t=><RecordLine key={t.id} row={t} end={t.tools.length?t.tools.length+(t.tools.length>1?' outils':' outil'):undefined}/>}</Long>
  {checks.length>0&&<><h3>À faire vérifier</h3>{checks.map(t=><RecordLine key={t.id} row={t} sub={'avant le '+shortDate(t.revision)}/>)}</>}</section>}</div>
}
export function ToolSection({row}:{row:Tool}){
 const {rows,day,show}=useWork(),{can}=useRole(),claim=rows.more.theft.find(t=>t.tools.includes(row.id));
 return <>{row.state!=='ok'&&<p className={row.state==='vole'?'warning':'info'} role="status">{toolStates[row.state]+(row.holder&&row.state==='prete'?'\u00a0: '+row.holder:'')}</p>}
  {(!row.serial||!row.bill)&&row.state!=='vendu'&&<p className="hint">{!row.serial&&!row.bill?'Ajoute le numéro de série et celui de la facture':!row.serial?'Ajoute le numéro de série':'Ajoute le numéro de la facture'}&nbsp;: l’assureur les demande après un vol.</p>}
  {claim?<button className="btn outline full" data-help="tool.claim" onClick={()=>show({type:'card',kind:'theft',id:claim.id})}><ShieldAlert/>Voir la déclaration de vol</button>
   :row.state!=='vendu'&&can('theft')&&<button className="link minor" data-help="theft.new" onClick={()=>show({type:'record',row:newRow('theft',{date:day,tools:[row.id]})})}>On me l’a volé</button>}</>
}
export function TheftSection({row}:{row:Theft}){
 const {rows,saveAll,busy,company}=useWork(),[picked,pick]=useState<string[]|null>(null),issuer=useIssuer(),logo=useLogo(company.logo);
 // Un vol déclaré depuis la fiche d'un outil le contient déjà, mais l'outil n'est pas encore marqué volé.
 const chosen=picked??row.tools,list=pickable(rows,row),waiting=theftRows(rows,{...row,tools:chosen}).length>1||chosen.length!==row.tools.length,problems=claimProblems(rows,row);
 const content=JSON.stringify([row,rows.more.tool.filter(t=>row.tools.includes(t.id)),{...ownerOf(company,issuer),logo}]);
 const build=useCallback(async()=>{const [theft,tools,owner]=JSON.parse(content);return (await import('./claimPdf')).makeClaimPDF(theft,tools,owner)},[content]);
 return <><h3>Outils volés</h3>{list.length>0?<div className="ticks picks">{list.map(t=><label key={t.id} className="check" data-help="theft.pick"><input type="checkbox" checked={chosen.includes(t.id)} onChange={e=>pick(e.target.checked?[...chosen,t.id]:chosen.filter(id=>id!==t.id))}/>{[t.label,t.brand,t.serial].filter(Boolean).join(' · ')}</label>)}</div>
   :<p className="muted">Aucun outil noté. Ajoute-les dans «&nbsp;Outillage&nbsp;», puis reviens ici.</p>}
  {waiting&&<button className="btn primary full" data-help="theft.mark" disabled={busy} onClick={async()=>{if(await saveAll(theftRows(rows,{...row,tools:chosen})))pick(null)}}><Check/>{chosen.length?'Marquer ces outils comme volés':'Enregistrer'}</button>}
  <p className="info" role="status">{'Préviens ton assureur avant le '+pretty(deadline(row.date))+' au soir. Ton contrat peut laisser plus de temps, jamais moins.'}</p>
  {problems.length>0&&<div className="warning"><b>Pour un dossier plus solide</b><ul>{problems.slice(0,8).map(p=><li key={p}>{p}</li>)}</ul></div>}
  <h3>À joindre</h3><ul className="plain-list" data-help="theft.pieces">{pieces(row).map(p=><li key={p}>{p}</li>)}</ul>
  <p className="hint">C’est ce que les assureurs demandent d’habitude. La liste de ton contrat compte d’abord.</p>
  {!waiting&&stolen(rows,row).length>0&&<PDFButtons name={'Vol-'+row.date} title="Déclaration de vol" build={build} print={false}/>}</>
}
