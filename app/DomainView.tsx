'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {Copy,RefreshCw,SearchCheck,Unlink} from 'lucide-react';
import type {DomainSeen} from './domain';
import {siteMoved} from './SiteView';
import {Notice,Sheet,Waiting,useLock,useWork,type Message} from './ui';

// Relier son nom de domaine : le nom, la ligne à poser chez son vendeur, puis la vérification. Rien ne se relie avant que la ligne existe.
type Checked=DomainSeen&{found:boolean};
const notYet='La ligne n’est pas encore visible. Si tu viens de la poser, attends une heure, puis vérifie de nouveau.';
const states={attente:'Ton nom est relié. Son certificat se prépare\u00a0: compte quelques minutes, parfois une heure.',actif:'Ton site répond à ce nom.',erreur:'Cloudflare refuse ce nom. Écris à l’adresse de contact, avec le nom exact.','':''} as const;
export function DomainSheet({first=null,typed='',missing=false}:{first?:DomainSeen|null;typed?:string;missing?:boolean}){
 const {act,show}=useWork(),lock=useLock('site'),[seen,see]=useState(first),[name,write]=useState(typed||first?.name||''),[info,tell]=useState<Message|null>(missing?{text:notYet,error:true}:null),[working,wait]=useState(false),[sure,doubt]=useState(false),[again,retry]=useState(0);
 useEffect(()=>{if(first)return;let here=true;void act<DomainSeen>('/api/outside',{do:'domaine-voir'},'target').then(({data,problem})=>{if(!here)return;if(data){see(data);write(data.name)}else tell({text:problem,error:true})});return ()=>{here=false}},[act,first,again]);
 async function check(e:FormEvent){
  e.preventDefault();wait(true);tell(null);const {data,problem}=await act<Checked>('/api/outside',{do:'domaine',name},'target',30_000);wait(false);
  if(!data)return tell({text:problem,error:true});
  write(data.name);
  if(!data.found)return tell({text:notYet,error:true});
  see({name:data.name,target:data.target,state:data.state});siteMoved();
 }
 async function drop(){
  wait(true);const {data,problem}=await act<object>('/api/outside',{do:'domaine-retrait'},'',30_000);wait(false);doubt(false);
  if(!data)return tell({text:problem,error:true});
  see(old=>old&&{...old,name:'',state:''});write('');siteMoved();tell({text:'Ce nom ne mène plus à ton site.'});
 }
 async function copy(text:string){try{await navigator.clipboard.writeText(text);tell({text:'Copié.'})}catch{tell({text:'Copie indisponible. Sélectionne le texte pour le copier.',error:true})}}
 // Ce qui précède le nom acheté : « www » pour www.martin.fr.
 const host=name.trim().toLowerCase().replace(/^https?:\/\/|\/.*$/g,'').split('.').slice(0,-2).join('.')||'www',cell=(label:string,value:string)=><div className="customer" key={label}><div className="grow"><small>{label}</small><span className="secret">{value}</span></div><button type="button" className="iconbtn outline" data-help="domain.copy" aria-label={'Copier\u00a0: '+label} onClick={()=>void copy(value)}><Copy/></button></div>;
 const form=seen&&<form className="form" data-passing="" onSubmit={check}>
   <label data-help="domain.name">Ton nom de domaine<input required maxLength={100} inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="www.martin-plomberie.fr" value={name} onChange={e=>{write(e.target.value);tell(null)}}/></label>
   <div className="subsection" data-help="domain.line"><h3>La ligne à poser</h3><p className="hint">Chez celui qui t’a vendu le nom (OVH, Gandi, IONOS…), dans «&nbsp;Zone DNS&nbsp;», ajoute une ligne de type CNAME.</p>{cell('Nom',host)}{cell('Cible',seen.target+'.')}</div>
   <button className="btn primary full" data-help="domain.check" disabled={working||!name.trim()}><SearchCheck/>{working?'Vérification…':'Vérifier'}</button></form>;
 return <Sheet title="Mon nom de domaine">{seen?.name?<><h2>{seen.name}</h2><p className={'info'+(seen.state==='actif'?' ok':'')} role="status">{states[seen.state]}</p></>:<p>Ton site garde son adresse de départ. Il répond en plus au nom que tu as acheté, comme www.martin-plomberie.fr.</p>}
  {!seen&&!info&&<Waiting>Lecture…</Waiting>}
  {lock?<><p className="info">{lock}</p><button type="button" className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button></>:seen&&(seen.name?<details className="restore-list" data-help="domain.change"><summary>Changer de nom, ou revoir la ligne</summary>{form}</details>:form)}
  <Notice message={info}/>{!seen&&info?.error&&<button type="button" className="btn outline full" data-help="domain.retry" onClick={()=>{tell(null);retry(n=>n+1)}}><RefreshCw/>Réessayer</button>}
  {seen?.name&&(sure?<div className="unsaved" role="alert" data-help="domain.drop"><strong>{'Retirer '+seen.name+'\u00a0?'}</strong><p>Qui tape ce nom n’arrive plus sur ton site.</p><div className="tools split"><button type="button" className="btn outline" onClick={()=>doubt(false)}>Garder</button><button type="button" className="btn delete" disabled={working} onClick={()=>void drop()}>Retirer</button></div></div>
   :<button type="button" className="link full danger" data-help="domain.drop" onClick={()=>doubt(true)}><Unlink size={16}/>Retirer ce nom de domaine</button>)}</Sheet>
}
