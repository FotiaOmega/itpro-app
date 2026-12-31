// La fiche désignée par une étiquette, le temps de passer de sa page à l'application. Rien d'autre qu'un identifiant, et il ne sert qu'une fois.
const key='arwetowa-etiquette';
export function keepScan(id:string){try{sessionStorage.setItem(key,id)}catch{/* Sans mémoire de session, l'application s'ouvre sur l'accueil. */}}
export function takeScan(){try{const id=sessionStorage.getItem(key)??'';sessionStorage.removeItem(key);return id}catch{return ''}}
// Le secret d'une étiquette, dans ce que l'appareil photo a lu. Vide : c'est un autre code, comme un numéro de série.
export const tagIn=(code:string)=>/\/materiel#([A-Za-z0-9_-]{32})$/.exec(code)?.[1]??'';
