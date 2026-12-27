'use client';
import {useState} from 'react';
import {Check,ShieldCheck,UsersRound} from 'lucide-react';
import {Empty,Notice,SearchBox,Sheet,useWork} from './ui';
import {normalized,plans,type Person} from './model';
import {useInstall} from './device';
import {excludedText} from './retention';
import {FileError,fileLimit,readContacts,type Reading} from './importing';

type Source='ios'|'android'|'table';
// Noms des menus relevés le 26 décembre 2026 dans les aides d'Apple et de Google. Ils changent avec les versions.
const guides:Record<Source,{name:string;steps:string[]}>={
 ios:{name:'iPhone et iPad',steps:[
  'Ouvre Contacts, puis touche «\u00a0Listes\u00a0» en haut à gauche.',
  'Garde le doigt sur une liste, puis touche «\u00a0Exporter\u00a0».',
  'Enregistre dans Fichiers, puis choisis ce fichier .vcf ici.']},
 android:{name:'Android',steps:[
  'Ouvre Contacts de Google, puis touche «\u00a0Corriger et gérer\u00a0».',
  'Touche «\u00a0Exporter dans un fichier\u00a0», puis «\u00a0Exporter vers fichier VCF\u00a0».',
  'Choisis ce fichier .vcf ici.']},
 table:{name:'Tableau',steps:[
  'Ouvre ton tableau. Sa première ligne nomme les colonnes\u00a0: Nom, Téléphone, E-mail, Adresse, Code postal, Ville.',
  'Enregistre-le au format CSV.',
  'Choisis ce fichier .csv ici.']}
};
// Un même fichier porte plusieurs noms de type selon l'appareil : sans eux, il resterait grisé dans la liste.
const accept='.csv,.vcf,.txt,text/csv,text/comma-separated-values,text/plain,text/vcard,text/x-vcard,application/vnd.ms-excel';
type Opened={name:string;bytes:Uint8Array;reading:Reading};

export function ImportSheet(){
 const [file,open]=useState<Opened|null>(null);
 return file?<ImportPreview file={file} back={()=>open(null)}/>:<ImportFile open={open}/>;
}
function ImportFile({open}:{open:(file:Opened)=>void}){
 const {rows,marks}=useWork(),{device}=useInstall();
 const [picked,pick]=useState<Source|null>(null),source=picked??(device==='ios'||device==='android'?device:'table');
 const [error,warn]=useState(''),[running,mark]=useState(false);
 async function read(file:File|undefined){
  if(!file||running)return;
  warn('');mark(true);
  try{
   if(file.size>fileLimit)throw new FileError('Ce fichier dépasse 32\u00a0Mo. Exporte tes contacts sans leurs photos, ou en plusieurs fois.');
   const bytes=new Uint8Array(await file.arrayBuffer());
   open({name:file.name,bytes,reading:readContacts(bytes,rows.people,marks?.erased)});
  }catch(e){warn(e instanceof FileError?e.message:'Lecture impossible. Choisis de nouveau ce fichier.');mark(false)}
 }
 return <Sheet title="Importer des clients"><div className="form">
  <div className="info"><ShieldCheck/><span>Le fichier se lit sur ton appareil. Rien ne s’enregistre avant ta validation.</span></div>
  <label data-help="import.file">Fichier de contacts (.vcf) ou tableau (.csv)<input type="file" accept={accept} disabled={running} onChange={e=>{const chosen=e.currentTarget.files?.[0];e.currentTarget.value='';void read(chosen)}}/></label>
  <Notice message={error?{text:error,error:true}:running?{text:'Lecture du fichier…'}:null}/>
  <div className="subsection"><h3>Où trouver ce fichier&nbsp;?</h3></div>
  <div className="choices" data-help="import.where" role="group" aria-label="Où sont tes clients">{(Object.keys(guides) as Source[]).map(id=>
   <button key={id} className={id===source?'selected':''} aria-pressed={id===source} onClick={()=>pick(id)}>{guides[id].name}</button>)}</div>
  <ol className="installation">{guides[source].steps.map(step=><li key={step}>{step}</li>)}</ol>
 </div></Sheet>
}

