'use client';
import {useState,type FormEvent} from 'react';
import {Check,MessageSquareText} from 'lucide-react';
import {AddonSheet} from './AddonView';
import {ClientField,useClient} from './ClientField';
import {EstateField} from './EstateField';
import {centsText} from './forms';
import {emptyBook} from './invoicing';
import {rateText,rates} from './lines';
import {euros,parseMoney,readable,type Visit} from './model';
import {retold} from './retell';
import {callOut,inAlsace,nextStart} from './rush';
import {rushPrices,surchargeAmount,surchargeAt,type Rush} from './surcharge';
import {Notice,Sheet,useJob,useLock,useRole,useWork,type Message} from './ui';
import {useReader} from './useMessage';

// Un dépannage urgent, écrit pendant que le client attend au téléphone : son nom, la panne, le prix. La majoration du moment se calcule toute seule.
export function RushForm({client:first='',about='',ready=''}:{client?:string;about?:string;ready?:string}){
 const {company,day,book=emptyBook(),save,act,show,busy,online,cashier}=useWork(),{may}=useRole(),lock=useLock('rush'),paid=useLock('online'),job=useJob(),reads=useReader(),taxed=book.issuer?.tax==='tva',alsace=inAlsace(company);
 const [chosen,choose]=useState(first),client=useClient(chosen,choose),[label,name]=useState(about),[price,setPrice]=useState(''),[trip,setTrip]=useState(centsText(company.travel)),[minutes,last]=useState(60),[at,when]=useState(()=>nextStart()),[spot,where]=useState<{estate?:string;site:string}>({site:''}),[rate,tax]=useState(taxed?2000:0),[adds,add]=useState(true),[card,ask]=useState(false);
 const [placed,put]=useState<Visit|null>(null),[made,keep]=useState(ready?{id:ready,token:''}:null),[info,tell]=useState<Message|null>(null),[working,wait]=useState(false);
 if(lock)return <Sheet title="Dépannage urgent"><p className="info">{lock}</p><button className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button></Sheet>;
 if(made)return <AddonSheet id={made.id} ready={made.token}/>;
 const work=parseMoney(price),travel=trip.trim()?parseMoney(trip):0,known=work>0&&travel>=0,now=surchargeAt(company.rush,at,alsace),surcharge=adds?now:null,more=known&&surcharge?surchargeAmount(surcharge,work,travel):0,priced=company.services.filter(s=>s.place==='onsite'&&s.price);
 function take(id:string){const s=priced.find(x=>x.id===id);if(!s)return;setPrice(centsText(s.price!));last(s.minutes);if(!label.trim())name(s.label)}
 async function submit(e:FormEvent){
  e.preventDefault();tell(null);
  if(!known){tell({text:'Écris le prix du travail, et un déplacement à 0 si tu ne le factures pas.',error:true});return}
  wait(true);
  const {visit,quote}=callOut(company,book.issuer,{clientId:chosen,label:label.trim(),price:work,trip:travel,minutes,date:at.date,time:at.time,address:spot.site.trim(),estate:spot.estate,rate,surcharge,day,hold:card&&!!cashier?.hold&&!paid});
  // Le travail d'abord : son devis s'y attache. Un second essai reprend le même travail.
  const held=placed??await client.store(visit) as Visit|null;
  if(!held){wait(false);return}
  put(held);
  const lang=reads(client.who.lang),row={...quote,clientId:held.clientId,job:held.id,shared:day},kept=await save(lang?await retold(row,lang):row);
  if(!kept){wait(false);tell({text:'Le travail est au planning, mais son prix n’est pas enregistré. Réessaie.',error:true});return}
  const {data,problem}=await act<{token:string}>('/api/addon',{action:'make',quote:quote.id},'token');
  wait(false);keep({id:quote.id,token:data?.token??''});if(problem)tell({text:problem,error:true});
 }
 return <Sheet title="Dépannage urgent" wide><form className="form" onSubmit={submit}>
  <ClientField client={client} locked={!!placed}/>
  <label data-help="rush.label">Que se passe-t-il&nbsp;?<input required maxLength={120} enterKeyHint="next" value={label} placeholder="Ex. Fuite sous l’évier" onChange={e=>name(e.target.value)}/></label>
  <div className="pair dates"><label data-help="rush.when">Tu y seras le<input type="date" lang="fr" required min={day} value={at.date} onChange={e=>when({...at,date:e.target.value})}/></label>
  <label data-help="rush.when">Vers<input type="time" required value={at.time} onChange={e=>when({...at,time:e.target.value})}/></label></div>
  {priced.length>0&&<label data-help="rush.pick">Reprendre un prix du catalogue<select value="" onChange={e=>take(e.target.value)}><option value="">Choisir</option>{priced.map(s=><option key={s.id} value={s.id}>{s.label+' · '+euros(s.price!)+' · '+readable(s.minutes)}</option>)}</select></label>}
  <div className="pair"><label data-help="rush.price">Prix du travail{taxed?' TTC':''} (€)<input inputMode="decimal" required maxLength={9} enterKeyHint="next" value={price} onChange={e=>setPrice(e.target.value)}/></label>
  <label data-help="rush.trip">Déplacement (€)<input inputMode="decimal" maxLength={9} value={trip} onChange={e=>setTrip(e.target.value)}/></label></div>
  {taxed&&<label data-help="rush.rate">TVA<select value={rate} onChange={e=>tax(Number(e.target.value))}>{[2000,1000,...rates.filter(r=>r&&r!==2000&&r!==1000)].map(r=><option key={r} value={r}>{rateText(r)+(r===1000?', logement de plus de deux ans':'')}</option>)}</select></label>}
  {now?<label className="check" data-help="rush.add"><input type="checkbox" checked={adds} onChange={e=>add(e.target.checked)}/>{'Majoration '+now.reason+'\u00a0: +\u00a0'+now.percent+'\u00a0%'+(known?', soit '+euros(surchargeAmount(now,work,travel)):'')}</label>
   :rushPrices(company.rush).length>0?<p className="hint" data-help="rush.add">Aucune majoration à cette heure-là.</p>:may('profile')&&<p className="hint">{'Le soir, le week-end ou un jour férié coûte plus cher\u00a0? '}<button type="button" className="link" data-help="surcharge.open" onClick={()=>show({type:'surcharge'})}>Écrire tes majorations</button></p>}
  <EstateField client={chosen} estate={spot.estate} site={spot.site} set={where} help="rush.place"/>
  {cashier?.hold&&!paid&&<label className="check" data-help="rush.card"><input type="checkbox" checked={card} onChange={e=>ask(e.target.checked)}/>Bloquer la somme sur sa carte avant de partir</label>}
  <p className="rush-total" role="status" data-help="rush.total"><span>Ton client paiera</span><b>{known?euros(work+travel+more):'…'}</b></p>
  <p className="hint">{online?'Ton client accepte le prix avant ton départ. '+job.the[0].toUpperCase()+job.the.slice(1)+' entre au planning tout de suite.':'Il faut du réseau pour préparer le lien.'}</p>
  <Notice message={info}/><button className="btn primary full" data-help="rush.save" disabled={working||busy||!online}><MessageSquareText/>Enregistrer et préparer le SMS</button></form></Sheet>
}
// Les majorations de l'entreprise. Vides au départ : aucun taux n'est proposé.
export function SurchargeForm(){
 const {company,saveCompany,show,busy}=useWork(),[r,set]=useState<Rush>(company.rush),[error,warn]=useState(''),change=(next:Partial<Rush>)=>{set({...r,...next});warn('')};
 async function submit(e:FormEvent){
  e.preventDefault();
  if(r.night&&(!r.from||!r.to||r.from===r.to)){warn('Écris de quelle heure à quelle heure compte la majoration du soir.');return}
  const problem=await saveCompany({...company,rush:r},'Majorations enregistrées');warn(problem);if(!problem)show(null);
 }
 const rate=(help:string,text:string,key:'night'|'saturday'|'sunday')=><label data-help={help}>{text}<input type="number" inputMode="numeric" min={0} max={300} step={1} placeholder="0" value={r[key]||''} onChange={e=>change({[key]:Math.max(0,Math.trunc(Number(e.target.value)))})}/></label>;
 return <Sheet title="Majorations d’urgence"><form className="form" onSubmit={submit}>
  <p>Elles s’ajoutent toutes seules au prix d’un dépannage urgent. Laisse vide ce que tu ne factures pas.</p>
  {rate('surcharge.night','Soir et nuit (%)','night')}
  <div className="pair"><label data-help="surcharge.hours">De<input type="time" value={r.from} required={r.night>0} onChange={e=>change({from:e.target.value})}/></label><label data-help="surcharge.hours">À<input type="time" value={r.to} required={r.night>0} onChange={e=>change({to:e.target.value})}/></label></div>
  {rate('surcharge.saturday','Samedi (%)','saturday')}{rate('surcharge.sunday','Dimanche et jours fériés (%)','sunday')}
  <label className="check" data-help="surcharge.travel"><input type="checkbox" checked={r.travel} onChange={e=>change({travel:e.target.checked})}/>Majorer aussi le déplacement</label>
  <p className="hint">{'La plus forte compte, jamais deux à la fois.'+(inAlsace(company)?' Le Vendredi saint et le 26\u00a0décembre sont fériés chez toi.':'')+' Ton client les lit avant d’accepter, et ton site les affiche avec tes prix.'}</p>
  {error&&<p className="errorblock" role="alert">{error}</p>}<button className="btn primary full" data-help="rate.save" disabled={busy}><Check/>Enregistrer</button></form></Sheet>
}
