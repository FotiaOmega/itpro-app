'use client';
import type {Visit} from './model';
import {applies} from './templates';
import {useWork} from './ui';

// Ce que l'artisan s'est demandé de vérifier, sur la fiche du travail et sur l'accueil, tant que ce travail n'est pas terminé.
export function Prechecks({v}:{v:Pick<Visit,'label'|'place'|'state'>}){
 const {rows}=useWork(),list=v.state==='plan'||v.state==='actif'?rows.more.precheck.filter(c=>applies(c,v)):[];
 return list.length>0&&<div className="info prechecks" role="status" data-help="precheck.note"><b>À vérifier</b><ul>{list.map(c=><li key={c.id}>{c.label}</li>)}</ul></div>
}
