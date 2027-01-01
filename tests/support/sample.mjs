import {kindIds,kindOf,newRow} from '../../app/kinds.ts';

// Une fiche simple remplie, comme l'artisan l'enverrait. « links » : l'identifiant des fiches dont elle dépend, par genre.
export const sample=(id,links,day)=>({...newRow(id),rev:1,...Object.fromEntries(Object.entries(kindOf(id).fields).filter(([,f])=>!f.silent||f.must).map(([name,f])=>[name,f.max===3?'68':f.is==='link'?links[f.to]??'':f.is==='date'?day:f.is==='time'?name==='end'?'10:30':'09:00':f.is==='money'?100:f.is==='number'?Math.max(f.min??1,1):f.is==='choice'?Object.keys(f.options)[0]:f.is==='check'?false:f.is==='lines'?[{item:links.item??'',label:'Essai',qty:2,price:0}]:f.is==='phone'?'06 00 00 00 01':f.is==='mail'?'a@exemple.fr':'Essai']))});
// Une fiche de chaque genre, chacune après celles dont elle dépend.
export function everyKind(links,day){
  const known={...links},rows={};
  for(const id of kindIds){rows[id]=sample(id,known,day);known[id]=rows[id].id}
  return rows;
}
