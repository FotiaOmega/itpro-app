'use client';
import {useEffect} from 'react';
import {MapPin,Navigation} from 'lucide-react';
import {canLeave} from './arrival';
import type {Visit} from './model';
import {sharing,useSharing,type Sharing} from './sharing';
import {useRole,useWork} from './ui';

// Le bouton du départ, sur l'accueil et sur la fiche du jour.
export function LeaveButton({v,plain=false}:{v:Visit;plain?:boolean}){
 const {day,show,busy}=useWork(),{can}=useRole();
 return can('visit')&&canLeave(v,day)&&<button className={'btn outline'+(plain?' compact':'')} data-help="arrival.open" disabled={busy} onClick={()=>show({type:'arrival',id:v.id})}><Navigation/>En route</button>
}
// Tant qu'une position part, l'écran le dit, sur toutes les pages, et l'arrête d'un geste.
export function SharingBar({known=null}:{known?:Sharing|null}){
 const {rows,act}=useWork(),state=useSharing()??known,v=rows.visits.find(x=>x.id===state?.visit),over=!!state&&v?.state!=='plan';
 useEffect(()=>{if(over)sharing.stop()},[over]);
 // La déconnexion ferme l'application : plus rien ne part.
 useEffect(()=>()=>sharing.stop(),[]);
 return state&&!state.problem&&!over&&<div className="sharing-bar" role="status" data-help="sharing.bar"><MapPin aria-hidden="true"/><span className="grow">{state.name+' voit ta position'}</span><button type="button" className="btn outline compact" data-help="sharing.stop" onClick={()=>{sharing.stop();void act('/api/arrival',{action:'hide',visit:state.visit},'')}}>Arrêter</button></div>
}
