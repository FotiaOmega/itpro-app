'use client';
import {useEffect} from 'react';

// L'application a démarré : elle dit elle-même ce qui ne va pas, et le message de « rescue.js » n'a plus lieu d'être.
export function Started(){
 useEffect(()=>{document.documentElement.dataset.started='';document.querySelector('.rescue')?.remove()},[]);
 return null;
}
// Recharge la page après avoir relu ses fichiers. Sans réseau, le navigateur ouvre la copie gardée sur l'appareil.
export const reopen=()=>{const again=()=>window.location.reload();if(window.reopen)window.reopen().catch(again);else again()};
declare global{interface Window{reopen?:()=>Promise<void>}}
