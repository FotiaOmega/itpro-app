'use client';
import {useState} from 'react';
import {MessageSquareText,Plus} from 'lucide-react';
import {Compose} from './Compose';
import {currentBills,emptyBook} from './invoicing';
import {canGrow} from './payments';
import {QuoteLine} from './QuotesView';
import {extraMessage,moreWork,quoteTotal} from './quotes';
import {hourText} from './dates';
import {euros,pretty,type Visit} from './model';
import {rushMessage} from './rush';
import {Notice,Sheet,useJob,useModules,useRole,useWork,type Message,type Panel} from './ui';

// Les travaux en plus d'un travail : ce qui s'est découvert sur place, chiffré puis accepté par le client avant de le faire.
export function JobExtras({v}:{v:Visit}){
 const {rows,day,company,show,book=emptyBook()}=useWork(),has=useModules(),{can}=useRole(),job=useJob(),list=rows.quotes.filter(q=>q.job===v.id),rushed=list.some(q=>q.urgent);
 const open=has('estimates')&&can('quote')&&v.state!=='devis'&&canGrow(rows,currentBills(book),v);
 if(!list.length&&!open)return null;
 function add(){const next:Panel={type:'estimate',row:moreWork(company,day,v,book.issuer,rows.quotes.find(q=>q.id===v.quote))};show(book.issuer?next:{type:'issuer',next})}
 return <section className="subsection" data-help="extra.box"><div className="section-title"><h3>{rushed?'Devis et travaux en plus':'Travaux en plus'}</h3>{open&&<button className="link" data-help="extra.new" onClick={add}><Plus size={16}/>Ajouter</button>}</div>
  {list.map(q=><QuoteLine key={q.id} q={q}/>)}
  {!list.length&&<p className="hint">{'Un imprévu sur '+job.the+'\u00a0? Chiffre-le et fais-le accepter avant de commencer.'}</p>}</section>
}
// Le lien ne se montre qu'une fois : la base n'en garde que l'empreinte.
export function AddonSheet({id,ready=''}:{id:string;ready?:string}){
 const {rows,company,getPerson,show,save,act,day,busy}=useWork(),q=rows.quotes.find(x=>x.id===id),v=rows.visits.find(x=>x.id===q?.job),p=getPerson(q?.clientId??'');
 const job=useJob(),[token,set]=useState(ready),[info,tell]=useState<Message|null>(null),[working,wait]=useState(false);
 if(!q||!v||!p||q.accepted||q.refused)return <Sheet title="Travaux indisponibles">Actualise les données.</Sheet>;
 const back=()=>show({type:'quote',id});
 async function make(){
  wait(true);tell(null);
  // Le devis s'ouvre à l'accord en ligne en même temps que le lien : il dit alors où y renoncer.
  if(!q!.shared&&!await save({...q!,shared:day})){wait(false);return}
  const {data,problem}=await act<{token:string}>('/api/addon',{action:'make',quote:id},'token');
  wait(false);if(data)set(data.token);else tell(problem?{text:problem,error:true}:null);
 }
 if(token){
  const link=(typeof location==='undefined'?'':location.origin)+'/accord#'+token,{subject,body}=q.urgent?rushMessage(q,v,company,link):extraMessage(q,v.label,company,link);
  return <Sheet title="Le lien est prêt" back={back}><Compose direct person={p} subject={subject} body={body} other={(l,t)=>q.urgent?l.rushLetter(t,q,v,company,link):l.extraLetter(t,q,v.label,company,link)} note={(q.urgent?'Dépannage urgent envoyé':'Travaux en plus envoyés')+' pour accord\u00a0: '+q.label}/>{q.urgent&&<p className="hint">{'Dès qu’il accepte, tu reçois un e-mail et '+job.the+' prend ce prix. Touche ensuite «\u00a0En route\u00a0» pour le prévenir de ton arrivée.'}</p>}</Sheet>
 }
 return <Sheet title="Faire accepter par SMS" back={back}><h2>{q.label}</h2><p>{q.urgent?euros(quoteTotal(q))+' en tout, le '+pretty(v.date)+' vers '+hourText(v.time)+'.':euros(quoteTotal(q))+' en plus, pour «\u00a0'+v.label+'\u00a0».'}</p>
  <p>{p.name} lit le détail sur son téléphone, écrit son nom et touche «&nbsp;Accepter&nbsp;». L’heure, son appareil et son adresse internet sont gardés comme preuve, et le prix du travail suit tout seul.</p>
  <button className="btn primary full" data-help="extra.make" disabled={working||busy} onClick={()=>void make()}><MessageSquareText/>Préparer le lien</button>
  <p className="hint">{'Le lien vaut trente jours. '+(p.email?'Une copie complète part à '+p.email+' après son accord.':'Sans adresse e-mail, ton client enregistre sa copie sur la page.')}</p><Notice message={info}/></Sheet>
}
