import {fading,isKind,kindOf,parentOf} from '../app/kinds';
import {seqMost,type Entry,type Quote,type Visit} from '../app/model';

type Part={sql:string;params:(string|number|null)[]};
// Un compte fermé ne reçoit plus rien. La condition est dans chaque écriture : un autre appareil peut fermer le compte au même instant.
export const stillOpen='EXISTS (SELECT 1 FROM companies WHERE id=? AND closed IS NULL)';
// Le nom et le logo du profil, lus avec les fiches : le serveur les pose lui-même sur la facture qu'il émet.
export const nameplate="SELECT json_object('kind','nameplate','name',json_extract(payload,'$.name'),'logo',json_extract(payload,'$.logo')) AS payload FROM companies WHERE id=?1";
// Plusieurs petites lectures en une seule requête, chaque fiche une fois. Chacune suit un index (« by_kind » ou « by_account_client ») :
// réunies par des « OR », SQLite relirait toutes les fiches de l'entreprise. « ?1 » est toujours l'entreprise, « ?2 » la fiche demandée.
// D1 refuse plus de cinq SELECT réunis d'un seul tenant : ils vont donc par paquets.
// Le client d'un travail ou d'un devis (?2) : ce que sa fiche impose à une facture se relit au moment d'émettre.
export const theClient="id=(SELECT json_extract(payload,'$.clientId') FROM records WHERE owner=?1 AND id=?2)";
export function gather(...parts:string[]){
 const reads=parts.map(where=>'SELECT payload FROM records WHERE owner=?1 AND '+where),packs:string[]=[];
 for(let i=0;i<reads.length;i+=4)packs.push('SELECT payload FROM ('+reads.slice(i,i+4).join(' UNION ')+')');
 return packs.join(' UNION ');
}
// La fin d'une série numérotée : le dernier règlement, ou la dernière facture.
export const lastOf=(kind:string)=>"kind='"+kind+"' AND revision=(SELECT MAX(revision) FROM records WHERE owner=?1 AND kind='"+kind+"')";
// Ce que pèsent les fichiers d'une entreprise : ses photos et ses documents.
export const weight="(SELECT COALESCE(SUM(json_extract(f.payload,'$.size')),0) FROM records f WHERE f.owner=? AND f.kind IN ('photo','doc'))";
// Le travail en cours issu d'un devis. Un travail annulé libère le devis.
const job="SELECT 1 FROM records job WHERE job.owner=? AND job.kind='visit' AND job.id!=? AND json_extract(job.payload,'$.quote')=? AND json_extract(job.payload,'$.state')!='annule'";
// Un travail issu d'un devis : le devis est accepté et du même client. Tant que ce travail n'est pas annulé, il est le seul.
function fromQuote(owner:string,v:Visit):Part{
 if(!v.quote)return {sql:'',params:[]};
 const accepted=" AND EXISTS (SELECT 1 FROM records q WHERE q.owner=? AND q.id=? AND q.kind='quote' AND q.client=? AND json_extract(q.payload,'$.job') IS NULL AND json_extract(q.payload,'$.accepted')!=''",params=[owner,v.quote,v.clientId];
 return v.state==='annule'?{sql:accepted+')',params}
  :{sql:accepted+" AND json_extract(q.payload,'$.refused')='') AND NOT EXISTS ("+job+')',params:[...params,owner,v.id,v.quote]};
}
// Un devis garde son numéro. Une fois accepté, seul un abandon par le client peut encore être noté, quand aucun travail n'est en cours.
// Un devis envoyé avec une preuve doit donc être celui qui est gardé, à l'identique. Sans preuve, il ne remplace qu'un devis sans accord.
// Les cases se comparent une par une : la preuve s'écrit après les autres, et leur ordre change d'un appareil à l'autre.
function sameQuote(owner:string,q:Quote,value:string):Part{
 const same:Part=q.proof?{sql:"(SELECT COUNT(*) FROM json_each(payload))=(SELECT COUNT(*) FROM json_each(?)) AND NOT EXISTS (SELECT 1 FROM json_each(payload) o LEFT JOIN json_each(?) n ON n.key=o.key WHERE o.key NOT IN ('rev','refused') AND (o.type IS NOT n.type OR o.value IS NOT n.value))",params:[value,value]}
  :{sql:"json_extract(payload,'$.accepted')=''",params:[]};
 return {sql:" AND json_extract(payload,'$.seq')=? AND "+same.sql+" AND (?='' OR NOT EXISTS ("+job+'))',
  params:[q.seq,...same.params,q.refused,owner,q.id,q.id]};
}
// Une fiche signée, facturée ou réglée ne change plus. Une facture annulée par avoir et de l'argent rendu la libèrent.
const open=(row:string)=>"(json_extract("+row+".payload,'$.signature')='' AND NOT EXISTS (SELECT 1 FROM records inv WHERE inv.owner="+row+".owner AND inv.client="+row+".id AND inv.kind='invoice' AND NOT EXISTS (SELECT 1 FROM records cr WHERE cr.owner=inv.owner AND cr.id='credit:'||inv.id))"+
 " AND COALESCE((SELECT SUM(json_extract(pay.payload,'$.amount')) FROM records pay WHERE pay.owner="+row+".owner AND pay.client="+row+".id AND pay.kind='payment'),0)=0)";
