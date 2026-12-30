import {useSyncExternalStore} from 'react';
import {today} from './model';

// Le jour à Paris, tenu à jour tout seul : au retour dans l'application, puis chaque minute.
// Vide sur le serveur : la page qu'il prépare est la même pour tous, et ne connaît pas encore l'heure de l'appareil.
function watch(tell:()=>void){
 const timer=window.setInterval(tell,60_000);
 document.addEventListener('visibilitychange',tell);
 return ()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',tell)}
}
export const useToday=()=>useSyncExternalStore(watch,()=>today(),()=>'');
