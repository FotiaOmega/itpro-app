'use client';
import {useCallback,useEffect,useMemo,useState,type FormEvent} from 'react';
import {CalendarClock,Eye,ExternalLink,Globe,Images,LayoutTemplate,Link2,ListChecks,MapPinned,MessageSquareQuote,Palette,PartyPopper,Plane,Tag,Type} from 'lucide-react';
import {Compose} from './Compose';
import type {Company} from './company';
import {centsText} from './forms';
import {emptyBook} from './invoicing';

import {motives,type Row} from './kinds';
import {pretty,shift,shortDate,today,parseMoney,type Visit} from './model';
import {Suggest} from './OutsideView';
import {photoPath} from './photos';
import {loadImage,toHide} from './spotting';
import {RecordLine} from './Records';
import {SitePage,type Live} from './SitePage';
import {awayOn,backOn,dayNames,faceOf,lookIds,lookOf,looks,markOf,missing,priced,reserved,shown,sitePath,slugFrom,type Face,type Look,type Missing,type Part,type Published,type Site} from './site';
import {tintClass} from './tints';
import {Empty,Long,Notice,Sheet,useLock,useRole,useService,useWork,type Message} from './ui';

// Le site internet, du côté de l'artisan : le préparer, le regarder, puis le publier. Rien n'est en ligne avant « Publier ».
export type SitePart='text'|'shows'|'hours'|'zone'|'rates'|'gallery'|'referral';
// Le jour où un avis a paru.
const dayOf=(at:string)=>at?today(new Date(at)):'';
const origin=()=>typeof location==='undefined'?'':location.origin;
export const addressOf=(path:string,slug:string)=>origin()+path+slug;
// Ce qui est en ligne n'est pas dans les fiches : la page le demande quand elle s'ouvre, et quand une fenêtre dit « siteMoved() ».
export const siteMoved=()=>window.dispatchEvent(new Event('site'));
export function usePublished(known:Published|null=null){
 const {act}=useWork(),[at,set]=useState(known),[problem,tell]=useState(''),[working,wait]=useState(false);
 const ask=useCallback(async(body:object)=>{const {data,problem}=await act<Published>('/api/site',body,'slug');if(data)set(data);tell(problem);return problem},[act]);
 useEffect(()=>{if(known)return;const timer=window.setTimeout(()=>void ask({action:'see'}));return ()=>window.clearTimeout(timer)},[ask,known]);
 useEffect(()=>{const again=()=>void ask({action:'see'});window.addEventListener('site',again);return ()=>window.removeEventListener('site',again)},[ask]);
 return {at,problem,working,async publish(site:boolean,card:boolean){wait(true);const problem=await ask({action:'publish',site,card});wait(false);return problem}};
}
// La page telle qu'elle serait publiée maintenant.
export function useFace():Face{
 const {company,book=emptyBook(),logos={},day}=useWork(),{issuer}=book,logo=logos[company.logo]??'';
 return useMemo(()=>faceOf({company,issuer,logo,day}),[company,issuer,logo,day]);
}
// Vrai quand la page en ligne n'est plus celle du profil.
export function useChanged(face:Face,mark:string|undefined){
 const [mine,set]=useState('');
 useEffect(()=>{let here=true;void markOf(face).then(m=>{if(here)set(m)});return ()=>{here=false}},[face]);
 return !!mark&&!!mine&&mark!==mine;
}
export function useNeeds(){const {company,book=emptyBook()}=useWork();return missing(company,book.issuer)}
export function NeedLine({need:n}:{need:Missing}){
 const {show,go}=useWork();
 const open=()=>n.id==='slug'||n.id==='about'?show({type:'sitepart',part:'text'}):n.id==='legal'||n.id==='mediator'?show({type:'issuer'}):n.id==='rates'?show({type:'sitepart',part:'rates'}):n.id==='services'?go('rates'):show({type:'company'});
 return <div className={n.must?'warning':'info'}><p>{n.text}</p><button type="button" className="link" data-help="site.need" onClick={open}>{n.id==='services'?'Ouvrir mon catalogue':'Compléter'}</button></div>
}