const clients=(n:number)=>n.toLocaleString('fr-FR')+(n>1?' clients':' client');
const search=(p:Person)=>normalized([p.name,p.phone,p.email,p.street,p.city].join(' '));
// Ce qui sera enregistré, et rien d'autre. Rien n'est écrit avant « Ajouter ».
export function ImportPreview({file,back}:{file:Opened;back:()=>void}){
 const {rows,marks,snapshot,save,busy,issue,go,msg,show}=useWork();
 const [{kind,found,unnamed,erased,unsure,ignored},reread]=useState(file.reading),[business,setBusiness]=useState(false);
 // Un contact se retrouve par son rang : relire le fichier avec un autre type de client change sa fiche, pas sa place.
 // Un tableau est une liste de clients. Le carnet d'un téléphone contient aussi des proches : rien n'y est coché d'avance.
 const book=kind==='vcard'&&found.length>1,[chosen,choose]=useState(()=>new Set(found.flatMap((f,i)=>f.twin||book?[]:[i])));
 const [query,setQuery]=useState(''),[limit,setLimit]=useState(50),[tab,setTab]=useState(Number(found.every(f=>f.twin)));
 const [step,move]=useState<'choice'|'adding'|'stopped'>('choice');
 const picked=found.flatMap((f,i)=>chosen.has(i)?[f.person]:[]);
 function tick(list:number[],on:boolean){
  const next=new Set(chosen);
  for(const i of list)if(on)next.add(i);else next.delete(i);
  choose(next);
 }
 // La fiche change, donc les doublons aussi. Une case ne change que si son contact entre dans les doublons ou en sort.
 function sort(pro:boolean){
  const next=readContacts(file.bytes,rows.people,marks?.erased,pro);
  setBusiness(pro);reread(next);
  choose(new Set(next.found.flatMap((f,i)=>(!f.twin===!found[i].twin?chosen.has(i):!f.twin&&!book)?[i]:[])));
 }
 async function add(){
  if(step==='adding'||busy||!picked.length)return;
  move('adding');
  try{
   // Un ajout resté sans réponse est peut-être arrivé : le serveur le dit, et rien n'est ajouté deux fois.
   const known=new Set((await snapshot()).rows.people.map(p=>p.id));
   for(const person of picked)if(!known.has(person.id)&&!await save(person))throw Error();
   go('clients');
   msg(clients(picked.length)+(picked.length>1?' ajoutés':' ajouté'));
  }catch{move('stopped')}
 }
 if(step!=='choice'){
  // Les ajouts confirmés se comptent dans les fiches de la page, que chaque enregistrement met à jour.
  const there=new Set(rows.people.map(p=>p.id)),added=picked.filter(p=>there.has(p.id)).length;
  return <Sheet title="Importer des clients" blocked={step==='adding'}><div className="form">
  <div className="making"><p role="status">{step==='adding'?'Ajout de tes clients… Garde cette page ouverte.':'Import interrompu. «\u00a0Continuer\u00a0» ajoute les clients qui manquent, sans doublon.'}</p>
   <progress aria-label="Clients ajoutés" max={picked.length} value={added}/><small>{clients(added)} sur {picked.length.toLocaleString('fr-FR')}</small></div>
  {step==='stopped'&&<>
   <Notice message={issue?null:{text:'Connexion indisponible. Réessaie.',error:true}}/>
   <button className="btn primary full" data-help="import.again" disabled={busy} onClick={add}><UsersRound/>Continuer</button>
   <button className="btn outline full" data-help="sheet.close" onClick={()=>show(null)}>Fermer</button></>}
  </div></Sheet>;
 }
 const lists=[0,1].map(twin=>found.flatMap((f,i)=>Number(!!f.twin)===twin?[i]:[]));
 const twins=lists[1].length>0,shown=lists[twins?tab:0].filter(i=>search(found[i].person).includes(normalized(query))),full=shown.length>0&&shown.every(i=>chosen.has(i));
 return <Sheet title="Importer des clients" back={back}><div className="form">
  <small className="contact-file">Dans «&nbsp;{file.name}&nbsp;».{ignored.length>0&&' Non repris\u00a0: '+ignored.join(', ')+'.'}{unnamed>0&&' '+unnamed.toLocaleString('fr-FR')+(kind==='csv'?unnamed>1?' lignes sans nom laissées':' ligne sans nom laissée':unnamed>1?' contacts sans nom laissés':' contact sans nom laissé')+' de côté.'}</small>
  {book&&<p className="info">Coche tes clients. Les autres contacts, comme tes proches, ne quittent pas ton appareil.</p>}
  {found.some(f=>f.person.notes)&&<p className="info">Relis les notes. N’ajoute pas un contact qui porte une donnée de santé ou un mot de passe.</p>}
  {erased>0?<p className="info">{excludedText(erased)}</p>:marks?.erased.length?<p className="info">Tu as déjà supprimé un client. S’il est dans ce fichier, ne le reprends pas.</p>:null}
  {unsure>0&&<><span>Sans indication, un client est&nbsp;:</span>
   <div className="choices" data-help="import.plan" role="group" aria-label="Type de client">{plans.map((plan,i)=><button key={plan} className={business===!!i?'selected':''} aria-pressed={business===!!i}
    onClick={()=>sort(!!i)}>{plan}</button>)}</div></>}
  <div className="contact-list" data-draft>
   {twins&&<div className="tabs" data-help="import.tabs">{['Nouveaux','Doublons'].map((name,i)=><button key={name} className={tab===i?'on':''} aria-pressed={tab===i} onClick={()=>{setTab(i);setLimit(50)}}>{name+' · '+lists[i].length.toLocaleString('fr-FR')}</button>)}</div>}
   <div className="filters"><SearchBox value={query} set={setQuery} placeholder="Nom, ville, téléphone…"/>
    <button className="btn outline" data-help="import.all" disabled={!shown.length} onClick={()=>tick(shown,!full)}>{full?'Tout décocher':'Tout cocher'}</button></div>
   <div className="options" data-help="import.pick" role="group" aria-label="Contacts du fichier">{shown.slice(0,limit).map(i=>{
    const {person:p,twin}=found[i],lines=[[p.plan===plans[1]?p.plan:'',p.phone,p.email].filter(Boolean).join(' · '),[p.street,p.city].filter(Boolean).join(', '),p.notes].filter(Boolean);
    return <label key={i}><input type="checkbox" checked={chosen.has(i)} onChange={e=>tick([i],e.target.checked)}/><span><b>{p.name}</b>{lines.map((line,n)=><small key={n}>{line}</small>)}{twin&&<em>{twin}</em>}</span></label>
   })}</div>
   {!shown.length&&<Empty title={query?'Aucun contact trouvé':'Aucun nouveau contact'}/>}
   {shown.length>limit&&<button className="link full" data-help="list.more" onClick={()=>setLimit(limit+50)}>Voir la suite</button>}
  </div>
  <div className="advance"><button className="btn primary full" data-help="import.add" disabled={!picked.length||busy} onClick={add}><Check/>{picked.length?'Ajouter '+clients(picked.length):'Coche les clients à ajouter'}</button></div>
 </div></Sheet>
}
