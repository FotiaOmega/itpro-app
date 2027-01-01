'use client';
import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {LifeBuoy,CalendarPlus,Check,ChevronRight,DoorOpen,Eye,FileText,HardHat,KeyRound,MailQuestion,MessageSquareText,Palette,PenLine,Send,TriangleAlert,Undo2,Inbox,Handshake,Phone,CalendarCheck,FileUp,FolderOpen,Siren} from 'lucide-react';
import {ClientSpace} from './ClientSpace';
import {french} from './clientWords';
import {visitFor} from './company';
import {Compose} from './Compose';
import {abouts,newRow,parts,vias,type Row} from './kinds';
import {pretty,shortDate,type Person,type Quote,type Visit} from './model';
import {filePath} from './papers';
import {photoPath,photosFor} from './photos';
import {doorMessage,guestView,linkDays,linkOf,openAsks,spelled,spokenHours,thread} from './portal';
import {useShown} from './PhotosView';
import {shrinkPhoto} from './shrink';
import {useNewQuote,useRush} from './QuotesView';
import {ClientLine,filterPeople} from './screens';
import {hourText} from './dates';
import {tintClass,tintIds,tints,type Tint} from './tints';
import {emptyBook} from './invoicing';
import {Empty,Long,Notice,SearchBox,Sheet,useLock,useModules,useRole,useWork,type Message} from './ui';

