'use client';
import {ScanText} from 'lucide-react';
import {useRole,useService,useWork} from './ui';

// Lire un ticket en photo (« ReadingView.tsx »). Sans ce service, le bouton n'existe pas.
export function ReadButton({vehicleId}:{vehicleId?:string}){
 const {show}=useWork(),open=useService('lecture'),{can}=useRole();
 return open&&(can('drive')||can('expense'))&&<button type="button" className="btn outline full" data-help="scan.open" onClick={()=>show({type:'scan',vehicleId})}><ScanText/>Lire un ticket en photo</button>
}
