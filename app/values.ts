import {isKind,titleOf,type Extra} from './kinds';
import {euros,pretty,type Store} from './model';
import type {Field,Item} from './shapes';

// Ce qu'une case contient, écrit pour être lu.
export function shown(field:Field,value:unknown,rows:Store):string{
 if(field.is==='money')return value?euros(Number(value)):'';
 if(field.is==='number')return value?String(value).replace('.',',')+(field.unit?'\u00a0'+field.unit:''):'';
 if(field.is==='check')return value?'Oui':'';
 if(field.is==='date')return value?pretty(String(value)):'';
 if(field.options)return field.options[String(value)]??'';
 if(field.is==='lines')return (value as Item[]).map(l=>String(l.qty).replace('.',',')+' × '+l.label+(field.priced&&l.price?' à '+euros(l.price):'')).join('\n');
 if(Array.isArray(value))return value.length?String(value.length):'';
 if(field.is==='link')return nameIn(rows,field.to!,String(value));
 return String(value??'');
}
export function nameIn(rows:Store,kind:string,id:string):string{
 if(!id)return '';
 if(kind==='person')return rows.people.find(p=>p.id===id)?.name??'Client effacé';
 if(kind==='visit')return rows.visits.find(v=>v.id===id)?.label??'Fiche effacée';
 if(kind==='device')return rows.devices.find(d=>d.id===id)?.label??'Fiche effacée';
 const found=isKind(kind)&&(rows.more[kind] as Extra[]).find(r=>r.id===id);
 return found?titleOf(found):'Fiche effacée';
}
