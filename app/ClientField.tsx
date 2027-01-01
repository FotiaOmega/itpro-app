'use client';
import {useEffect,useState,type ReactNode} from 'react';
import {Plus} from 'lucide-react';
import {Avatar,holdStill,useAim,useRole,useWork} from './ui';
import {findClients,similarClient} from './activity';
import type {Extra} from './kinds';
import {newPerson,plans,recordSchema,type Device,type Person,type Quote,type Visit} from './model';

// Le client d'un devis ou d'un travail. On tape son nom : il est déjà là, ou sa fiche se remplit sur place.
// « id » : la fiche choisie. « choose » : ce que le formulaire fait d'une autre.
export function useClient(id:string,choose:(id:string)=>void){
 const {rows,getPerson,save,snapshot}=useWork(),{can}=useRole(),adds=can('person');
 const [draft,setDraft]=useState(newPerson),[fresh,setFresh]=useState(false),[problem,warn]=useState<{text:string}|null>(null);
 const known=getPerson(id),name=draft.name.trim();
 const found=known?[]:findClients(rows.people,name),started=fresh||!!(draft.phone||draft.email||draft.street||draft.city)||draft.plan!==plans[0];
 // Un technicien choisit parmi ses clients. Il n'en ajoute pas.
 const creating=adds&&!known&&!!name&&(started||!found.length);
 return {
  adds,known,draft,found,problem,
  // Le client de la fiche, choisi ou en train de s'écrire.
  who:known??draft,
  // Un nouveau client : personne ne porte ce nom, ou l'artisan l'a dit.
  creating,
  write(patch:Partial<Person>){setDraft(old=>({...old,...patch}));warn(null)},
  start(){setFresh(true);warn(null)},
  choose(next:string){setDraft(newPerson());setFresh(false);warn(null);choose(next)},
  // Range d'abord la fiche du nouveau client, puis « row ». Une fiche que le serveur refuserait ne laisse pas un client derrière elle.
  // « thing » : un véhicule ou un appareil écrit sur place, rangé entre les deux. Un second essai ne le range pas deux fois.
  async store(row:Visit|Quote|Extra&{clientId:string},thing?:Device|null){
   const put=async(clientId:string)=>thing&&!rows.devices.some(d=>d.id===thing.id)&&!await save({...thing,clientId})?null:save({...row,clientId} as typeof row);
   if(known)return put(known.id);
   if(!creating){warn({text:!adds?'Choisis un client de la liste. Le bureau ajoute les nouveaux.':found.length?'Choisis le client dans la liste, ou touche «\u00a0Nouveau client\u00a0».':'Écris le nom du client.'});return null}
   const next={...row,clientId:draft.id} as typeof row;
   if(recordSchema.safeParse(next).success){
    // Sans réponse claire du serveur, ce client est peut-être déjà rangé : on regarde avant de renoncer.
    if(!await save(draft)&&!await snapshot().then(data=>data.rows.people.some(p=>p.id===draft.id),()=>false))return null;
    choose(draft.id);
   }
   return put(draft.id);
  }
 };
}
export function ClientField({client,locked=false}:{client:ReturnType<typeof useClient>;locked?:boolean}){
 const {rows}=useWork(),{adds,known,draft,found,problem,creating,write,start,choose}=client;
 const [folded,setFolded]=useState(false),same=creating&&similarClient(rows.people,draft.id,draft.phone,draft.email);
 const {box,aim}=useAim<HTMLDivElement>();
 // Le client manque : le clavier revient sur son nom, avec l'explication juste en dessous.
 useEffect(()=>{if(problem)box.current?.querySelector('input')?.focus()},[problem,box]);
 // Une fois l'adresse remplie, la fiche du nouveau client se replie dès que l'artisan écrit plus bas.
 const filled=creating&&!same&&!!draft.street.trim()&&!!draft.city.trim();
 useEffect(()=>{
  const form=box.current?.closest('form');
  function moved({target:to}:FocusEvent){
   if(!box.current||!(to instanceof Element)||!to.matches('textarea,input:not([type=checkbox],[type=date],[type=time])'))return;
   if(box.current.contains(to))setFolded(false);
   else if(filled&&[...box.current.querySelectorAll('input')].every(f=>f.validity.valid))holdStill(to,()=>setFolded(true));
  }
  form?.addEventListener('focusin',moved);
  return ()=>form?.removeEventListener('focusin',moved);
 });
 // Après un choix, le clavier se range : seul le nom à taper le rouvre.
 const take=(id:string)=>{aim(id?'button':'input');choose(id)};
 const card=(title:string,p:Person,action:ReactNode)=><div className="client-field" data-help="client.name" ref={box}><span className="label">{title}</span>
  <div className="client-chosen"><Avatar name={p.name}/><div className="grow"><b>{p.name}</b><small>{p.city||p.phone}</small></div>{action}</div></div>;
 if(known)return card('Client',known,!locked&&<button type="button" className="btn outline compact" data-help="client.change" onClick={()=>take('')}>Changer</button>);
 if(folded&&filled)return card('Nouveau client',draft,<button type="button" className="btn outline compact" data-help="client.reopen" onClick={()=>{aim('.client-new');setFolded(false)}}>Modifier</button>);
 return <div className="client-field" ref={box}>
  <label data-help="client.name">Client<input type="text" required maxLength={120} autoComplete="off" autoCapitalize="words" enterKeyHint="next" placeholder="Nom, ou début du nom" value={draft.name} onChange={e=>write({name:e.target.value})}
   onKeyDown={e=>{
    // Entrée prend le client quand il n'y en a qu'un, et n'envoie jamais la fiche.
    if(e.key!=='Enter'||e.nativeEvent.isComposing||creating||!found.length)return;
    e.preventDefault();e.stopPropagation();if(found.length===1)take(found[0].id);
   }}/></label>
  <small role="status">{!creating&&found.length>0&&(found.length===1?'1 client trouvé':found.length+' clients trouvés'+(found.length>5?'. Écris la suite du nom pour en voir moins.':''))}</small>
  {!creating&&found.length>0&&<div className="client-list" data-help="client.list">
   {found.slice(0,5).map(p=><button type="button" data-help="client.list" key={p.id} onClick={()=>take(p.id)}><Avatar name={p.name}/><span className="grow">{p.name}<small>{[p.city,p.phone].filter(Boolean).join(' · ')}</small></span></button>)}
   {adds&&<button type="button" className="link" data-help="client.new" onClick={()=>{aim('.client-new');start()}}><Plus size={18}/>Nouveau client</button>}
  </div>}
  {problem&&<p className="errorblock" role="alert">{problem.text}</p>}
  {creating&&<div className="client-new" data-help="client.new" role="group" aria-label="Nouveau client" tabIndex={-1}>
   <div className="section-title"><b>Nouveau client</b><button type="button" className="link" data-help="client.change" onClick={()=>take('')}>Annuler</button></div>
   <div className="pair"><label data-help="client.plan">Type de client<select value={draft.plan} onChange={e=>write({plan:e.target.value as Person['plan']})}>{plans.map(p=><option key={p}>{p}</option>)}</select></label>
   <label data-help="client.phone">Téléphone<input type="tel" maxLength={35} pattern="[0-9+ .\(\)\-]*" enterKeyHint="next" autoComplete="tel" value={draft.phone} onChange={e=>write({phone:e.target.value})}/></label></div>
   <label data-help="client.mail">E-mail<input type="email" maxLength={254} enterKeyHint="next" autoComplete="email" value={draft.email} onChange={e=>write({email:e.target.value})}/></label>
   {same&&<div className="warning" role="status" data-help="client.same">Ces coordonnées sont déjà sur la fiche «&nbsp;{same.name}&nbsp;». <button type="button" className="link" onClick={()=>take(same.id)}>Prendre cette fiche</button></div>}
   <label data-help="client.street">Adresse<input maxLength={180} enterKeyHint="next" autoComplete="street-address" placeholder="Numéro et rue" value={draft.street} onChange={e=>write({street:e.target.value})}/></label>
   <label data-help="client.city">Code postal et ville<input maxLength={100} enterKeyHint="next" autoComplete="off" value={draft.city} onChange={e=>write({city:e.target.value})}/></label>
  </div>}
 </div>
}
