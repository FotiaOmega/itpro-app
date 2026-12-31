import {confidential,type Row} from '../app/kinds';
import {fileName,files,maxFile,type FileType} from '../app/papers';
import {giga,lockOf,offers as usual,rightsOf,type Offers} from '../app/plans';
import {may,mayRead,mayWrite} from '../app/roles';
import {z} from '../app/zod';
import {stillOpen,weight} from '../db/queries';
import {guarded,moved,sameSpace,type Identity} from './gate';
import {cleanJpeg} from './jpeg';
import type {Account} from './login';
import type {Album} from './photo-service';
import {privacyHeaders} from './private-response';
import {closedAccount,error,fromApp,hasty,notAllowed,readBytes,reply,rushed,sameApp} from './requests';
import {stepped} from './version';
import {countVolume,filesPerDay} from './volume';

// Le fichier d'un document. Sa fiche s'écrit d'abord, comme les autres ; le fichier vient ensuite, une seule fois, et la base note alors sa taille et son empreinte.
// Il est dans R2 sous « entreprise/document-empreinte » : deux envois en même temps ne s'écrasent pas, et la nuit efface celui qu'aucune fiche ne nomme.
type Db=Pick<D1Database,'prepare'|'batch'>;
type Doc=Row<'doc'>;
export const docKey=(owner:string,{id,hash}:Pick<Doc,'id'|'hash'>)=>owner+'/'+id+'-'+hash;
const guid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const sentFile=z.object({id:z.string().regex(guid),hash:z.string().regex(/^[0-9a-f]{64}$/)}).strict();
const mimes:Record<string,FileType>={'application/pdf':'pdf','image/jpeg':'jpg','video/mp4':'mp4','video/quicktime':'mp4'};
const digest=async(bytes:Uint8Array<ArrayBuffer>)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
// Ce que contient vraiment le début du fichier. Le nom et le type annoncés ne prouvent rien.
const starts:Record<Exclude<FileType,'jpg'>,(head:string)=>boolean>={pdf:head=>head.includes('%PDF-'),mp4:head=>head.slice(4,8)==='ftyp'};

// Un technicien n'a que les documents de ses travaux, sauf les contrats et les factures. « ? » : vide pour qui voit tout, sinon son compte, deux fois.
const seenBy="(?='' OR json_extract(payload,'$.cat') NOT IN ("+confidential.map(cat=>"'"+cat+"'").join()+") AND EXISTS (SELECT 1 FROM records v,json_each(v.payload,'$.who') w WHERE v.owner=records.owner AND v.id=json_extract(records.payload,'$.visitId') AND v.kind='visit' AND w.value=?))";