export function SitePanel({known=null}:{known?:Published|null}){
 const {company,rows,show,photos}=useWork(),{may}=useRole(),lock=useLock('site'),{at,problem,publish,working}=usePublished(known),face=useFace(),changed=useChanged(face,at?.mark),needs=useNeeds(),[info,tell]=useState<Message|null>(null),[sure,doubt]=useState(false);
 const {site,referral}=company,must=needs.filter(n=>n.must),advice=needs.filter(n=>!n.must),online=!!at?.site,reviews=rows.more.review,url=at?.domain?'https://'+at.domain:addressOf(sitePath,at?.slug||site.slug),mine=may('profile'),named=useService('domaine');
 async function put(on:boolean){const failed=await publish(on,!!at?.card);doubt(false);tell(failed?{text:failed,error:true}:{text:on?'C’est en ligne. Ouvre ton site pour vérifier.':'Ton site n’est plus en ligne.'})}
 return <div className="board"><section className="card pad"><div className="section-title"><h2>Mon site</h2>{at&&<span className={'badge '+(online?changed?'actif':'fini':'annule')}>{online?changed?'À mettre à jour':'En ligne':'Pas en ligne'}</span>}</div>
   {at===null?<p className="hint" role="status">{problem||'Lecture…'}</p>:online?<p>{'Publié le '+pretty(today(new Date(at.published)))+(changed?'. Ton profil a changé depuis\u00a0: publie pour le montrer.':'.')}</p>:<p>Une page avec tes prestations, tes horaires et tes avis. Les demandes arrivent sur ton accueil. Rien n’est en ligne tant que tu ne publies pas.</p>}
   {online&&<a className="link" data-help="site.open" href={url} target="_blank" rel="noopener"><ExternalLink size={16}/>{url.replace(/^https?:\/\//,'')}</a>}
   {lock&&<><p className="info">{lock}</p><button className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button></>}
   {must.map(n=><NeedLine key={n.id} need={n}/>)}<Notice message={info}/>
   <div className="stack"><button className="btn outline" data-help="site.preview" onClick={()=>show({type:'sitepreview'})}><Eye/>Voir l’aperçu</button>
    {mine&&!lock&&at&&(!online||changed)&&<button className="btn primary" data-help="site.publish" disabled={working||must.length>0} onClick={()=>void put(true)}><Globe/>{online?'Publier les changements':'Publier mon site'}</button>}
    {mine&&online&&(sure?<div className="unsaved" role="alert" data-help="site.close"><strong>Fermer ton site&nbsp;?</strong><p>Ton adresse affichera «&nbsp;Cette page n’est pas en ligne&nbsp;». Tu pourras la rouvrir.{at?.domain&&' Ton nom de domaine n’y mènera plus\u00a0: tu le relieras en un appui.'}</p><div className="tools split"><button className="btn outline" onClick={()=>doubt(false)}>Garder</button><button className="btn delete" disabled={working} onClick={()=>void put(false)}>Fermer</button></div></div>
     :<button className="link minor" data-help="site.close" onClick={()=>doubt(true)}>Fermer mon site</button>)}</div>
   {advice.length>0&&<details className="restore-list" data-help="site.advice"><summary>Pour un site complet ({advice.length})</summary>{advice.map(n=><NeedLine key={n.id} need={n}/>)}</details>}
  </section>
  <section className="card pad"><div className="section-title"><h2>Ce qu’il montre</h2></div>
   {mine?<div className="actionrows"><button data-help="site.text" onClick={()=>show({type:'sitepart',part:'text'})}><span className="tile"><Type/></span>Adresse et présentation</button>
    <button data-help="site.shows" onClick={()=>show({type:'sitepart',part:'shows'})}><span className="tile"><LayoutTemplate/></span>Modèle et contenu</button>
    <button data-help="site.hours" onClick={()=>show({type:'sitepart',part:'hours'})}><span className="tile"><CalendarClock/></span>Horaires et réservation</button>
    <button data-help="site.zone" onClick={()=>show({type:'sitepart',part:'zone'})}><span className="tile"><MapPinned/></span>Communes</button>
    <button data-help="site.rates" onClick={()=>show({type:'sitepart',part:'rates'})}><span className="tile"><Tag/></span>Tarifs</button>
    {photos&&<button data-help="site.gallery" onClick={()=>show({type:'sitepart',part:'gallery'})}><span className="tile"><Images/></span>Photos avant et après</button>}
    {named&&online&&<button data-help="domain.open" onClick={()=>show({type:'domain'})}><span className="tile"><Link2/></span>{at?.domain?'Mon nom de domaine\u00a0: '+at.domain:'Utiliser mon nom de domaine'}</button>}
    <button data-help="look.open" onClick={()=>show({type:'look'})}><span className={'tile '+tintClass(company.tint)}><Palette/></span>Ma couleur</button></div>:<p className="hint">Un administrateur choisit ce que montre le site.</p>}
   <AwayRow/>
  </section>
  <section className="card pad"><div className="section-title"><h2>Avis <span className="count">{reviews.filter(r=>!r.motive).length}</span></h2>{!lock&&<button className="btn primary compact" data-help="review.ask" onClick={()=>show({type:'askreview',id:''})}><MessageSquareQuote/>Demander un avis</button>}</div>
   <Long items={[...reviews].sort((a,b)=>b.at.localeCompare(a.at))}>{r=><RecordLine key={r.id} row={r}/>}</Long>
   {!reviews.length&&<Empty title="Aucun avis" icon={MessageSquareQuote}>Demande le sien à un client dès que son travail est terminé. Il paraît sur ton site, bon ou mauvais.</Empty>}
   {mine&&!lock&&<div className="actionrows"><button data-help="referral.open" onClick={()=>show({type:'sitepart',part:'referral'})}><span className="tile"><PartyPopper/></span>{'Parrainage\u00a0: '+(referral.on?'allumé':'éteint')}</button></div>}
  </section></div>
}
// L'absence, sur le site, la carte et l'espace client.
export function AwayRow(){
 const {company,show,day}=useWork(),{may}=useRole(),{away}=company,on=awayOn(away,day),soon=!!away.from&&away.from>day;
 return may('profile')&&<div className="actionrows"><button data-help="away.open" onClick={()=>show({type:'away'})}><span className="tile"><Plane/></span>{on?'Absent jusqu’au '+shortDate(away.until):soon?'Absent à partir du '+shortDate(away.from):'Je m’absente, ou mon carnet est plein'}</button></div>
}

export function SitePreview(){
 const {rows,day,company,photos,show}=useWork(),face=useFace(),live:Live={day,away:company.away,removed:rows.more.review.filter(r=>r.motive&&!r.restored).length,
  reviews:rows.more.review.filter(r=>!r.motive&&!r.restored&&r.at&&r.date).sort((a,b)=>b.at.localeCompare(a.at)).slice(0,30).map(({id,name,stars,text,date,at,edited,reply})=>({id,name,stars,text,date,published:dayOf(at),edited,reply}))};
 return <Sheet title="Aperçu de ton site" wide back={()=>show(null)}><p className="info">Seul toi vois cet aperçu. Il montre ton profil d’aujourd’hui, avant de publier.</p><div className="site-preview" data-help="site.preview"><SitePage face={face} live={live} photo={photos?id=>photoPath(id):undefined}/></div></Sheet>
}

// Chaque partie du site a sa fenêtre. Enregistrer ne publie pas.
export function SitePartSheet({part}:{part:SitePart}){
 const Form={text:TextForm,shows:ShowsForm,hours:HoursForm,zone:ZoneForm,rates:RatesForm,gallery:GalleryForm,referral:ReferralForm}[part];
 return <Form/>
}
function useSite(){
 const {company,saveCompany,show,busy,go}=useWork(),[problem,tell]=useState('');
 async function keep(change:Partial<Site>,rest:Partial<Company>={}){const failed=await saveCompany({...company,...rest,site:{...company.site,...change}});tell(failed);if(!failed){show(null);go('site')}}
 return {company,site:company.site,busy,problem,tell,keep};
}
const Problem=({text}:{text:string})=>text?<p className="errorblock" role="alert">{text}</p>:null;
const Save=({busy,help}:{busy:boolean;help:string})=><button className="btn primary full" data-help={help} disabled={busy}>Enregistrer</button>;
function TextForm(){
 const {company,site,busy,problem,tell,keep}=useSite(),[slug,write]=useState(site.slug||slugFrom(company.name));
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const form=new FormData(e.currentTarget),clean=slug.trim().replace(/^-+|-+$/g,'');
  if(clean&&(clean.length<3||reserved(clean))){tell(reserved(clean)?'Cette adresse n’est pas disponible. Choisis-en une autre.':'L’adresse fait au moins trois lettres.');return}
  void keep({slug:clean,hook:String(form.get('hook')).trim(),about:String(form.get('about')).trim()});
 }
 return <Sheet title="Adresse et présentation"><form className="form" onSubmit={submit}>
  <label data-help="site.slug">Adresse du site<input value={slug} maxLength={40} required onChange={e=>write(e.target.value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9-]+/g,'-').replace(/--+/g,'-'))} autoCapitalize="none" autoCorrect="off" spellCheck={false}/></label><small className="hint">{addressOf(sitePath,slug||'…').replace(/^https?:\/\//,'')}</small>
  <label data-help="site.hook">Titre (facultatif)<input name="hook" maxLength={90} defaultValue={site.hook} placeholder="Ex. Votre salle de bains, du plan à la dernière vis"/></label><small className="hint">Vide, le titre est ton métier et ta commune. C’est ce que les gens tapent dans un moteur de recherche.</small>
  <label data-help="site.about">Présentation<textarea name="about" rows={7} maxLength={1500} defaultValue={site.about} placeholder="Depuis quand tu travailles, ce que tu fais le mieux, comment se passe un chantier avec toi…"/></label>
  <Problem text={problem}/><Save busy={busy} help="site.save"/></form></Sheet>
}
function ShowsForm(){
 const {company,site,busy,problem,keep}=useSite(),{photos}=useWork(),[look,pick]=useState<Look>(lookOf(company)),[on,mark]=useState<Part[]>(site.shows);
 const parts=(Object.keys(shown) as Part[]).filter(p=>p!=='gallery'||photos);
 return <Sheet title="Modèle et contenu"><form className="form" onSubmit={e=>{e.preventDefault();void keep({look,shows:on})}}>
  <fieldset className="choices-list" data-help="site.look"><legend>Le modèle</legend>{lookIds.map(id=><label key={id} className="check"><input type="radio" name="look" checked={look===id} onChange={()=>pick(id)}/><span><b>{looks[id].name}</b><small>{looks[id].text}</small></span></label>)}</fieldset>
  <fieldset className="choices-list" data-help="site.parts"><legend>Ce que montre le site</legend>{parts.map(id=><label key={id} className="check"><input type="checkbox" checked={on.includes(id)} onChange={e=>mark(e.target.checked?[...on,id]:on.filter(p=>p!==id))}/>{shown[id]}</label>)}</fieldset>
  {priced(company.trade)&&!on.includes('prices')&&<p className="warning">Si tu dépannes ou répares chez des particuliers, tes principaux prix doivent être sur ton site.</p>}
  <Problem text={problem}/><Save busy={busy} help="site.save"/></form></Sheet>
}
const spanOf=(list:{from:string;to:string}[])=>[list[0]?.from??'',list[0]?.to??'',list[1]?.from??'',list[1]?.to??''];
function HoursForm(){
 const {site,busy,problem,tell,keep}=useSite(),[week,write]=useState(site.week.map(spanOf)),[rule,set]=useState({minutes:String(site.booking.minutes),notice:String(site.booking.notice),days:String(site.booking.days)}),[booking,open]=useState(site.shows.includes('booking'));
 const edit=(day:number,i:number,value:string)=>write(week.map((list,d)=>d===day?list.map((v,n)=>n===i?value:v):list)),same=()=>write(week.map((list,d)=>d<5?week[0]:list));
 function submit(e:FormEvent){
  e.preventDefault();
  const next=week.map(([a,b,c,d])=>[[a,b],[c,d]].filter(([from,to])=>from||to).map(([from,to])=>({from,to})));
  const wrong=next.findIndex(list=>list.some(s=>!s.from||!s.to||s.from>=s.to)||list.length===2&&list[0].to>list[1].from);
  if(wrong>=0){tell('Vérifie les heures du '+dayNames[wrong]+'\u00a0: la fin suit le début.');return}
  void keep({week:next,booking:{minutes:Number(rule.minutes),notice:Number(rule.notice),days:Number(rule.days)},shows:booking?[...new Set([...site.shows,'booking' as const])]:site.shows.filter(p=>p!=='booking')});
 }
 return <Sheet title="Horaires et réservation"><form className="form" onSubmit={submit}><p className="hint">Laisse un jour vide quand tu es fermé. Les jours fériés se ferment tout seuls.</p>
  <div className="week-form" data-help="site.week">{week.map((list,d)=><fieldset key={dayNames[d]}><legend>{dayNames[d]}</legend>{list.map((value,i)=><input key={i} type="time" step={900} value={value} aria-label={dayNames[d]+', '+['ouverture','fermeture','réouverture','fermeture du soir'][i]} onChange={e=>edit(d,i,e.target.value)}/>)}</fieldset>)}</div>
  <button type="button" className="link" data-help="site.sameweek" onClick={same}>Copier le lundi sur la semaine</button>
  <label className="check" data-help="site.booking"><input type="checkbox" checked={booking} onChange={e=>open(e.target.checked)}/>Laisser les clients choisir un créneau sur le site</label>
  {booking&&<><p className="hint">Ils ne voient que les heures libres de ton planning. Le créneau choisi est retenu, et tu le confirmes.</p><div className="pair">
   <label data-help="site.minutes">Durée d’un créneau<select value={rule.minutes} onChange={e=>set({...rule,minutes:e.target.value})}>{[15,30,45,60,90,120,180,240].map(n=><option key={n} value={n}>{n<60?n+' minutes':n%60?Math.floor(n/60)+' h '+n%60:n/60+' h'}</option>)}</select></label>
   <label data-help="site.notice">Au plus tôt<select value={rule.notice} onChange={e=>set({...rule,notice:e.target.value})}>{[[2,'Dans 2 heures'],[12,'Dans 12 heures'],[24,'Le lendemain'],[48,'Dans 2 jours'],[72,'Dans 3 jours'],[168,'Dans une semaine']].map(([n,t])=><option key={n} value={n}>{t}</option>)}</select></label></div>
   <label data-help="site.days">Jusqu’à<select value={rule.days} onChange={e=>set({...rule,days:e.target.value})}>{[[7,'Une semaine'],[14,'Deux semaines'],[30,'Un mois'],[60,'Deux mois']].map(([n,t])=><option key={n} value={n}>{t}</option>)}</select></label></>}
  <Problem text={problem}/><Save busy={busy} help="site.save"/></form></Sheet>
}
function ZoneForm(){
 const {site,busy,problem,keep}=useSite(),[text,write]=useState(site.zone.join('\n'));
 return <Sheet title="Communes"><form className="form" onSubmit={e=>{e.preventDefault();void keep({zone:[...new Set(text.split(/[\n,;]+/).map(c=>c.trim().slice(0,60)).filter(Boolean))].slice(0,40)})}}>
  <label data-help="site.cities">Les communes où tu te déplaces, une par ligne<textarea rows={8} value={text} onChange={e=>write(e.target.value)} placeholder={'Colmar\nWintzenheim\nTurckheim'}/></label><small className="hint">Quarante au plus. Écris celles où tu veux vraiment aller&nbsp;: les moteurs de recherche les lisent aussi.</small>
  <Problem text={problem}/><Save busy={busy} help="site.save"/></form></Sheet>
}
function RatesForm(){
 const {company,site,busy,problem,tell,keep}=useSite(),{rates}=site,[quote,pick]=useState(rates.quote);
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const form=new FormData(e.currentTarget),value=(name:string)=>String(form.get(name)??'').trim(),hour=value('hour')?parseMoney(value('hour')):null,price=quote==='paid'&&value('price')?parseMoney(value('price')):0;
  if(Number.isNaN(hour)||Number.isNaN(price)){tell('Vérifie les montants, par exemple 55 ou 55,50.');return}
  void keep({rates:{hour,trip:value('trip'),quote,price,more:value('more')},shows:[...new Set([...site.shows,'prices' as const])]});
 }
 return <Sheet title="Tarifs"><form className="form" onSubmit={submit}>{priced(company.trade)&&<p className="info">Pour du dépannage, de la réparation ou de l’entretien chez des particuliers, la loi demande d’afficher ces prix sur ton site, toutes taxes comprises.</p>}
  <label data-help="tariff.hour">Une heure de main-d’œuvre, TTC (€)<input name="hour" inputMode="decimal" maxLength={12} defaultValue={rates.hour===null?'':centsText(rates.hour)}/></label>
  <label data-help="tariff.trip">Déplacement<input name="trip" maxLength={160} defaultValue={rates.trip} placeholder={'Ex. 35\u00a0€ TTC à moins de 20\u00a0km'}/></label>
  <label data-help="tariff.quote">Ton devis<select value={quote} onChange={e=>pick(e.target.value as typeof quote)}><option value="">À préciser</option><option value="free">Il est gratuit</option><option value="paid">Il est payant</option></select></label>
  {quote==='paid'&&<label data-help="tariff.price">Prix du devis, TTC (€)<input name="price" inputMode="decimal" required maxLength={12} defaultValue={rates.price?centsText(rates.price):''}/></label>}
  <label data-help="tariff.more">Autres conditions<textarea name="more" rows={3} maxLength={300} defaultValue={rates.more} placeholder={'Ex. Majoration de 50\u00a0% le dimanche. Toute demi-heure commencée est due.'}/></label>
  <p className="hint">Les prix de tes prestations viennent de ton catalogue.</p><Problem text={problem}/><Save busy={busy} help="site.save"/></form></Sheet>
}
function GalleryForm(){
 const {site,busy,problem,keep}=useSite(),{photos,rows}=useWork(),[list,set]=useState(site.gallery),done=new Map(rows.visits.map(v=>[v.id,v])),all=[...photos?.list??[]].filter(p=>p.when==='after').reverse();
 const [risky,warn]=useState<string[]>([]),risk=list.find(g=>risky.includes(g.photo));
 // Une photo publique ne montre ni visage, ni plaque. Repéré sur l'appareil, et seulement dit : l'artisan décide.
 async function check(id:string){const image=await loadImage(photoPath(id)).catch(()=>null);if(image&&(await toHide(image))?.length)warn(old=>[...old,id])}
 function toggle(id:string,visit?:Visit){if(!list.some(g=>g.photo===id))void check(id);set(list.some(g=>g.photo===id)?list.filter(g=>g.photo!==id):list.length<12?[...list,{photo:id,label:visit?.label.slice(0,90)??''}]:list)}
 return <Sheet title="Photos avant et après" wide><p className="hint">Touche les photos à montrer, douze au plus. Prépare-les d’abord avec «&nbsp;Montage avant et après&nbsp;», sur la fiche d’un travail terminé.</p>
  {all.length?<ul className="photo-grid">{all.map(p=><li key={p.id}><button type="button" data-help="gallery.pick" aria-pressed={list.some(g=>g.photo===p.id)} onClick={()=>toggle(p.id,done.get(p.visit))}>{
   // eslint-disable-next-line @next/next/no-img-element -- l'image demande la session
   <img src={photoPath(p.id,true)} alt={done.get(p.visit)?.label??'Photo'}/>}{list.some(g=>g.photo===p.id)&&<span className="photo-mark">Montrée</span>}</button></li>)}</ul>:<Empty title="Aucune photo «&nbsp;après&nbsp;»" icon={Images}>Ajoute des photos sur la fiche d’un travail terminé.</Empty>}
  {list.length>0&&<div className="form">{list.map((g,i)=><label key={g.photo} data-help="gallery.label">{'Légende '+(i+1)}<input value={g.label} maxLength={90} onChange={e=>set(list.map(x=>x.photo===g.photo?{...x,label:e.target.value}:x))}/></label>)}</div>}
  {risk&&<p className="warning" role="status">{'Un visage ou une plaque semble visible sur la photo '+(list.indexOf(risk)+1)+'. Montre plutôt un montage avant et après\u00a0: il les cache.'}</p>}
  <Problem text={problem}/><button className="btn primary full" data-help="site.save" disabled={busy} onClick={()=>void keep({gallery:list})}>Enregistrer</button></Sheet>
}
function ReferralForm(){
 const {company,site,busy,problem,keep}=useSite(),[on,turn]=useState(company.referral.on);
 return <Sheet title="Parrainage"><p>Quand un client te met quatre ou cinq étoiles, il reçoit par e-mail un lien à partager. Une demande envoyée avec ce lien porte son nom sur ton accueil.</p>
  <form className="form" onSubmit={e=>{e.preventDefault();void keep({...site},{referral:{on,gift:String(new FormData(e.currentTarget).get('gift')??'').trim()}})}}>
   <label className="check" data-help="referral.on"><input type="checkbox" checked={on} onChange={e=>turn(e.target.checked)}/>Envoyer ce lien après un bon avis</label>
   <label data-help="referral.gift">Ce que tu offres à celui qui te recommande (facultatif)<input name="gift" maxLength={200} defaultValue={company.referral.gift} placeholder={'Ex. 20\u00a0€ sur votre prochain entretien'}/></label>
   <small className="hint">Ce cadeau récompense la recommandation, jamais l’avis. Personne n’en est prévenu avant d’avoir donné son avis. Le lien ne part qu’une fois, et pas à un client qui ne veut plus de messages.</small>
   <Problem text={problem}/><Save busy={busy} help="site.save"/></form></Sheet>
}

// Une absence, ou un carnet plein : les demandes continuent d'arriver, et chacun sait quand il aura une réponse.
export function AwaySheet(){
 const {company,saveCompany,show,busy,day,rows}=useWork(),lock=useLock('away'),{away,site}=company,[from,start]=useState(away.from||day),[until,end]=useState(away.until),[problem,tell]=useState(''),waiting=rows.more.ask.filter(a=>a.wait&&!a.done).length;
 async function keep(next:Company['away']){const failed=await saveCompany({...company,away:next});tell(failed);if(!failed)show(null)}
 function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(until<from){tell('Le retour vient après le départ.');return}void keep({from,until,text:String(new FormData(e.currentTarget).get('text')).trim()})}
 return <Sheet title="Je m’absente">{lock?<><p className="info">{lock}</p><button className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button></>:<><p>Ton site, ta carte et l’espace de tes clients disent quand tu reviens. Une demande reçue pendant ce temps va sur ta liste d’attente, et la personne reçoit la date de ton retour par e-mail.</p>
  <form className="form" onSubmit={submit}><div className="pair"><label data-help="away.from">Du<input type="date" required value={from} max="2099-12-31" onChange={e=>start(e.target.value)}/></label><label data-help="away.until">Au, dernier jour compris<input type="date" required value={until} min={from} max="2099-12-31" onChange={e=>end(e.target.value)}/></label></div>
   <div className="choices" data-help="away.until">{([['Une semaine',6],['Deux semaines',13],['Un mois',29]] as const).map(([label,n])=><button key={label} type="button" onClick={()=>end(shift(from,n))}>{label}</button>)}</div>
   {until>=from&&until&&<p className="hint">{'Tes visiteurs liront\u00a0: «\u00a0De retour le '+pretty(backOn({from,until,text:''},site.week))+'.\u00a0»'}</p>}
   <label data-help="away.text">Un mot (facultatif)<input name="text" maxLength={300} defaultValue={away.text} placeholder="Ex. Congés d’été. Carnet complet jusqu’en mars."/></label>
   {waiting>0&&<p className="hint">{waiting+(waiting>1?' demandes attendent':' demande attend')+' déjà ton retour.'}</p>}<Problem text={problem}/><button className="btn primary full" data-help="away.save" disabled={busy}>Annoncer mon absence</button></form>
  {away.from&&<button type="button" className="link" data-help="away.stop" disabled={busy} onClick={()=>void keep({from:'',until:'',text:''})}>Je suis de retour, enlever l’annonce</button>}</>}</Sheet>
}