const free="(kind!='visit' OR "+open('records')+')';
// Des travaux en plus : le travail visé est à ce client. Pour les accepter, ou revenir dessus, il doit encore pouvoir changer de prix.
function onJob(owner:string,q:Quote,adds:number):Part{
 if(!q.job)return {sql:'',params:[]};
 return {sql:" AND EXISTS (SELECT 1 FROM records v WHERE v.owner=? AND v.id=? AND v.kind='visit' AND v.client=?"+(q.rev&&q.accepted?" AND json_extract(v.payload,'$.state')!='annule' AND "+open('v')+" AND json_extract(v.payload,'$.price')+?<=99999999":'')+')',params:[owner,q.job,q.clientId,...(q.rev&&q.accepted?[adds]:[])]};
}
// Le prix du travail suit, dans la même suite d'écritures : à lancer juste après le devis, et seulement s'il a changé. « adds » : ce qui s'ajoute, ou s'enlève.
export const raise=(owner:string,job:string,adds:number):Part=>({sql:"UPDATE records SET payload=json_set(payload,'$.price',MAX(0,json_extract(payload,'$.price')+CAST(? AS INTEGER)),'$.rev',revision+1),revision=revision+1 WHERE changes()>0 AND owner=? AND id=? AND kind='visit' RETURNING payload",params:[String(adds),owner,job]});
// Ce qui part avec sa fiche : les échanges d'un client, le matériel prévu d'un travail. Rien n'oblige à les garder.
const faded=fading.map(kind=>"'"+kind+"'").join();
// Une personne qui ne voit que ses travaux n'écrit que dans ceux-là. « who » : son compte. « keep » : les cases que la base garde, quoi qu'elle envoie (« app/scope.ts »).
export type Reach={who:string;own:boolean;keep:string[]};
const hers=(where:string)=>" AND EXISTS (SELECT 1 FROM records job,json_each(job.payload,'$.who') w WHERE job.owner=? AND job."+where+"=? AND job.kind='visit' AND w.value=?)";
function reached(owner:string,r:Entry,{who,own}:Reach):Part{
 if(!own)return {sql:'',params:[]};
 if((r.kind==='visit'||r.kind==='task')&&r.rev)return {sql:" AND EXISTS (SELECT 1 FROM json_each(payload,'$.who') w WHERE w.value=?)",params:[who]};
 // Un client se corrige par qui travaille chez lui. Une dépense ne lui est pas montrée.
 if(r.kind==='person'&&r.rev)return {sql:hers('client'),params:[owner,r.id,who]};
 if(r.kind==='expense'&&r.rev)return {sql:' AND 0',params:[]};
 const row=r as unknown as Record<string,unknown>,parts:Part[]=[];
 for(const [name,to] of isKind(r.kind)?Object.entries(kindOf(r.kind).fields).flatMap(([name,f])=>f.to==='visit'||f.to==='person'?[[name,f.to]]:[]):[['clientId','person']]){
  const id=row[name];
  if(typeof id==='string'&&id)parts.push({sql:hers(to==='visit'?'id':'client'),params:[owner,id,who]});
 }
 // Sa ligne, et une absence seulement tant que le bureau n'a pas répondu.
 if(r.rev&&(r.kind==='stint'||r.kind==='leave'))parts.push({sql:" AND json_extract(payload,'$.who')=?"+(r.kind==='leave'?" AND json_extract(payload,'$.state')='demande'":''),params:[who]});
 return {sql:parts.map(p=>p.sql).join(''),params:parts.flatMap(p=>p.params)};
}
// Une demande de client ne se réécrit pas : seule la case « traitée » change. Les autres sont comparées à celles que la base garde.
// « keep » : ce que cette personne ne voit pas, et que la base remet elle-même.
function settled(r:Entry,value:string,keep:string[]=[]):Part{
 const {settles}=isKind(r.kind)?kindOf(r.kind):{settles:undefined};
 if(!settles)return {sql:'',params:[]};
 const aside=['rev',...settles,...keep].map(name=>",'$."+name+"'").join('');
 return {sql:' AND json_remove(payload'+aside+')=json_remove(?'+aside+')',params:[value]};
}
const everywhere:Reach={who:'',own:false,keep:[]};
// Les vérifications de relation et de version sont dans la même requête que l’écriture.
// « r » est la fiche reçue, « kept » celle que la base garde : un devis signé y gagne la preuve du serveur.
// « adds » : ce qu'un ajout accepté change au prix de son travail (« raise »).
export function change(owner:string,r:Entry,remove:boolean,at=new Date().toISOString(),kept=r,reach=everywhere,adds=0){
 const link=parentOf(r),client=link?.id??null,near=reached(owner,r,reach);
 // Effacer suit la même règle qu'écrire : ce qui n'est pas confié à cette personne ne part pas non plus.
 // Un client supprimé perd toutes ses données. Son identifiant aléatoire et la date restent :
 // la clé primaire empêche ensuite une ancienne sauvegarde de recréer sa fiche ou ses dossiers.
 if(remove&&r.kind==='person')return {
  sql:"UPDATE records SET kind='erased',client=NULL,revision=revision+1,payload=? WHERE "+stillOpen+" AND owner=? AND id=? AND kind='person' AND revision=? AND NOT EXISTS (SELECT 1 FROM records child WHERE child.owner=? AND child.client=? AND child.kind NOT IN ("+faded+'))'+near.sql,
  params:[JSON.stringify({kind:'erased',id:r.id,at}),owner,owner,r.id,r.rev,owner,r.id,...near.params]
 };
 if(remove)return {
  sql:"DELETE FROM records WHERE "+stillOpen+" AND owner=? AND id=? AND kind=? AND revision=? AND NOT EXISTS (SELECT 1 FROM records child WHERE child.owner=? AND child.client=? AND child.kind NOT IN ("+faded+")) AND (kind!='visit' OR json_extract(payload,'$.signature')='' AND NOT EXISTS (SELECT 1 FROM records x WHERE x.owner=records.owner AND x.kind='quote' AND json_extract(x.payload,'$.job')=records.id AND json_extract(x.payload,'$.accepted')!='')) AND (kind!='quote' OR json_extract(payload,'$.accepted')='') AND (kind NOT IN ('review','online') OR json_extract(payload,'$.restored')!='')"+near.sql,
  params:[owner,owner,r.id,r.kind,r.rev,owner,r.id,...near.params]
 };
 const value=JSON.stringify({...kept,rev:r.rev+1});
 // Le compte est ouvert, et la fiche dont celle-ci dépend est dans cette entreprise : son client, son article, son véhicule.
 const parent=stillOpen+" AND (? IS NULL OR EXISTS (SELECT 1 FROM records p WHERE p.owner=? AND p.id=? AND p.kind=?))",family=[owner,client,owner,client,link?.kind??'person'];
 const added=r.kind==='quote'?onJob(owner,r,adds):{sql:'',params:[]},same0=r.kind==='quote'&&r.rev?sameQuote(owner,r,value):{sql:'',params:[]};
 const origin=r.kind==='visit'?fromQuote(owner,r):{sql:same0.sql+added.sql,params:[...same0.params,...added.params]};
 // La base donne le numéro d'un nouveau devis pendant qu'elle l'écrit. Un devis restauré garde le sien s'il est libre.
 // Un devis déjà signé ne change pas de numéro : il est refusé si le sien est pris, ou démesuré.
 // Le numéro ne passe jamais par un paramètre écrit dans le JSON : SQLite le noterait « 12.0 » et la fiche figée ne se reconnaîtrait plus.
 if(r.rev===0&&r.kind==='quote'){
  const taken="EXISTS (SELECT 1 FROM records q WHERE q.owner=? AND q.kind='quote' AND json_extract(q.payload,'$.seq')=?)",given=r.seq>seqMost?0:r.seq;
  return {
   sql:"INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'quote',?,1,CASE WHEN ?=0 OR "+taken+
    " THEN json_set(?,'$.seq',(SELECT COALESCE(MAX(json_extract(q.payload,'$.seq')),0)+1 FROM records q WHERE q.owner=? AND q.kind='quote')) ELSE ? END WHERE "+parent+origin.sql+
    " AND (?='' OR ?>0 AND NOT "+taken+') ON CONFLICT(owner,id) DO NOTHING RETURNING payload',
   params:[owner,r.id,client,given,owner,given,value,owner,value,...family,...origin.params,r.accepted,given,owner,given]
  };
 }
 if(r.rev===0)return {
  sql:'INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,?,?,1,? WHERE '+parent+origin.sql+near.sql+' ON CONFLICT(owner,id) DO NOTHING',
  params:[owner,r.id,r.kind,client,value,...family,...origin.params,...near.params]
 };
 // Une case que cette personne ne voit pas garde sa valeur, copiée par la base elle-même. La fiche relue dit ce qui est vraiment enregistré.
 const {keep}=reach,same=settled(r,value,keep),safe=keep.length?'json_set(?'+keep.map(name=>",'$."+name+"',json(COALESCE(payload->'$."+name+"','"+(name==='who'?'[]':'0')+"'))").join('')+')':'?';
 // Le devis d'origine d'un travail ne change pas après coup.
 return {
  sql:'UPDATE records SET payload='+safe+',client=?,revision=revision+1 WHERE owner=? AND id=? AND kind=? AND revision=? AND '+parent+origin.sql+
   " AND (kind!='visit' OR json_extract(payload,'$.quote') IS ?) AND "+free+same.sql+near.sql+(keep.length?' RETURNING payload':''),
  params:[value,client,owner,r.id,r.kind,r.rev,...family,...origin.params,r.kind==='visit'?r.quote??null:null,...same.params,...near.params]
 };
}

