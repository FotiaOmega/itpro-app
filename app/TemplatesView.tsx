'use client';
/* eslint-disable @next/next/no-img-element -- des photos de l'appareil, lues sur place : elles ne passent par aucun service d'optimisation */
import {useMemo,useState} from 'react';
import {CalendarPlus,Copy,Repeat2,Ruler} from 'lucide-react';
import {usualPlace,visitFor} from './company';
import {newRow} from './kinds';
import {LocalShot} from './LocalShot';
import {pretty,readable} from './model';
import {PrintButton} from './PrintButton';
import {NewButton,RecordList} from './Records';
import {VisitLine} from './screens';
import {answersText,answerWide,asksOf,habits,pastOf,type Precheck,type Template} from './templates';
import {Long,Notice,useJob,useRole,useWork,type Message} from './ui';
import {placeName} from './words';

// Les modèles, les vérifications et les pièces repérées. Un modèle se remplit sur sa fiche, et rien de ce qui y est écrit n'est gardé.
export function TemplatesPanel(){
 const {rows,show,company}=useWork(),{can}=useRole(),job=useJob(),{template,precheck,fixing}=rows.more,writes=can('template');
 const often=useMemo(()=>writes?habits(rows.visits,template):[],[writes,rows.visits,template]),spot=(minutes:number,place:Template['place'])=>readable(minutes)+' · '+placeName(place,company.trade);
 return <div className="board"><section className="card pad"><div className="section-title"><h2>Modèles <span className="count">{template.length}</span></h2><NewButton kind="template" row={()=>newRow('template',{minutes:60,place:usualPlace(company)})}/></div>
  <RecordList<'template'> items={template} sub={t=>{const n=asksOf(t.asks).length;return n+(n>1?' cases':' case')+' · '+spot(t.minutes,t.place)}} none={['Aucun modèle pour l’instant','Écris une fois ce que tu notes à chaque fois. La prochaine, il n’y aura plus qu’à remplir.']}/>
  {often.length>0&&<><h3>Ce que tu fais souvent</h3><p className="hint">{'Trouvé dans tes '+job.many+' terminé'+job.e+'s. Relis le texte, puis enregistre-le si tu veux en faire un modèle.'}</p>
   {often.map(h=><button key={h.label+h.minutes+h.place} className="clientline" data-help="template.habit" onClick={()=>show({type:'record',row:newRow('template',{label:h.label,asks:h.asks,minutes:h.minutes,place:h.place})})}><span className="tile"><Repeat2/></span><span className="grow"><b>{h.label}</b><small>{'fait '+h.count+' fois · '+spot(h.minutes,h.place)}</small></span></button>)}</>}</section>
 <div className="bill-stack"><section className="card pad"><div className="section-title"><h2>Vérifications <span className="count">{precheck.length}</span></h2><NewButton kind="precheck" row={()=>newRow('precheck')} second/></div>
   <RecordList<'precheck'> items={precheck} none={['Aucune vérification pour l’instant','Un oubli t’a coûté un aller-retour\u00a0? Écris-le ici\u00a0: il s’affichera avant '+job.the+', au bon moment.']}/></section>
  <section className="card pad"><div className="section-title"><h2>Pièces repérées <span className="count">{fixing.length}</span></h2><NewButton kind="fixing" row={()=>newRow('fixing')} second/></div>
   <button className="btn outline full" data-help="fixings.open" onClick={()=>show({type:'fixings'})}><Ruler/>Retrouver une pièce</button>
   <RecordList<'fixing'> items={fixing} none={['Aucune pièce pour l’instant','Note l’écart entre les deux fixations d’une poignée, d’une charnière ou d’un support\u00a0: tu la retrouveras en mesurant.']}/></section></div></div>
}
export function TemplateSection({row}:{row:Template}){
 const {company,day,date,page,show}=useWork(),{plans}=useRole(),job=useJob(),asks=asksOf(row.asks),[given,write]=useState<(string|boolean)[]>([]),[shots,hold]=useState<string[]>([]),[info,tell]=useState<Message|null>(null);
 const set=(i:number,value:string|boolean)=>{write(old=>asks.map((_,n)=>n===i?value:old[n]??''));tell(null)},text=answersText(row,given),said=text.split('\n').slice(1);
 async function copy(){try{await navigator.clipboard.writeText(text);tell({text:'Texte copié.'})}catch{tell({text:'Copie indisponible sur cet appareil.',error:true})}}
 return <><div className="form" data-draft="">
   {asks.map((ask,i)=>ask.is==='check'?<label key={i} className="check" data-help="template.answer"><input type="checkbox" checked={given[i]===true} onChange={e=>set(i,e.target.checked)}/>{ask.label}</label>
    :ask.is==='photo'?<LocalShot key={i} label={ask.label} url={shots[i]??''} taken={url=>hold(old=>asks.map((_,n)=>n===i?url:old[n]??''))} warn={text=>tell(text?{text,error:true}:null)} help="template.photo" drop="template.drop"><figure className="photo-full"><img src={shots[i]} alt={ask.label}/><figcaption>{ask.label+' · elle s’imprime avec la fiche'}</figcaption></figure></LocalShot>
    :<label key={i} data-help="template.answer">{ask.label}<input maxLength={answerWide} value={typeof given[i]==='string'?given[i]:''} onChange={e=>set(i,e.target.value)}/></label>)}
   <p className="hint">{'Rien n’est enregistré sur cette fiche. Imprime-la, ou reprends ses réponses dans '+job.a+'\u00a0: ton client pourra les lire dans le compte rendu.'}</p>
   {plans&&<button type="button" className="btn primary full" data-help="template.plan" onClick={()=>show({type:'visit',row:{...visitFor(company,page==='calendar'?date:day),label:row.label,minutes:row.minutes,place:row.place,travel:row.place==='onsite'?company.travel:0,work:said.join('\n')}})}><CalendarPlus/>Préparer {job.a}</button>}
   <div className="tools split"><button type="button" className="btn outline" data-help="template.copy" disabled={!said.length} onClick={copy}><Copy/>Copier le texte</button><PrintButton/></div><Notice message={info}/></div>
  {/* Ce qui sort de l'imprimante : les réponses, puis les photos. Le reste de la fenêtre ne s'imprime pas. */}
  <div className="only-paper filled-sheet"><p>{company.name+' · '+pretty(day)}</p><h2>{row.label}</h2>{said.map((line,i)=><p key={i}>{line}</p>)}{shots.map((url,i)=>url&&<figure key={i}><img src={url} alt=""/><figcaption>{asks[i]?.label}</figcaption></figure>)}</div></>
}
// Ce qu'une vérification aurait montré sur les travaux déjà faits : de quoi voir si elle tombe juste.
export function PrecheckSection({row}:{row:Precheck}){
 const {rows}=useWork(),job=useJob(),{total,hits}=useMemo(()=>pastOf(row,rows.visits),[row,rows.visits]),n=hits.length;
 if(!total)return <p className="hint">{'Elle s’affichera sur tes '+job.many+' qui lui ressemblent, jusqu’à la fin du travail.'}</p>;
 return <><p className="info" role="status">{n?'Elle se serait montrée pour '+(n>1?n+' '+job.many+' terminé'+job.e+'s':n+' '+job.name+' terminé'+job.e)+' sur '+total+'.':job.none+' terminé'+job.e+' ne lui ressemble.'}</p>
  {!n&&<p className="hint">Essaie un mot plus court, ou un autre lieu.</p>}<Long items={[...hits].reverse()} step={5}>{v=><VisitLine key={v.id} v={v} withDate/>}</Long></>
}
