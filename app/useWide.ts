import {useSyncExternalStore} from 'react';

// Assez large pour deux colonnes : un ordinateur ou une tablette. « manager.css » a la même limite pour l'accueil.
const query='(min-width:741px)';
function watch(tell:()=>void){
 const list=matchMedia(query);list.addEventListener('change',tell);
 return ()=>list.removeEventListener('change',tell)
}
export const useWide=()=>useSyncExternalStore(watch,()=>matchMedia(query).matches,()=>false);
