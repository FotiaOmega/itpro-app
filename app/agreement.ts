// Ce que l'artisan accepte, d'un seul geste : les conditions de la bêta et le contrat de sous-traitance.
// Une ligne par version, la plus récente en dernier. Une ligne déjà acceptée par quelqu'un ne change plus.
//  version : la date des deux textes, affichée en haut de leur page ;
//  from : le jour où elle vaut pour un compte déjà ouvert, trente jours plus tard au moins ;
//  changes : ce qui change, pour l'écran qui redemande l'accord.
export type Version={version:string;from:string;changes:string};
export const versions:Version[]=[
  {version:'2026-12-30',from:'2026-12-30',changes:''}
];
export const current=versions[versions.length-1];

// Un accord donné, à l'heure du serveur.
export type Given={version:string;at:number};
export type Asked={missing:Version[];later:boolean};
// Les versions qu'il reste à accepter, ou rien. « later » : la première ne vaut pas encore, l'artisan peut répondre plus tard.
export function pending(given:Given[],day:string,list=versions):Asked|null{
  const missing=list.slice(list.findLastIndex(({version})=>given.some(one=>one.version===version))+1);
  return missing.length?{missing,later:day<missing[0].from}:null;
}
