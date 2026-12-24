import type {Entry} from './model';

// Accès client dont le site n’a pas confirmé la dernière mise à jour ou la coupure.
export type PortalAlert={id:string,closing:boolean};

export function afterAccess(list:PortalAlert[],id:string,state:{pending:boolean,closing:boolean}|null):PortalAlert[]{
 const others=list.filter(a=>a.id!==id);
 return state&&(state.pending||state.closing)?[...others,{id,closing:state.closing}]:others;
}

// Une visite enregistrée republie tout le dossier : elle lève un retard, jamais une coupure en attente.
export function afterSave(list:PortalAlert[],row:Entry,remove:boolean,pending:boolean):PortalAlert[]{
 if(row.kind==='person')return remove?afterAccess(list,row.id,null):list;
 if(row.kind!=='visit'||list.some(a=>a.id===row.clientId&&a.closing))return list;
 return afterAccess(list,row.clientId,{pending,closing:false});
}