// Qui a changé quoi, écrit avant le changement : la base compare elle-même l'ancienne fiche et la nouvelle, case par case, sans garder aucune valeur.
// « undone » retire la ligne si le changement est ensuite refusé. À lancer juste après lui.
// « keep » : les cases que cette personne ne change pas, quoi qu'elle envoie.
export function noted(owner:string,r:Entry,remove:boolean,value:Entry,who:string,at:number,keep:string[]=[]):{before:Part;undone:Part}{
 const id=crypto.randomUUID(),head='INSERT INTO changes (id,company,record,account,at,what) ',undone:Part={sql:'DELETE FROM changes WHERE id=? AND changes()=0',params:[id]};
 if(remove||!r.rev)return {undone,before:{sql:head+'VALUES (?,?,?,?,?,?)',params:[id,owner,r.id,who,at,remove?'-':'+']}};
 return {undone,before:{sql:head+"SELECT ?,?,?,?,?,COALESCE((SELECT group_concat(n.key) FROM json_each(?) n LEFT JOIN json_each(r.payload) o ON o.key=n.key WHERE n.key!='rev' AND n.key NOT IN (SELECT value FROM json_each(?)) AND n.value IS NOT o.value),'') FROM records r WHERE r.owner=? AND r.id=? AND r.revision=?",
  params:[id,owner,r.id,who,at,JSON.stringify(value),JSON.stringify(keep),owner,r.id,r.rev]}};
}

