import {fading,parentOf} from '../app/kinds';
import type { Entry,Quote,Visit } from '../app/model';

type Part={sql:string;params:(string|number|null)[]};
// Un compte fermé ne reçoit plus rien. La condition est dans chaque écriture : un autre appareil peut fermer le compte au même instant.
export const stillOpen='EXISTS (SELECT 1 FROM companies WHERE id=? AND closed IS NULL)';
// Le nom et le logo du profil, lus avec les fiches : le serveur les pose lui-même sur la facture qu'il émet.
export const nameplate="SELECT json_object('kind','nameplate','name',json_extract(payload,'$.name'),'logo',json_extract(payload,'$.logo')) AS payload FROM companies WHERE id=?1";
// Plusieurs petites lectures en une seule requête, chaque fiche une fois. Chacune suit un index (« by_kind » ou « by_account_client ») :
// réunies par des « OR », SQLite relirait toutes les fiches de l'entreprise. « ?1 » est toujours l'entreprise, « ?2 » la fiche demandée.
// D1 refuse plus de cinq SELECT réunis d'un seul tenant : ils vont donc par paquets.
export function gather(...parts:string[]){
 const reads=parts.map(where=>'SELECT payload FROM records WHERE owner=?1 AND '+where),packs:string[]=[];
 for(let i=0;i<reads.length;i+=4)packs.push('SELECT payload FROM ('+reads.slice(i,i+4).join(' UNION ')+')');
 return packs.join(' UNION ');
}
// La fin d'une série numérotée : le dernier règlement, ou la dernière facture.
export const lastOf=(kind:string)=>"kind='"+kind+"' AND revision=(SELECT MAX(revision) FROM records WHERE owner=?1 AND kind='"+kind+"')";
// Le travail en cours issu d'un devis. Un travail annulé libère le devis.
const job="SELECT 1 FROM records job WHERE job.owner=? AND job.kind='visit' AND job.id!=? AND json_extract(job.payload,'$.quote')=? AND json_extract(job.payload,'$.state')!='annule'";
// Un travail issu d'un devis : le devis est accepté et du même client. Tant que ce travail n'est pas annulé, il est le seul.
function fromQuote(owner:string,v:Visit):Part{
 if(!v.quote)return {sql:'',params:[]};
 const accepted=" AND EXISTS (SELECT 1 FROM records q WHERE q.owner=? AND q.id=? AND q.kind='quote' AND q.client=? AND json_extract(q.payload,'$.accepted')!=''",params=[owner,v.quote,v.clientId];
 return v.state==='annule'?{sql:accepted+')',params}
  :{sql:accepted+" AND json_extract(q.payload,'$.refused')='') AND NOT EXISTS ("+job+')',params:[...params,owner,v.id,v.quote]};
}
// Un devis garde son numéro. Une fois accepté, seul un abandon par le client peut encore être noté, quand aucun travail n'est en cours.
// Un devis envoyé avec une preuve doit donc être celui qui est gardé, à l'identique. Sans preuve, il ne remplace qu'un devis sans accord.
function sameQuote(owner:string,q:Quote,value:string):Part{
 const same:Part=q.proof?{sql:"json_remove(payload,'$.rev','$.refused')=json_remove(?,'$.rev','$.refused')",params:[value]}
  :{sql:"json_extract(payload,'$.accepted')=''",params:[]};
 return {sql:" AND json_extract(payload,'$.seq')=? AND "+same.sql+" AND (?='' OR NOT EXISTS ("+job+'))',
  params:[q.seq,...same.params,q.refused,owner,q.id,q.id]};
}
// Une fiche signée, facturée ou réglée ne change plus. Une facture annulée par avoir et de l'argent rendu la libèrent.
const free="(kind!='visit' OR (json_extract(payload,'$.signature')='' AND NOT EXISTS (SELECT 1 FROM records inv WHERE inv.owner=records.owner AND inv.client=records.id AND inv.kind='invoice' AND NOT EXISTS (SELECT 1 FROM records cr WHERE cr.owner=inv.owner AND cr.id='credit:'||inv.id))"+
 " AND COALESCE((SELECT SUM(json_extract(pay.payload,'$.amount')) FROM records pay WHERE pay.owner=records.owner AND pay.client=records.id AND pay.kind='payment'),0)=0))";
