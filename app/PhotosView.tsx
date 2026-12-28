'use client';
import {useState} from 'react';
import {Camera,Trash2} from 'lucide-react';
import {Sheet,useWork} from './ui';
import {albumOf,moments,perJob,photoPath,type Moment,type Photo} from './photos';
import {markDay} from './retention';
import {parisTime} from './paris';
import {shrinkPhoto} from './shrink';

const taken=(p:Photo)=>moments[p.when]+', le '+markDay(p.at)+' à '+parisTime(p.at);
// eslint-disable-next-line @next/next/no-img-element -- l'image demande la session : elle ne passe par aucun service d'optimisation
const Picture=({p,lazy=false}:{p:Photo;lazy?:boolean})=><img src={photoPath(p.id)} alt={'Photo '+taken(p).toLowerCase()} loading={lazy?'lazy':undefined}/>;

// Les photos d'un travail, avant et après. Le téléphone propose lui-même l'appareil photo ou une image déjà prise.
export function PhotoBox({visit}:{visit:string}){
 const {photos=[],addPhoto,show,busy}=useWork(),album=albumOf(photos,visit),full=album.reduce((n,{list})=>n+list.length,0)>=perJob;
 const [error,warn]=useState(''),[sending,wait]=useState('');
 // Une à la fois : la première qui échoue arrête l'envoi, et celles d'avant sont déjà gardées.
 async function pick(when:Moment,input:HTMLInputElement){
  const files=[...input.files??[]];input.value='';
  warn('');
  for(const [i,file] of files.entries()){
   wait(files.length>1?'Photo '+(i+1)+' sur '+files.length+'…':'Envoi de la photo…');
   let image='';
   try{image=await shrinkPhoto(file)}catch{warn('Cette image ne peut pas être lue. Choisis une photo JPEG, PNG ou WebP.');break}
   if(!await addPhoto(visit,when,image))break;
  }
  wait('');
 }
 return <section className="photo-box" data-help="photo.box">
  <h3>Photos</h3>
  {!full&&<div className="tools split">{(['before','after'] as const).map(when=><label key={when} className={'btn outline photo-pick'+(busy||sending?' off':'')} data-help={'photo.'+when}><Camera/>{'Photo '+moments[when].toLowerCase()}
   <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy||!!sending} onChange={e=>pick(when,e.currentTarget)}/></label>)}</div>}
  {full&&<p className="hint">{perJob+' photos au maximum. Efface celles qui ne servent pas pour en ajouter.'}</p>}
  {sending&&<p role="status">{sending}</p>}
  {error&&<p className="errorblock" role="alert">{error}</p>}
  {album.map(({when,list})=><div key={when}><h4>{moments[when]}</h4><div className="photo-grid">{list.map(p=><button key={p.id} type="button" data-help="photo.open" aria-label={'Voir la photo '+taken(p).toLowerCase()} onClick={()=>show({type:'photo',id:p.id})}><Picture p={p} lazy/></button>)}</div></div>)}
 </section>
}
export function PhotoSheet({id}:{id:string}){
 const {photos=[],show,removePhoto,busy}=useWork(),[sure,ask]=useState(false),p=photos.find(one=>one.id===id);
 if(!p)return <Sheet title="Photo indisponible">Ferme cette fenêtre et actualise les données.</Sheet>;
 const back=()=>show({type:'detail',id:p.visit});
 return <Sheet title={'Photo '+moments[p.when].toLowerCase()} back={back} wide>
  <figure className="photo-full" data-help="photo.open"><Picture p={p}/><figcaption>{taken(p)}</figcaption></figure>
  {sure?<div className="unsaved" role="alert" data-help="photo.remove"><strong>Effacer cette photo pour de bon&nbsp;?</strong><div className="tools split"><button className="btn outline" onClick={()=>ask(false)}>Garder</button><button className="btn delete" disabled={busy} onClick={async()=>{if(await removePhoto(id))back()}}>Effacer</button></div></div>
   :<button className="btn outline full" data-help="photo.remove" onClick={()=>ask(true)}><Trash2/>Effacer cette photo</button>}
 </Sheet>
}
// Dans le rapport imprimé, avant et après côte à côte.
export const PhotoPages=({album}:{album:ReturnType<typeof albumOf>})=><div className="photo-pages">{album.map(({when,list})=><section key={when}><h3>{moments[when]}</h3>{list.map(p=><Picture key={p.id} p={p}/>)}</section>)}</div>;