// Les photos d'un travail partent avec lui : la nuit efface ensuite leurs images.
// Un brouillon de facture porte le nom et l'adresse du client. Il part avec son travail, et avec son client si le travail en a changé.
// À lancer juste après l'effacement, dans la même transaction. Un effacement refusé laisse la fiche, donc le brouillon et les photos.
export function sweep(owner:string,r:Entry):Part[]{
 const gone=(kind:string)=>" AND kind='"+kind+"' AND NOT EXISTS (SELECT 1 FROM records main WHERE main.owner=? AND main.id=? AND main.kind=?)",rest=[owner,r.id,r.kind];
 const children:Part={sql:'DELETE FROM records WHERE owner=? AND client=? AND kind IN ('+faded+") AND NOT EXISTS (SELECT 1 FROM records main WHERE main.owner=? AND main.id=? AND main.kind=?)",params:[owner,r.id,...rest]};
 // L'étiquette d'un matériel effacé ne mène plus à rien.
 if(r.kind==='device')return [{sql:'DELETE FROM passes WHERE company=? AND target=? AND NOT EXISTS (SELECT 1 FROM records main WHERE main.owner=? AND main.id=? AND main.kind=?)',params:[owner,r.id,...rest]}];
 return r.kind==='visit'?[children,{sql:'DELETE FROM records WHERE owner=? AND id=?'+gone('billDraft'),params:[owner,'draft:'+r.id,...rest]},
   {sql:"DELETE FROM records WHERE owner=? AND json_extract(payload,'$.visit')=?"+gone('photo'),params:[owner,r.id,...rest]},
   // Le lien qui invitait à donner un avis sur ce travail.
   {sql:'DELETE FROM passes WHERE company=? AND target=? AND NOT EXISTS (SELECT 1 FROM records main WHERE main.owner=? AND main.id=? AND main.kind=?)',params:[owner,r.id,...rest]}]
  // Un client effacé perd aussi son accès : ses liens et ses navigateurs reconnus.
  :r.kind==='person'?[children,...['passes','guests'].map(table=>({sql:'DELETE FROM '+table+' WHERE company=? AND '+(table==='passes'?'target':'client')+'=? AND NOT EXISTS (SELECT 1 FROM records main WHERE main.owner=? AND main.id=? AND main.kind=?)',params:[owner,r.id,...rest]})),
   // Les photos jointes à ses demandes, une fois ces demandes parties.
   {sql:"DELETE FROM records WHERE owner=? AND kind='photo' AND json_extract(payload,'$.when')='need' AND NOT EXISTS (SELECT 1 FROM records a WHERE a.owner=records.owner AND a.id=json_extract(records.payload,'$.visit'))",params:[owner]},
   {sql:"DELETE FROM records WHERE owner=? AND json_extract(payload,'$.clientId')=?"+gone('billDraft'),params:[owner,r.id,...rest]}]:[];
}

// Une seule ligne par espace : la date du dernier fichier de sauvegarde téléchargé.
export function markBackup(owner:string,at:string){
 return {
  sql:"INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,'backup','backup',NULL,1,? WHERE "+stillOpen+" ON CONFLICT(owner,id) DO UPDATE SET revision=records.revision+1,payload=excluded.payload WHERE records.kind='backup'",
  params:[owner,JSON.stringify({kind:'backup',id:'backup',at}),owner]
 };
}