// Inviter un client à donner son avis, une fois son travail terminé.
export function AskReviewSheet({id,ready=''}:{id:string;ready?:string}){
 const {rows,getPerson,company,act,show,day}=useWork(),[made,set]=useState(ready),[problem,tell]=useState(''),[working,wait]=useState(false),v=rows.visits.find(x=>x.id===id),given=new Set(rows.more.review.map(r=>r.visitId));
 const recent=[...rows.visits].filter(x=>x.state==='fini'&&!given.has(x.id)&&x.date>=shift(day,-180)&&getPerson(x.clientId)).sort((a,b)=>b.date.localeCompare(a.date));
 async function make(){wait(true);const {data,problem}=await act<{token:string}>('/api/portal',{action:'review',visit:id},'token');wait(false);if(data)set(data.token);tell(problem)}
 if(!v)return <Sheet title="Demander un avis"><p>Choisis le travail terminé.</p><Long items={recent}>{x=><button key={x.id} className="clientline" data-help="review.job" onClick={()=>show({type:'askreview',id:x.id})}><span className="tile"><ListChecks/></span><span className="grow"><b>{getPerson(x.clientId)!.name}</b><small>{x.label+' · '+shortDate(x.date)}</small></span></button>}</Long>
  {!recent.length&&<Empty title="Aucun travail terminé" icon={ListChecks}>Un avis se demande après un travail terminé, dans les six mois.</Empty>}</Sheet>;
 const p=getPerson(v.clientId);
 if(made&&p)return <Sheet title="Le lien est prêt"><Compose direct person={p} subject={'Votre avis sur '+company.name} body={reviewText(company,v,origin()+'/avis#'+made)} other={(l,t)=>l.reviewLetter(t,company,v,origin()+'/avis#'+made)} note={'Avis demandé pour «\u00a0'+v.label+'\u00a0»'}/></Sheet>;
 return <Sheet title="Demander un avis"><h2>{p?.name??'Client'}</h2><p>{v.label+', le '+pretty(v.date)+'.'}</p><p className="info">Son avis paraîtra tel quel sur ton site, bon ou mauvais, avec la date du travail. Tu pourras y répondre. Ne propose rien en échange&nbsp;: la loi l’interdit sans le dire à côté de l’avis.</p>
  <Problem text={problem}/><button className="btn primary full" data-help="review.make" disabled={working} onClick={()=>void make()}><MessageSquareQuote/>Préparer le lien</button></Sheet>
}
// Sur la fiche d'un avis : les mots du client, puis la réponse ou le retrait. L'artisan ne change ni la note, ni le texte.
export function ReviewSection({row:r}:{row:Row<'review'>}){
 const {save,act,reload,msg,busy,rows,show}=useWork(),{can}=useRole(),[reply,write]=useState(r.reply),[asked,open]=useState(false),[motive,pick]=useState<Exclude<keyof typeof motives,''>|''>(''),[problem,tell]=useState(''),[working,wait]=useState(false),job=rows.visits.find(v=>v.id===r.visitId);
 async function submit(e:FormEvent){e.preventDefault();if(await save({...r,reply:reply.trim()}))msg('Ta réponse s’affiche sous l’avis')}
 async function hide(){wait(true);const {data,problem}=await act<{sent:boolean}>('/api/portal',{action:'hide',review:r.id,motive},'sent');wait(false);if(data){msg(data.sent?'Avis retiré, son auteur est prévenu':'Avis retiré. Préviens son auteur : il n’a pas d’adresse e-mail');reload()}else tell(problem)}
 return <>{r.text&&<p className="notes">{r.text}</p>}<p className="hint">{'Travail du '+pretty(r.date)+(r.at?'. Publié le '+pretty(dayOf(r.at)):'')+(r.edited?', modifié le '+pretty(r.edited):'')+'.'}</p>
  {job&&<button className="link" data-help="job.line" onClick={()=>show({type:'detail',id:job.id})}>{job.label}</button>}
  {r.restored?<p className="info">Cet avis vient d’une sauvegarde. Rien ne prouve plus qui l’a écrit : il ne s’affiche pas sur ton site.</p>:r.motive?<p className="warning">{'Retiré le '+pretty(r.removed)+' : '+motives[r.motive].toLowerCase()+'.'}</p>:can('review')&&<>
   <form className="form" onSubmit={submit}><label data-help="review.reply">Ta réponse, visible sur ton site<textarea rows={3} maxLength={800} value={reply} onChange={e=>write(e.target.value)}/></label><Suggest task="avis" facts={()=>'Note\u00a0: '+r.stars+' sur 5. '+(r.text||'Sans commentaire.')} use={write}/><button className="btn primary full" data-help="review.send" disabled={busy||reply.trim()===r.reply}>Enregistrer ma réponse</button></form>
   {asked?<div className="unsaved" data-help="review.hide"><label>Pourquoi le retirer<select value={motive} onChange={e=>pick(e.target.value as typeof motive)}><option value="">Choisis un motif</option>{Object.entries(motives).filter(([id])=>id).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label><p>Une mauvaise note n’est pas un motif. Son auteur reçoit celui que tu choisis, et ton site dit combien d’avis ont été retirés.</p>
     <div className="tools split"><button type="button" className="btn outline" onClick={()=>open(false)}>Garder</button><button type="button" className="btn delete" disabled={!motive||working} onClick={()=>void hide()}>Retirer</button></div></div>:<button type="button" className="link minor" data-help="review.hide" onClick={()=>open(true)}>Retirer cet avis</button>}</>}
  {problem&&<p className="errorblock" role="alert">{problem}</p>}</>
}
const reviewText=(company:Company,v:Visit,link:string)=>'Bonjour,\n\nMerci de votre confiance pour «\u00a0'+v.label+'\u00a0». Votre avis aide les prochains clients à choisir, et m’aide à progresser. Il se donne en une minute ici\u00a0:\n'+link+'\n\nBonne journée,\n'+[...new Set([company.contact,company.name])].join(' · ');
