import type { Entry } from '../app/model';

// Les vérifications de relation et de version sont dans la même requête que l’écriture.
export function change(owner:string,r:Entry,remove:boolean,at=new Date().toISOString()){
 const client='clientId' in r && r.clientId ? r.clientId : null;
 // Un client supprimé perd toutes ses données. Son identifiant aléatoire et la date restent :
 // la clé primaire empêche ensuite une ancienne sauvegarde de recréer sa fiche ou ses dossiers.
 if(remove&&r.kind==='person')return {
  sql:"UPDATE records SET kind='erased',client=NULL,revision=revision+1,payload=? WHERE owner=? AND id=? AND kind='person' AND revision=? AND NOT EXISTS (SELECT 1 FROM records child WHERE child.owner=? AND child.client=?)",
  params:[JSON.stringify({kind:'erased',id:r.id,at}),owner,r.id,r.rev,owner,r.id]
 };
 if(remove)return {
  sql:"DELETE FROM records WHERE owner=? AND id=? AND kind=? AND revision=? AND NOT EXISTS (SELECT 1 FROM records child WHERE child.owner=? AND child.client=?) AND (kind!='visit' OR (json_extract(payload,'$.paid')='' AND json_extract(payload,'$.signature')=''))",
  params:[owner,r.id,r.kind,r.rev,owner,r.id]
 };
 const value=JSON.stringify({...r,rev:r.rev+1});
 const parent='(? IS NULL OR EXISTS (SELECT 1 FROM records p WHERE p.owner=? AND p.id=? AND p.kind=\'person\'))';
 if(r.rev===0)return {
  sql:'INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,?,?,1,? WHERE '+parent+' ON CONFLICT(owner,id) DO NOTHING',
  params:[owner,r.id,r.kind,client,value,client,owner,client]
 };
 return {
  sql:'UPDATE records SET payload=?,client=?,revision=revision+1 WHERE owner=? AND id=? AND kind=? AND revision=? AND '+parent+
   " AND (kind!='visit' OR (json_extract(payload,'$.paid')='' AND json_extract(payload,'$.signature')='' AND NOT EXISTS (SELECT 1 FROM records inv WHERE inv.owner=records.owner AND inv.client=records.id AND inv.kind='invoice' AND NOT EXISTS (SELECT 1 FROM records cr WHERE cr.owner=inv.owner AND cr.id='credit:'||inv.id))) OR json_remove(payload,'$.rev','$.paid','$.method')=json_remove(?,'$.rev','$.paid','$.method'))",
  params:[value,client,owner,r.id,r.kind,r.rev,client,owner,client,value]
 };
}

// Une seule ligne par espace : la date du dernier fichier de sauvegarde téléchargé.
export function markBackup(owner:string,at:string){
 return {
  sql:"INSERT INTO records (owner,id,kind,client,revision,payload) VALUES (?,'backup','backup',NULL,1,?) ON CONFLICT(owner,id) DO UPDATE SET revision=records.revision+1,payload=excluded.payload WHERE records.kind='backup'",
  params:[owner,JSON.stringify({kind:'backup',id:'backup',at})]
 };
}
