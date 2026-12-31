'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {Camera,Check,CloudUpload,ImageOff,Trash2} from 'lucide-react';
import {parisTime} from './paris';
import {albumOf,moments,perJob,photoPath,type Moment,type Photo,type Shot} from './photos';
import {markDay} from './retention';
// Jamais chargé à la demande : sans réseau, ce programme ne viendrait pas, et la photo serait refusée.
import {shrinkPhoto,type Picture} from './shrink';
import {spotMap,spotNow,spotText} from './spot';
import {Sheet,useRole,useWork} from './ui';

// Une photo du serveur, ou une qui attend encore sur cet appareil : elle a alors sa petite image avec elle.
type Shown=Photo&Partial<Shot>;
const taken=(p:Photo)=>moments[p.when]+', le '+markDay(p.at)+' à '+parisTime(p.at);
// L'image demande la session : elle ne passe par aucun service d'optimisation. Sans réseau, une photo déjà envoyée ne se voit pas, et l'écran le dit.
function Picture({src,alt,lazy}:{src:string;alt:string;lazy?:boolean}){
 const [lost,lose]=useState('');
 if(lost===src)return <span className="photo-lost" role="img" aria-label={alt+', visible avec du réseau'}><ImageOff/><small>Visible avec du réseau</small></span>;
 // eslint-disable-next-line @next/next/no-img-element -- voir plus haut
 return <img src={src} alt={alt} loading={lazy?'lazy':undefined} onError={()=>lose(src)}/>;
}
const describe=(p:Photo)=>'Photo '+taken(p).toLowerCase();