// L'espace client, du côté de l'artisan : ce que ses clients lui écrivent, à qui il a ouvert un accès, et ses couleurs.
type Ask=Row<'ask'>;
type Door={client:string;links:number;until:number;seen:number};
const dayOf=(at:number)=>new Date(at).toISOString().slice(0,10);
// Les accès ne sont pas dans les fiches : la page les demande quand elle s'ouvre.
function useDoors(known:Door[]|null=null){
 const {act}=useWork(),[doors,set]=useState(known),[problem,tell]=useState('');
 const ask=useCallback(async(body:object)=>{const {data,problem}=await act<{doors:Door[]}>('/api/portal',body,'doors');if(data)set(data.doors);tell(problem);return problem},[act]);
 useEffect(()=>{const timer=window.setTimeout(()=>void ask({action:'see'}));return ()=>window.clearTimeout(timer)},[ask]);
 return {doors,problem,ask};
}
const askIcon={message:MessageSquareText,rdv:CalendarPlus,retractation:TriangleAlert,accord:PenLine,refus:FileText,besoin:Inbox,document:FileUp};
const said={message:'a écrit',rdv:'demande un rendez-vous',retractation:'renonce à un contrat',accord:'a signé son devis',refus:'a refusé un devis',besoin:'a besoin de toi',document:'a déposé un document'};
// Ce qui presse se lit avant le texte : une urgence, ou un créneau à confirmer.
const pressing=(a:Ask)=>[a.urgent&&'Urgent',a.hour&&'Créneau du '+shortDate(a.wish)+' à '+hourText(a.hour)].filter(Boolean);
export function AskLine({ask:a,help='portal.ask'}:{ask:Ask;help?:string}){
 const {getPerson,show}=useWork(),Icon=askIcon[a.about];
 return <button className="clientline" data-help={help} onClick={()=>show({type:'thread',id:a.clientId})}><span className={'tile'+(a.about==='retractation'||a.urgent?' warm':'')}><Icon/></span>
  <span className="grow"><b>{(getPerson(a.clientId)?.name??'Un client')+' '+said[a.about]}</b><small>{[...pressing(a),shortDate(a.date),a.text].filter(Boolean).join(' · ')}</small></span><ChevronRight size={17}/></button>
}
export function Portal({known=null}:{known?:Door[]|null}){
 const {rows,show,getPerson,company}=useWork(),{may}=useRole(),{doors,problem}=useDoors(known),open=openAsks(rows),waiting=new Set(open.map(a=>a.clientId));
 // Une ligne par client déjà en conversation, le dernier mot d'abord.
 const past=[...new Map([...rows.more.ask].reverse().map(a=>[a.clientId,a])).values()].filter(a=>!waiting.has(a.clientId)).sort((a,b)=>b.at.localeCompare(a.at));
 return <div className="board"><section className="card pad"><div className="section-title"><h2>À lire <span className="count">{open.length}</span></h2></div>
   {open.map(a=><AskLine key={a.id} ask={a}/>)}
   {!open.length&&<Empty title="Rien en attente" icon={MailQuestion}>Quand un client signe, écrit ou demande un rendez-vous, sa demande s’affiche ici et sur ton accueil.</Empty>}
   {past.length>0&&<details className="restore-list" data-help="portal.past"><summary>Conversations ({past.length})</summary><Long items={past}>{a=><button key={a.id} className="clientline" data-help="thread.open" onClick={()=>show({type:'thread',id:a.clientId})}><span className="tile"><MessageSquareText/></span><span className="grow"><b>{getPerson(a.clientId)?.name??'Client'}</b><small>{shortDate(a.date)+' · '+(a.text||abouts[a.about])}</small></span><ChevronRight size={17}/></button>}</Long></details>}
  </section>
  <section className="card pad"><div className="section-title"><h2>Qui a un accès</h2><button className="btn primary compact" data-help="door.pick" onClick={()=>show({type:'door',id:''})}><DoorOpen/>Ouvrir un accès</button></div>
   {doors===null?<p className="hint" role="status">{problem||'Lecture des accès…'}</p>:<Long items={doors}>{d=><button key={d.client} className="clientline" data-help="door.line" onClick={()=>show({type:'door',id:d.client})}><span className="tile"><KeyRound/></span><span className="grow"><b>{getPerson(d.client)?.name??'Client'}</b><small>{d.seen?'Venu le '+pretty(dayOf(d.seen)):'Pas encore venu'}</small></span><ChevronRight size={17}/></button>}</Long>}
   {doors?.length===0&&<Empty title="Aucun accès ouvert" icon={KeyRound}>Ouvre un accès depuis un devis, avec «&nbsp;Faire signer à distance&nbsp;», ou depuis la fiche d’un client.</Empty>}
   {may('profile')&&<div className="actionrows"><button data-help="look.open" onClick={()=>show({type:'look'})}><span className={'tile '+tintClass(company.tint)}><Palette/></span>Ma couleur</button></div>}
  </section></div>
}
// Le lien ne se montre qu'une fois : la base n'en garde que l'empreinte.
type Made={token:string;code?:string};
export function DoorSheet({id,quote,known=null,ready=null}:{id:string;quote?:string;known?:Door[]|null;ready?:Made|null}){
 const {getPerson,rows,company,show,save,act,day,busy}=useWork(),lock=useLock('portal'),{doors,ask}=useDoors(known),p=getPerson(id),q=rows.quotes.find(x=>x.id===quote),door=doors?.find(d=>d.client===id);
 const [made,set]=useState(ready),[info,tell]=useState<Message|null>(null),[working,wait]=useState(false),[sure,doubt]=useState(false);
 if(!id)return <PickClient/>;
 if(!p)return <Sheet title="Fiche indisponible">Client introuvable.</Sheet>;
 async function make(){
  wait(true);tell(null);
  // Le devis s'ouvre dans l'espace du client au même moment que le lien.
  if(q&&!q.shared&&!await save({...q,shared:day})){wait(false);return}
  const {data,problem}=await act<Made>('/api/portal',{action:'link',client:id,spoken:!p!.email},'token');
  wait(false);if(data)set(data);else tell(problem?{text:problem,error:true}:null);
 }
 async function cut(){wait(true);const problem=await ask({action:'cut',client:id});wait(false);doubt(false);tell(problem?{text:problem,error:true}:{text:'Accès coupé. Les anciens liens ne marchent plus.'})}
 if(made){
  const link=linkOf(typeof location==='undefined'?'':location.origin,made.token),{subject,body}=doorMessage(company,link,q);
  return <Sheet title="Le lien est prêt">{made.code&&<p className="info" data-help="door.code"><span>Donne-lui ce code de vive voix, jamais dans le même message{'\u00a0'}: <b>{spelled(made.code)}</b>. Il est valable {spokenHours}&nbsp;heures.</span></p>}
   <Compose direct person={p} subject={subject} body={body} other={(l,t)=>l.doorLetter(t,company,link,q)} note={q?'Devis envoyé pour signature à distance\u00a0: '+q.label:'Accès à son espace client envoyé'}/></Sheet>
 }
 return <Sheet title={q?'Faire signer à distance':'Espace client'}><h2>{p.name}</h2>
  {lock?<><p className="info">{lock}</p><button className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button></>:q&&!p.email?<><p className="warning">Pour signer à distance, ton client reçoit un code par e-mail. Ajoute d’abord son adresse à sa fiche.</p>
    <button className="btn primary full" data-help="contact.edit" onClick={()=>show({type:'person',row:p})}>Ajouter son adresse</button></>
   :<><p>{q?'Ton client lit le devis «\u00a0'+q.label+'\u00a0», tape un code reçu par e-mail, puis signe du doigt. Il en garde une copie, et tu es prévenu.':'Il y lit ses devis signés, ses factures, ses rendez-vous et les nouvelles du chantier. Il peut aussi t’écrire.'}</p>
    <button className="btn primary full" data-help="door.make" disabled={working||busy} onClick={()=>void make()}><DoorOpen/>{door?'Préparer un nouveau lien':'Préparer le lien'}</button>
    <p className="hint">{'Le lien vaut '+linkDays+' jours. '+(p.email?'Un code part à '+p.email+' quand il l’ouvre.':'Sans adresse e-mail, tu lui donneras un code de vive voix.')}</p></>}
  <Notice message={info}/>
  <div className="stack"><button className="btn outline" data-help="door.preview" onClick={()=>show({type:'preview',id})}><Eye/>Voir ce qu’il voit</button>
   {door&&(sure?<div className="unsaved" role="alert" data-help="door.cut"><strong>Couper son accès&nbsp;?</strong><p>Ses liens et ses appareils ne marcheront plus. Ses fiches ne changent pas.</p><div className="tools split"><button className="btn outline" onClick={()=>doubt(false)}>Garder</button><button className="btn delete" disabled={working} onClick={()=>void cut()}>Couper</button></div></div>
    :<button className="link minor" data-help="door.cut" onClick={()=>doubt(true)}>Couper son accès</button>)}</div>
 </Sheet>
}
function PickClient(){
 const {rows,show}=useWork(),[text,type]=useState(''),list=filterPeople(rows,text).slice(0,12);
 return <Sheet title="Ouvrir un accès"><p>Choisis le client.</p><SearchBox value={text} set={type} placeholder="Nom, ville ou téléphone"/>{list.map(p=><ClientLine key={p.id} p={p} open={()=>show({type:'door',id:p.id})}/>)}
  {!list.length&&<Empty title="Aucun client trouvé">Vérifie le nom, ou ajoute d’abord ce client.</Empty>}</Sheet>
}
export function PreviewSheet({id}:{id:string}){
 const {rows,book=emptyBook(),company,logos={},day,getPerson,photos,show}=useWork(),has=useModules(),lock=useLock('site');
 const view=guestView({rows,book,company,logo:logos[company.logo]??'',client:id,day,remote:!!getPerson(id)?.email,pictures:!!photos,reviews:has('site')&&!lock,papers:!!photos&&has('papers')});
 return <Sheet title="Ce que voit ton client" wide back={()=>show({type:'door',id})}>{view?<div className="guest-preview" data-help="door.preview"><ClientSpace view={view} logos={logos} act={null} w={french} photo={photoPath} file={filePath}/></div>:'Actualise les données.'}</Sheet>
}
// La conversation avec un client : ce qu'il a demandé, ce qui attend, et de quoi lui répondre.
export function ThreadSheet({id}:{id:string}){
 const {rows,getPerson,show,save,act,reload,day,company,busy,photos}=useWork(),{can}=useRole(),has=useModules(),draft=useNewQuote(),rush=useRush(),lock=useLock('portal'),p=getPerson(id),list=thread(rows,id),[text,type]=useState(''),[info,tell]=useState<Message|null>(null),[working,wait]=useState(false);
 if(!p)return <Sheet title="Fiche indisponible">Client introuvable.</Sheet>;
 async function submit(e:FormEvent){
  e.preventDefault();wait(true);tell(null);
  const {data,problem}=await act<{sent:boolean}>('/api/portal',{action:'answer',client:id,text:text.trim()},'sent');wait(false);
  if(!data){tell(problem?{text:problem,error:true}:null);return}
  type('');tell({text:data.sent?'Envoyé, et parti par e-mail.':'Envoyé. Il le lira dans son espace.'});reload();
 }
 return <Sheet title="Messages"><button className="customer clickable" data-help="client.line" onClick={()=>show({type:'contact',id})}><div className="grow"><b>{p.name}</b><small>{[p.phone,p.email].filter(Boolean).join(' · ')||p.city}</small></div><ChevronRight size={17}/></button>
  {!list.length&&<Empty title="Aucun message" icon={MessageSquareText}>Écris-lui le premier mot.</Empty>}
  <ol className="talk">{list.slice(-60).map(a=>{const mine=a.from==='nous',open=!mine&&!a.done;return <li key={a.id} className={mine?'mine':open?'fresh':''}>{(a.about!=='message'||a.wish||a.part)&&<b>{abouts[a.about]}</b>}{a.text&&<p>{a.text}</p>}
   {(a.wish||a.part)&&<p>{[a.wish&&(a.hour?'Créneau du ':'Souhaité le ')+pretty(a.wish)+(a.hour?' à '+hourText(a.hour):''),a.part&&parts[a.part]].filter(Boolean).join(', ')}</p>}
   {a.about==='besoin'&&<Lead a={a}/>}
   {open&&a.about==='retractation'&&<p className="warning">Ne commence pas ce travail. Si ce droit s’applique, annule-le et rends sous 14&nbsp;jours ce qu’il a payé. Arwetowa n’a rien annulé à ta place.</p>}
   <small>{(mine?'Toi':p.name)+' · '+shortDate(a.date)+(a.time?' à '+a.time:'')+(a.restored?' · repris d’une sauvegarde':'')}</small>
   {open&&<div className="tools">{(a.about==='rdv'||a.about==='besoin')&&can('visit')&&<button className="btn primary compact" data-help="thread.plan" onClick={()=>show({type:'visit',row:{...visitFor(company,a.wish&&a.wish>=day?a.wish:day,id),...(a.about==='besoin'&&{label:a.text.split('\n')[0].slice(0,120)||'Rendez-vous'}),...(a.part&&{time:a.part==='am'?'08:00':'14:00'}),...(a.hour&&{time:a.hour,minutes:a.minutes})}})}>{a.hour?<CalendarCheck/>:<CalendarPlus/>}{a.hour?'Confirmer le créneau':'Planifier'}</button>}
    {a.about==='besoin'&&a.urgent&&rush&&<button className="btn outline compact" data-help="new.rush" onClick={()=>rush(id,a.text.split('\n')[0].slice(0,120))}><Siren/>Dépannage urgent</button>}
    {a.about==='besoin'&&has('estimates')&&can('quote')&&<button className="btn outline compact" data-help="thread.quote" onClick={()=>draft(id,undefined,a.text.split('\n')[0].slice(0,120))}><FileText/>Préparer un devis</button>}
    {(a.about==='besoin'||a.about==='message')&&has('support')&&can('ticket')&&<button className="btn outline compact" data-help="thread.ticket" onClick={()=>show({type:'record',row:newRow('ticket',{clientId:id,label:a.text.split('\n')[0].slice(0,120),details:a.text,date:a.date,time:a.time,from:a.about==='message'?'espace':'message',urgency:a.urgent?'urgent':'normal'})})}><LifeBuoy/>En faire un ticket SAV</button>}
    {a.about==='besoin'&&has('network')&&can('relay')&&<button className="btn outline compact" data-help="relay.open" onClick={()=>show({type:'relay',id,ask:a.id})}><Handshake/>Passer à un confrère</button>}
    {a.about==='document'&&photos&&has('papers')&&<button className="btn outline compact" data-help="thread.papers" onClick={()=>show({type:'contact',id})}><FolderOpen/>Voir ses documents</button>}
    {a.quoteId&&rows.quotes.some(q=>q.id===a.quoteId)&&<button className="btn outline compact" data-help="job.quote" onClick={()=>show({type:'quote',id:a.quoteId})}><FileText/>Voir le devis</button>}
    <button className="btn outline compact" data-help="thread.done" disabled={busy} onClick={()=>void save({...a,done:day})}><Check/>C’est traité</button></div>}</li>})}</ol>
  {p.phone&&<a className="btn outline full" data-help="contact.call" href={'tel:'+p.phone.replace(/[^+0-9]/g,'')}><Phone/>{'Appeler le '+p.phone}</a>}
  {!lock&&<form className="form" onSubmit={submit}><label data-help="thread.text">Ta réponse<textarea rows={3} required maxLength={2000} value={text} onChange={e=>{type(e.target.value);tell(null)}}/></label><Notice message={info}/>
   <button className="btn primary full" data-help="thread.send" disabled={working||!text.trim()}><Send/>Envoyer</button><small>{p.email?'Ton mot s’affiche dans son espace, et part à '+p.email+'.':'Ton client n’a pas d’adresse e-mail\u00a0: il lira ton mot en ouvrant son espace.'}</small></form>}
 </Sheet>
}
export function LookSheet(){
 const {company,saveCompany,show,busy}=useWork(),[tint,pick]=useState<Tint>(company.tint),[problem,tell]=useState('');
 async function submit(e:FormEvent){e.preventDefault();const failed=await saveCompany({...company,tint});tell(failed);if(!failed)show(null)}
 return <Sheet title="Ma couleur"><p>Tes clients la voient dans leur espace, avec ton nom et ton logo.</p><form className="form" onSubmit={submit}><fieldset className="tints" data-help="look.tint"><legend className="hint">Choisis une couleur</legend>{tintIds.map(t=><label key={t} className={tintClass(t)}><input type="radio" name="tint" value={t} checked={tint===t} onChange={()=>pick(t)}/><span className="swatch" aria-hidden="true"/>{tints[t]}</label>)}</fieldset>
  {problem&&<p className="errorblock" role="alert">{problem}</p>}<button className="btn primary full" data-help="look.save" disabled={busy}>Enregistrer</button></form></Sheet>
}
// D'où vient une demande sans compte, et ce que la personne a écrit d'elle. Rien ne prouve qui elle est : ses mots restent à part de la fiche.
function Lead({a}:{a:Ask}){
 const {getPerson}=useWork(),sponsor=a.sponsorId&&getPerson(a.sponsorId)?.name;
 return <><p className="hint">{[a.urgent&&'Urgent',a.wait&&'Reçue pendant ton absence','Par '+vias[a.via].toLowerCase()+(sponsor?', de la part de '+sponsor:'')].filter(Boolean).join('. ')+'.'}</p>{a.contact&&<p className="lead-contact">{a.contact}</p>}
  {a.shots.length>0&&<ul className="photo-grid small">{a.shots.map((id,i)=><li key={id}><a href={photoPath(id)} target="_blank" rel="noopener" data-help="lead.shot">{
   // eslint-disable-next-line @next/next/no-img-element -- l'image demande la session
   <img src={photoPath(id,true)} alt={'Photo '+(i+1)+' jointe à la demande'}/>}</a></li>)}</ul>}</>
}
// Sur la fiche d'un client qui a laissé une demande, quand l'espace client est éteint.
export function ClientAsks({p}:{p:Person}){
 const {rows,show}=useWork(),list=thread(rows,p.id),last=list.at(-1);
 return last&&<button className="clientline" data-help="thread.open" onClick={()=>show({type:'thread',id:p.id})}><span className="tile"><MessageSquareText/></span><span className="grow"><b>{'Messages · '+list.length}</b><small>{shortDate(last.date)+' · '+(last.text||abouts[last.about])}</small></span><ChevronRight size={17}/></button>
}
// Sur la fiche d'un client.
export function ClientDoor({p}:{p:Person}){
 const {rows,show}=useWork(),list=thread(rows,p.id),last=list.at(-1);
 return <><div className="section-title subsection"><h3>Espace client</h3><button className="link" data-help="door.open" onClick={()=>show({type:'door',id:p.id})}><DoorOpen size={16}/>Accès</button></div>
  <button className="clientline" data-help="thread.open" onClick={()=>show({type:'thread',id:p.id})}><span className="tile"><MessageSquareText/></span><span className="grow"><b>{'Messages · '+list.length}</b><small>{last?shortDate(last.date)+' · '+(last.text||abouts[last.about]):'Écrire un premier mot'}</small></span><ChevronRight size={17}/></button></>
}
// Sur un devis en attente : l'ouvrir à la signature, ou l'enlever de l'espace du client.
export function QuoteDoor({q}:{q:Quote}){
 const {show,save,busy}=useWork(),{shared,...rest}=q;
 return <><button className="btn outline" data-help="quote.remote" onClick={()=>show({type:'door',id:q.clientId,quote:q.id})}><DoorOpen/>{shared?'Faire signer\u00a0: renvoyer le lien':'Faire signer à distance'}</button>
  {shared&&<p className="hint">{'Ton client peut le signer dans son espace depuis le '+pretty(shared)+'. '}<button className="link" data-help="quote.unshare" disabled={busy} onClick={()=>void save(rest)}><Undo2 size={16}/>L’enlever</button></p>}</>
}
// Sur un travail : ce que le client a déjà lu du chantier, et de quoi ajouter une nouvelle.
export function JobFeed({v}:{v:Visit}){
 const {rows,show}=useWork(),{can}=useRole(),list=rows.more.feed.filter(f=>f.visitId===v.id);
 return <section className="subsection" data-help="feed.box"><div className="section-title"><h3>{'Nouvelles du chantier · '+list.length}</h3>{can('feed')&&<button className="link" data-help="feed.open" onClick={()=>show({type:'feed',id:v.id})}><HardHat size={16}/>Donner des nouvelles</button>}</div>
  {list.slice(0,3).map(f=><button key={f.id} className="clientline" data-help="feed.line" onClick={()=>show({type:'card',kind:'feed',id:f.id})}><span className="grow"><b>{shortDate(f.date)}</b><small>{f.text+(f.shots.length?' · '+f.shots.length+(f.shots.length>1?' photos':' photo'):'')}</small></span><ChevronRight size={17}/></button>)}</section>
}
export function FeedSheet({id}:{id:string}){
 const {rows,getPerson,day,save,act,show,busy,photos,msg}=useWork(),has=useModules(),v=rows.visits.find(x=>x.id===id),p=getPerson(v?.clientId??''),album=photosFor(useShown(),id),[text,type]=useState(''),[shots,choose]=useState<string[]>([]),[mail,tellHim]=useState(true),[error,warn]=useState(''),[state,say]=useState('');
 if(!v)return <Sheet title="Fiche indisponible">Actualise les données.</Sheet>;
 async function add(input:HTMLInputElement){
  const files=[...input.files??[]].slice(0,6-shots.length);input.value='';warn('');
  for(const file of files){
   say('Préparation de la photo…');
   try{const problem=await photos!.add(id,'during',await shrinkPhoto(file));if(problem){warn(problem);break}}catch{warn('Cette image ne peut pas être lue. Choisis une photo JPEG, PNG ou WebP.');break}
  }
  say('');
 }
 async function submit(e:FormEvent){
  e.preventDefault();
  const row=await save(newRow('feed',{visitId:id,date:day,text:text.trim(),shots}));
  if(!row)return;
  if(p?.email&&mail&&has('portal')){const {data,problem}=await act<{sent:boolean}>('/api/portal',{action:'tell',feed:row.id},'sent');msg(data?.sent?'Publié, et ton client est prévenu':problem||'Publié dans son espace')}else msg('Publié dans son espace');
  show({type:'detail',id});
 }
 return <Sheet title="Donner des nouvelles" back={()=>show({type:'detail',id})}><p className="hint">{v.label+(p?' · '+p.name:'')}</p><form className="form" onSubmit={submit}>
  <label data-help="feed.text">Où en est le chantier<textarea rows={4} required maxLength={800} value={text} onChange={e=>type(e.target.value)} placeholder="Ex. La dalle est coulée, elle sèche jusqu’à jeudi"/></label>
  {photos&&<div data-help="feed.shots"><p className="hint">{album.length?'Touche les photos à montrer, six au plus.':'Ajoute une photo pour la montrer.'}</p>
   <ul className="photo-grid">{album.map(a=><li key={a.id}><button type="button" data-help="feed.shots" aria-pressed={shots.includes(a.id)} onClick={()=>choose(shots.includes(a.id)?shots.filter(s=>s!==a.id):shots.length<6?[...shots,a.id]:shots)}>{
    // eslint-disable-next-line @next/next/no-img-element -- l'image demande la session
    <img src={a.mini??photoPath(a.id,true)} alt="Photo du chantier"/>}{shots.includes(a.id)&&<span className="photo-mark"><Check/>Montrée</span>}</button></li>)}</ul>
   <label className={'btn outline photo-pick'+(state?' off':'')} data-help="feed.add">Ajouter une photo<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={!!state} onChange={e=>void add(e.currentTarget)}/></label>{state&&<p role="status">{state}</p>}</div>}
  {p?.email&&has('portal')&&<label className="check" data-help="feed.mail"><input type="checkbox" checked={mail} onChange={e=>tellHim(e.target.checked)}/>Prévenir mon client par e-mail</label>}
  {error&&<p className="errorblock" role="alert">{error}</p>}<button className="btn primary full" data-help="feed.save" disabled={busy||!text.trim()}><Send/>Publier dans son espace</button>
 </form></Sheet>
}
// Une demande ouverte depuis une liste : la suite se lit dans la conversation.
export function AskSection({row}:{row:Ask}){
 const {show}=useWork();
 return <button className="btn primary full" data-help="thread.open" onClick={()=>show({type:'thread',id:row.clientId})}><MessageSquareText/>Voir les messages</button>
}