// « bytes=0-1 », « bytes=500- » ou « bytes=-500 » : un iPhone lit une vidéo par morceaux, et n'en demande qu'un à la fois.
function pieceOf(asked:string|null,size:number){
  const found=/^bytes=(\d*)-(\d*)$/.exec(asked??'');
  if(!found||!found[1]&&!found[2])return null;
  const [,from,to]=found,offset=from?Number(from):Math.max(0,size-Number(to)),last=from&&to?Math.min(Number(to),size-1):size-1;
  return {offset,length:last-offset+1};
}
// Le fichier lui-même, jamais gardé dans un cache. Il s'affiche, mais rien de ce qu'il contient ne s'exécute dans l'application.
export async function fileReply(store:Pick<Album,'get'>,owner:string,doc:Doc,asked:string|null){
  if(!doc.type)return null;
  const headers=privacyHeaders(true),piece=pieceOf(asked,doc.size);
  headers.set('Accept-Ranges','bytes');
  if(piece&&piece.length<1){headers.set('Content-Range','bytes */'+doc.size);return new Response(null,{status:416,headers})}
  const found=await store.get(docKey(owner,doc),piece?{range:piece}:undefined);
  if(!found)return null;
  headers.set('Content-Type',files[doc.type].mime);
  headers.set('Content-Length',String(piece?.length??doc.size));
  headers.set('Content-Disposition',"inline; filename*=UTF-8''"+encodeURIComponent(fileName(doc)).replace(/['()*!]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase()));
  if(piece)headers.set('Content-Range','bytes '+piece.offset+'-'+(piece.offset+piece.length-1)+'/'+doc.size);
  return new Response(found.body,{status:piece?206:200,headers});
}

// Ce qui empêche un fichier d'entrer. Chaque porte a ses phrases : l'artisan est tutoyé, son client vouvoyé.
export type Trouble='type'|'long'|'heavy'|'pdf'|'jpg'|'mp4'|'broken'|'full'|'day'|'taken'|'gone';
const statuses:Record<Trouble,number>={type:415,long:411,heavy:413,pdf:422,jpg:422,mp4:422,broken:422,full:422,day:429,taken:409,gone:404};
const mine:Record<Trouble,string>={
  type:'Ce format n’est pas accepté. Choisis un PDF, une photo ou une vidéo.',long:'La taille du fichier manque. Réessaie.',heavy:'Ce fichier est trop lourd\u00a0: 10\u00a0Mo au plus pour un PDF, 40\u00a0Mo pour une vidéo.',
  pdf:'Ce fichier n’est pas un PDF lisible.',jpg:'Cette photo ne convient pas. Choisis une photo JPEG, PNG ou WebP.',mp4:'Cette vidéo ne convient pas. Choisis une vidéo MP4 ou MOV.',broken:'Ce fichier est arrivé abîmé. Réessaie.',
  full:'Ta place est pleine. Efface des fichiers qui ne servent plus, puis recommence.',day:'Tu as déposé trop de fichiers en une journée. Réessaie demain.',taken:'Ce document a déjà son fichier. Renouvelle-le pour en déposer un autre.',gone:'Ce document n’existe plus. Actualise les données.'};
const theirs:Record<Trouble,string>={...mine,
  type:'Ce format n’est pas accepté. Choisissez un PDF ou une photo.',long:'La taille du fichier manque. Réessayez.',heavy:'Ce fichier est trop lourd\u00a0: 10\u00a0Mo au plus.',
  jpg:'Cette photo ne convient pas. Choisissez une photo JPEG, PNG ou WebP.',broken:'Ce fichier est arrivé abîmé. Réessayez.',full:'Ce dépôt est complet. Prévenez votre artisan.',day:'Trop de fichiers sont arrivés aujourd’hui. Réessayez demain.',
  taken:'Ce fichier ne peut pas être déposé ici. Recommencez.',gone:'Rien n’a été enregistré. Actualisez la page, puis recommencez.'};
export const troubled=(trouble:Trouble,client=false)=>error((client?theirs:mine)[trouble],statuses[trouble]);
// Range un fichier pour ce document, puis l'écrit sur sa fiche. Rend la fiche à jour, ou ce qui l'a empêché. « most » : la place de l'entreprise, en octets. « who » : le compte à noter dans l'historique, vide quand il n'y en a pas.
export type Stored={row:Doc;was?:string;version?:string}|{trouble:Trouble};
export async function storeFile(request:Request,db:Db,store:Album,{owner,id,hash:announced,most,now,who='',from='nous',types=['pdf','jpg','mp4']}:{owner:string;id:string;hash:string;most:number;now:number;who?:string;from?:Doc['from'];types?:FileType[]}):Promise<Stored>{
  const type=mimes[(request.headers.get('content-type')??'').split(';')[0].trim().toLowerCase()],long=request.headers.get('content-length');
  if(!type||!types.includes(type))return {trouble:'type'};
  // Le rangement demande la taille avant de commencer. Un navigateur l'écrit toujours.
  if(long===null||!/^\d+$/.test(long)||!request.body)return {trouble:'long'};
  if(Number(long)>maxFile[type])return {trouble:'heavy'};
  const read=()=>db.prepare("SELECT (SELECT payload FROM records WHERE owner=? AND id=? AND kind='doc') AS doc,"+weight+' AS used').bind(owner,id,owner).first<{doc:string|null;used:number}>();
  const state=await read(),doc=state?.doc?JSON.parse(state.doc) as Doc:null;
  if(!doc)return {trouble:'gone'};
  let size=Number(long),hash=announced,image:Uint8Array<ArrayBuffer>|null=null;
  if(type==='jpg'){
    const bytes=await readBytes(request,/^image\/jpeg$/i,maxFile.jpg,mine.heavy);
    image=bytes instanceof Response?null:cleanJpeg(bytes);
    if(!image)return {trouble:'jpg'};
    size=image.length;hash=await digest(image);
  }
  // La réponse d'un premier envoi s'est perdue : le fichier est déjà là.
  if(doc.hash)return doc.hash===hash?{row:doc}:{trouble:'taken'};
  if((state?.used??0)+size>most)return {trouble:'full'};
  if(!await countVolume(db,owner,size,now,filesPerDay))return {trouble:'day'};
  const key=docKey(owner,{id,hash});
  // Le fichier passe sans rester en mémoire, et le rangement vérifie lui-même son empreinte : un envoi abîmé en route n'y entre pas.
  const body=image??('FixedLengthStream' in globalThis?request.body.pipeThrough(new FixedLengthStream(size)):request.body);
  try{await store.put(key,body,{httpMetadata:{contentType:files[type].mime},sha256:hash})}
  catch(cause){if(/10037|did not match/.test(String(cause)))return {trouble:'broken'};throw cause}
  if(type!=='jpg'){
    const head=await store.get(key,{range:{offset:0,length:Math.min(size,1024)}}),text=head?new TextDecoder('latin1').decode(await new Response(head.body).arrayBuffer()):'';
    if(!starts[type](text)){await store.delete(key);return {trouble:type}}
  }
  // Une seule écriture : la fiche n'a pas encore de fichier, le compte est ouvert, et la place suffit toujours.
  const at=new Date(now).toISOString(),write=db.prepare("UPDATE records SET payload=json_set(payload,'$.size',json(?),'$.type',?,'$.hash',?,'$.from',?,'$.at',?,'$.rev',revision+1),revision=revision+1 WHERE "+stillOpen+" AND owner=? AND id=? AND kind='doc' AND json_extract(payload,'$.hash')='' AND "+weight+'+?<=? RETURNING payload')
    .bind(String(size),type,hash,from,at,owner,owner,id,owner,size,most);
  const history=who?[db.prepare("INSERT INTO changes (id,company,record,account,at,what) SELECT ?,?,?,?,?,'hash' WHERE changes()>0").bind(crypto.randomUUID(),owner,id,who,now)]:[];
  const {change,step}=await stepped<{payload:string}>(db,owner,write,...history),saved=change.results[0];
  if(saved)return {row:JSON.parse(saved.payload) as Doc,...step};
  // Un autre appareil est passé entre-temps.
  const after=await read(),other=after?.doc?JSON.parse(after.doc) as Doc:null;
  return other?.hash===hash?{row:other}:{trouble:other?.hash?'taken':other?'full':'gone'};
}

type User=Pick<Account,'account'|'company'|'closed'|'role'|'sub'|'crew'>;
export function filesRequest(request:Request,identity:Identity<User>,db:Db,store:Album|null|undefined,{pace,offers=usual,now=Date.now()}:{pace?:Pick<RateLimit,'limit'>;offers?:Offers;now?:number}={}){
  const reading=request.method==='GET';
  return guarded('file_failed',reading?'Le fichier n’a pas pu être lu.':'Envoi non confirmé. Vérifie ta connexion et réessaie.',async()=>{
    const user=await identity(),owner=user?.company;
    if(!user)return error('Connexion requise.',401);
    if(!(reading?sameApp:fromApp)(request))return error('Requête refusée.',403);
    if(!owner)return moved();
    if(!store)return error('Le dépôt de fichiers n’est pas encore ouvert.',503);
    const facts=Object.fromEntries(new URL(request.url).searchParams);
    if(reading){
      const who=may(user.role,'everything')?'':user.account;
      const row=guid.test(facts.id??'')&&mayRead(user.role,'doc')?await db.prepare("SELECT payload FROM records WHERE owner=? AND id=? AND kind='doc' AND "+seenBy).bind(owner,facts.id,who,who).first<{payload:string}>():null;
      return row&&await fileReply(store,owner,JSON.parse(row.payload) as Doc,request.headers.get('range'))||error('Fichier introuvable.',404);
    }
    if(request.method!=='POST')return error('Méthode refusée.',405);
    if(!await sameSpace(request,owner))return moved();
    if(await rushed(pace,user.account))return hasty();
    if(user.closed)return closedAccount();
    const rights=rightsOf(user.sub,now,offers),lock=lockOf(rights,'papers');
    if(lock)return error(lock,402);
    if(!mayWrite(user.role,'doc'))return notAllowed();
    const asked=sentFile.safeParse(facts);
    if(!asked.success)return error('Vérifie les champs du formulaire.',422);
    const done=await storeFile(request,db,store,{owner,...asked.data,most:rights.limits.storage*giga,now,who:user.crew>1?user.account:''});
    return 'trouble' in done?troubled(done.trouble):reply(done);
  });
}
