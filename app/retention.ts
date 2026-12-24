import {daysApart} from './activity';
import {pretty,today} from './model';

// Suivi conservé par le serveur : clients supprimés et dernière sauvegarde.
// Aucune donnée personnelle : des identifiants aléatoires et des dates.
export type Marks={erased:string[];erasedAt:string;backupAt:string};
type Mark={kind:string;id:string;at:string};

export const backupDays=7;
export const isMark=(row:{kind:string})=>row.kind==='erased'||row.kind==='backup';
export function marksOf(rows:Mark[]):Marks{
  const erased=rows.filter(r=>r.kind==='erased');
  return {
    erased:erased.map(r=>r.id),
    erasedAt:erased.reduce((last,r)=>r.at>last?r.at:last,''),
    backupAt:rows.find(r=>r.kind==='backup')?.at??''
  };
}

export const markDay=(at:string)=>pretty(today(new Date(at)));
// Texte du rappel, vide quand la sauvegarde est à jour ou que le suivi n'est pas connu.
export function backupNotice(marks:Marks|null|undefined,filled:boolean,day:string){
  if(!marks)return '';
  if(marks.erasedAt>marks.backupAt)return 'Un client a été supprimé depuis la dernière sauvegarde.';
  if(!filled)return '';
  if(!marks.backupAt)return 'Aucune sauvegarde enregistrée.';
  const age=daysApart(day,today(new Date(marks.backupAt)));
  return age>=backupDays?'Dernière sauvegarde il y a '+age+' jours.':'';
}

export const excludedText=(count:number)=>count>1
  ?count+' fiches de clients supprimés sont écartées et ne seront pas recréées.'
  :'1 fiche d’un client supprimé est écartée et ne sera pas recréée.';