// Les deux boutons et les photos d'un travail. « add » range une photo et renvoie le problème à afficher, ou un texte vide.
// Le téléphone propose lui-même l'appareil photo ou une image déjà prise.
// « placed » : l'entreprise a choisi de noter le lieu. Il se cherche pendant que l'image se prépare, et la photo n'attend pas plus longtemps.
export function PhotoBox({photos,visit,busy=false,stalled,bare=false,locked=false,placed=false,add,open}:{placed?:boolean;photos:Shown[];visit:string;busy?:boolean;stalled:boolean;bare?:boolean;locked?:boolean;add:(visit:string,when:Moment,picture:Picture)=>Promise<string>;open?:(id:string)=>void}){
 const album=albumOf(photos,visit),full=album.reduce((n,{list})=>n+list.length,0)>=perJob;
 const [error,warn]=useState(''),[state,tell]=useState('');
 // Une à la fois : la première qui échoue arrête la suite, et celles d'avant sont déjà gardées.
 async function pick(when:Moment,input:HTMLInputElement){
  const files=[...input.files??[]];input.value='';warn('');
  for(const [i,file] of files.entries()){
   tell(files.length>1?'Photo '+(i+1)+' sur '+files.length+'…':'Préparation de la photo…');
   let picture;const here=placed?spotNow():Promise.resolve('');
   try{picture={...await shrinkPhoto(file),spot:await here}}catch{warn('Cette image ne peut pas être lue. Choisis une photo JPEG, PNG ou WebP.');break}
   const problem=await add(visit,when,picture);
   if(problem){warn(problem);break}
  }
  tell('');
 }
 return <section className="photo-box" data-help="photo.box">{!bare&&<h3>Photos</h3>}
  {locked?null:full?<p className="hint">{perJob+' photos au maximum. Efface celles qui ne servent pas pour en ajouter.'}</p>:
  <div className="tools split">{(['before','after'] as const).map(when=><label key={when} className={'btn outline photo-pick'+(busy||state?' off':'')} data-help={'photo.'+when}><Camera/>{'Photo '+moments[when].toLowerCase()}
   <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy||!!state} onChange={e=>pick(when,e.currentTarget)}/></label>)}</div>}
  {state&&<p role="status">{state}</p>}
  {error&&<p className="errorblock" role="alert">{error}</p>}
  {album.map(({when,list})=><div key={when}><h4>{moments[when]}</h4><ul className="photo-grid">{list.map(p=>{
   // Le nom lu reprend le mot affiché sur l'image : la commande vocale trouve la photo en le disant.
   const state=!p.mini?'':p.problem?'Retenue':stalled?'En attente':'Envoi…',name=describe(p)+(state&&'. '+state);
   const image=<><Picture src={p.mini??photoPath(p.id,true)} alt="" lazy/>{state&&<span className="photo-mark"><CloudUpload/>{state}</span>}</>;
   return <li key={p.id}>{open?<button type="button" data-help="photo.open" aria-label={'Voir la '+name[0].toLowerCase()+name.slice(1)} onClick={()=>open(p.id)}>{image}</button>:<div role="img" aria-label={name}>{image}</div>}</li>
  })}</ul></div>)}
 </section>
}
// Celles du serveur, puis celles qui attendent. Une photo déjà arrivée ne se montre pas deux fois.
export function useShown():Shown[]{
 const {photos}=useWork();
 return photos?[...photos.list,...photos.shots.filter(s=>!photos.list.some(p=>p.id===s.id))]:[];
}
export function JobPhotos({visit}:{visit:string}){
 const {photos,busy,show,company}=useWork(),{can}=useRole(),list=useShown(),locked=!can('visit');
 return photos&&(!locked||list.some(p=>p.visit===visit))?<PhotoBox photos={list} visit={visit} locked={locked} busy={busy} stalled={photos.stalled} placed={company.spots} add={photos.add} open={id=>show({type:'photo',id})}/>:null;
}
// La grande image d'une photo qui attend : elle n'est que sur cet appareil, sous clé.
function Local({id,mini,alt}:{id:string;mini:string;alt:string}){
 const {photos}=useWork(),read=photos?.picture,[src,show]=useState(mini);
 useEffect(()=>{
  let link='',gone=false;
  void read?.(id).then(bytes=>{if(bytes&&!gone){link=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));show(link)}});
  return ()=>{gone=true;if(link)URL.revokeObjectURL(link)};
 // eslint-disable-next-line react-hooks/exhaustive-deps -- la fonction change à chaque affichage, l'image non
 },[id]);
 return <Picture src={src} alt={alt}/>;
}
export function PhotoSheet({id}:{id:string}){
 const {photos,show,busy}=useWork(),{can}=useRole(),[sure,ask]=useState(false),[error,warn]=useState(''),p=useShown().find(one=>one.id===id);
 if(!p||!photos)return <Sheet title="Photo indisponible">Ferme cette fenêtre et actualise les données.</Sheet>;
 const back=()=>show({type:'detail',id:p.visit}),waits=p.mini!==undefined;
 async function erase(){
  if(waits)await photos!.drop(id);
  else{const problem=await photos!.remove(id);if(problem){warn(problem);return}}
  back();
 }
 return <Sheet title={'Photo '+moments[p.when].toLowerCase()} back={back} wide>
  <figure className="photo-full" data-help="photo.open">{p.mini!==undefined?<Local id={id} mini={p.mini} alt={describe(p)}/>:<Picture src={photoPath(id)} alt={describe(p)}/>}<figcaption>{taken(p)}</figcaption></figure>
  {p.got&&<p className="hint" data-help="photo.proof">{'Reçue par Arwetowa le '+markDay(p.got)+' à '+parisTime(p.got)+'.'}{p.spot&&<><br/>{'Lieu de l’ajout\u00a0: '+spotText(p.spot)+'. '}<a href={spotMap(p.spot)} target="_blank" rel="noopener noreferrer">Voir sur la carte</a></>}</p>}
  {waits&&(p.problem?<p className="warning">{p.problem}</p>:<p className="info" role="status"><CloudUpload/>Pas encore envoyée. Elle est gardée sur cet appareil, et part toute seule avec du réseau.</p>)}
  {error&&<p className="errorblock" role="alert">{error}</p>}
  {p.problem&&<button className="btn primary full" data-help="photo.retry" onClick={()=>photos.retry(id)}><CloudUpload/>Réessayer l’envoi</button>}
  {!can('visit')?null:sure?<div className="unsaved" role="alert" data-help="photo.remove"><strong>Effacer cette photo pour de bon&nbsp;?</strong><div className="tools split"><button className="btn outline" onClick={()=>ask(false)}>Garder</button><button className="btn delete" disabled={busy} onClick={erase}>Effacer</button></div></div>
   :<button className="btn outline full" data-help="photo.remove" onClick={()=>ask(true)}><Trash2/>Effacer cette photo</button>}
 </Sheet>
}
// Noter le lieu des photos : un choix de l'entreprise, éteint au départ. Son équipe doit le savoir avant.
export function SpotForm(){
 const {company,saveCompany,show,busy}=useWork(),{crew}=useRole(),[on,set]=useState(company.spots),[error,warn]=useState('');
 async function submit(e:FormEvent){e.preventDefault();const problem=await saveCompany({...company,spots:on},on?'Lieu noté sur les prochaines photos':'Lieu éteint');warn(problem);if(!problem)show(null)}
 return <Sheet title="Lieu des photos"><form className="form" onSubmit={submit}>
  <p>En cas de désaccord, le lieu montre que la photo vient bien du chantier.</p>
  <label className="check" data-help="spots.on"><input type="checkbox" checked={on} onChange={e=>set(e.target.checked)}/>Noter le lieu de l’appareil quand une photo est ajoutée</label>
  <ul className="plain-list"><li>À cent mètres près, et jamais en dehors d’une photo.</li><li>Il s’efface tout seul au bout d’un an.</li><li>Chaque téléphone demande d’abord l’accord de la personne.</li></ul>
  {crew&&<p className="warning">Préviens d’abord ton équipe, par écrit&nbsp;: dis-lui ce qui est noté, pourquoi, et combien de temps. La loi le demande.</p>}
  {error&&<p className="errorblock" role="alert">{error}</p>}<button className="btn primary full" data-help="rate.save" disabled={busy}><Check/>Enregistrer</button></form></Sheet>
}
// Une photo qui attend, dans « En attente du réseau ».
export function WaitingPhoto({shot}:{shot:Shot}){
 const {photos,rows,getPerson,busy,online}=useWork(),v=rows.visits.find(v=>v.id===shot.visit),who=v&&getPerson(v.clientId)?.name;
 return <section className="outbox-line" data-help="outbox.line">
  <div className="photo-line"><Picture src={shot.mini} alt=""/><div className="grow"><h3>{'Photo '+moments[shot.when].toLowerCase()}</h3><p className="hint">{[v?.label??'Travail effacé',who].filter(Boolean).join(' · ')}</p></div></div>
  {shot.problem?<p className="warning">{shot.problem}</p>:<p>{online?'Part dans un instant.':'Partira au retour du réseau.'}</p>}
  <div className="tools">
   {shot.problem&&<button className="btn primary" data-help="photo.retry" disabled={busy||!online} onClick={()=>photos!.retry(shot.id)}><CloudUpload/>Réessayer l’envoi</button>}
   <button className="link minor" data-help="photo.drop" disabled={busy} onClick={()=>void photos!.drop(shot.id)}><Trash2 size={16}/>Abandonner cette photo</button>
  </div>
 </section>
}
// Dans le rapport imprimé, avant et après côte à côte. « ready » compte les images arrivées : une impression trop tôt aurait des cases vides.
export const PhotoPages=({album,ready}:{album:ReturnType<typeof albumOf<Photo>>;ready:()=>void})=><div className="photo-pages">{album.map(({when,list})=><section key={when}><h3>{moments[when]}</h3>{list.map(p=>
 // eslint-disable-next-line @next/next/no-img-element -- l'image demande la session, comme plus haut
 <img key={p.id} src={photoPath(p.id)} alt={describe(p)} onLoad={ready} onError={ready}/>)}</section>)}</div>;