// Ce qui part avec sa fiche : les échanges d'un client, le matériel prévu d'un travail. Rien n'oblige à les garder.
const faded=fading.map(kind=>"'"+kind+"'").join();
// Les vérifications de relation et de version sont dans la même requête que l’écriture.
// « r » est la fiche reçue, « kept » celle que la base garde : un devis signé y gagne la preuve du serveur.
export function change(owner:string,r:Entry,remove:boolean,at=new Date().toISOString(),kept=r){
 const link=parentOf(r),client=link?.id??null;
 // Un client supprimé perd toutes ses données. Son identifiant aléatoire et la date restent :
 // la clé primaire empêche ensuite une ancienne sauvegarde de recréer sa fiche ou ses dossiers.
 if(remove&&r.kind==='person')return {
  sql:"UPDATE records SET kind='erased',client=NULL,revision=revision+1,payload=? WHERE "+stillOpen+" AND owner=? AND id=? AND kind='person' AND revision=? AND NOT EXISTS (SELECT 1 FROM records child WHERE child.owner=? AND child.client=? AND child.kind NOT IN ("+faded+'))',
  params:[JSON.stringify({kind:'erased',id:r.id,at}),owner,owner,r.id,r.rev,owner,r.id]
 };
 if(remove)return {
  sql:"DELETE FROM records WHERE "+stillOpen+" AND owner=? AND id=? AND kind=? AND revision=? AND NOT EXISTS (SELECT 1 FROM records child WHERE child.owner=? AND child.client=? AND child.kind NOT IN ("+faded+")) AND (kind!='visit' OR json_extract(payload,'$.signature')='') AND (kind!='quote' OR json_extract(payload,'$.accepted')='')",
  params:[owner,owner,r.id,r.kind,r.rev,owner,r.id]
 };
 const value=JSON.stringify({...kept,rev:r.rev+1});
 // Le compte est ouvert, et la fiche dont celle-ci dépend est dans cette entreprise : son client, son article, son véhicule.
 const parent=stillOpen+" AND (? IS NULL OR EXISTS (SELECT 1 FROM records p WHERE p.owner=? AND p.id=? AND p.kind=?))",family=[owner,client,owner,client,link?.kind??'person'];
 const origin=r.kind==='visit'?fromQuote(owner,r):r.kind==='quote'&&r.rev?sameQuote(owner,r,value):{sql:'',params:[]};
 // La base donne le numéro d'un nouveau devis pendant qu'elle l'écrit. Un devis restauré garde le sien s'il est libre.
 // Un devis déjà signé ne change pas de numéro : il est refusé si le sien est pris.
 // Le numéro ne passe jamais par un paramètre écrit dans le JSON : SQLite le noterait « 12.0 » et la fiche figée ne se reconnaîtrait plus.
 if(r.rev===0&&r.kind==='quote'){
  const taken="EXISTS (SELECT 1 FROM records q WHERE q.owner=? AND q.kind='quote' AND json_extract(q.payload,'$.seq')=?)";
  return {
   sql:"INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'quote',?,1,CASE WHEN ?=0 OR "+taken+
    " THEN json_set(?,'$.seq',(SELECT COALESCE(MAX(json_extract(q.payload,'$.seq')),0)+1 FROM records q WHERE q.owner=? AND q.kind='quote')) ELSE ? END WHERE "+parent+
    " AND (?='' OR NOT "+taken+') ON CONFLICT(owner,id) DO NOTHING RETURNING payload',
   params:[owner,r.id,client,r.seq,owner,r.seq,value,owner,value,...family,r.accepted,owner,r.seq]
  };
 }
 if(r.rev===0)return {
  sql:'INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,?,?,1,? WHERE '+parent+origin.sql+' ON CONFLICT(owner,id) DO NOTHING',
  params:[owner,r.id,r.kind,client,value,...family,...origin.params]
 };
 // Le devis d'origine d'un travail ne change pas après coup.
 return {
  sql:'UPDATE records SET payload=?,client=?,revision=revision+1 WHERE owner=? AND id=? AND kind=? AND revision=? AND '+parent+origin.sql+
   " AND (kind!='visit' OR json_extract(payload,'$.quote') IS ?) AND "+free,
  params:[value,client,owner,r.id,r.kind,r.rev,...family,...origin.params,r.kind==='visit'?r.quote??null:null]
 };
}

// Les photos d'un travail partent avec lui : la nuit efface ensuite leurs images.
// Un brouillon de facture porte le nom et l'adresse du client. Il part avec son travail, et avec son client si le travail en a changé.
// À lancer juste après l'effacement, dans la même transaction. Un effacement refusé laisse la fiche, donc le brouillon et les photos.
export function sweep(owner:string,r:Entry):Part[]{
 const gone=(kind:string)=>" AND kind='"+kind+"' AND NOT EXISTS (SELECT 1 FROM records main WHERE main.owner=? AND main.id=? AND main.kind=?)",rest=[owner,r.id,r.kind];
 const children:Part={sql:'DELETE FROM records WHERE owner=? AND client=? AND kind IN ('+faded+") AND NOT EXISTS (SELECT 1 FROM records main WHERE main.owner=? AND main.id=? AND main.kind=?)",params:[owner,r.id,...rest]};
 return r.kind==='visit'?[children,{sql:'DELETE FROM records WHERE owner=? AND id=?'+gone('billDraft'),params:[owner,'draft:'+r.id,...rest]},
   {sql:"DELETE FROM records WHERE owner=? AND json_extract(payload,'$.visit')=?"+gone('photo'),params:[owner,r.id,...rest]}]
  :r.kind==='person'?[children,
   {sql:"DELETE FROM records WHERE owner=? AND json_extract(payload,'$.clientId')=?"+gone('billDraft'),params:[owner,r.id,...rest]}]:[];
}

// Une seule ligne par espace : la date du dernier fichier de sauvegarde téléchargé.
export function markBackup(owner:string,at:string){
 return {
  sql:"INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,'backup','backup',NULL,1,? WHERE "+stillOpen+" ON CONFLICT(owner,id) DO UPDATE SET revision=records.revision+1,payload=excluded.payload WHERE records.kind='backup'",
  params:[owner,JSON.stringify({kind:'backup',id:'backup',at}),owner]
 };
}
