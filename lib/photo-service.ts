import {maxMini,maxPhoto,perCompany,perJob,photoId,plain,removalSchema,sentSchema,type PhotoRow} from '../app/photos';
import {giga,offers as usual,rightsOf,type Offers} from '../app/plans';
import {spotDays,spotOf} from '../app/spot';
import {may,mayRead,mayWrite} from '../app/roles';
import {stillOpen,weight} from '../db/queries';
import {guarded,moved,sameSpace,type Identity} from './gate';
import {cleanJpeg} from './jpeg';
import {failed} from './journal';
import type {Account} from './login';
import {privacyHeaders} from './private-response';
import {closedAccount,error,fromApp,hasty,heavyDay,notAllowed,readBody,readBytes,reply,rushed,sameApp} from './requests';
import {stepped} from './version';
import {countVolume} from './volume';

// Les photos d'un travail. Les images sont dans R2, sous « entreprise/photo », et la petite sous « entreprise/photo.mini ». La base en garde la fiche :
// sans fiche, une image ne se lit plus, et la nuit l'efface. L'entreprise vient de la session, jamais de la demande.
type Db=Pick<D1Database,'prepare'|'batch'>;
export type Album=Pick<R2Bucket,'put'|'get'|'delete'|'list'>;
const keyOf=(owner:string,id:string)=>owner+'/'+id,small=(key:string)=>key+'.mini';
const guid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const digest=async(bytes:Uint8Array<ArrayBuffer>)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
const jpeg={httpMetadata:{contentType:'image/jpeg'}};

// Ce qui empêche une photo d'entrer, avec les mêmes règles avant l'envoi de l'image et dans l'écriture de sa fiche.
// « who » : la personne qui demande, vide quand elle voit tous les travaux. Les autres n'ont que les photos des leurs.
const theirs="(?='' OR EXISTS (SELECT 1 FROM json_each(v.payload,'$.who') w WHERE w.value=?))";
const job="EXISTS (SELECT 1 FROM records v WHERE v.owner=? AND v.id=? AND v.kind='visit' AND "+theirs+')';
// Une photo est celle d'un travail, ou celle qu'un visiteur a jointe à sa demande.
const shown="EXISTS (SELECT 1 FROM records v WHERE v.owner=records.owner AND v.id=json_extract(records.payload,'$.visit') AND v.kind IN ('visit','ask') AND "+theirs+')';
export const own="(SELECT COUNT(*) FROM records p WHERE p.owner=? AND p.kind='photo')",here="(SELECT COUNT(*) FROM records p WHERE p.owner=? AND p.kind='photo' AND json_extract(p.payload,'$.visit')=?)";
async function look(db:Db,owner:string,{id,visit,when,hash,size}:PhotoRow,who:string,most:number){
  const now=await db.prepare('SELECT (SELECT payload FROM records WHERE owner=? AND id=?) AS mine,'+job+' AS job,'+here+' AS here,'+own+' AS own,'+weight+' AS used').bind(owner,id,owner,visit,who,who,owner,visit,owner,owner)
    .first<{mine:string|null;job:number;here:number;own:number;used:number}>(),mine=now?.mine&&JSON.parse(now.mine) as PhotoRow;
  // La réponse d'un premier envoi s'est perdue : la photo est déjà là.
  if(mine)return mine.kind==='photo'&&mine.visit===visit&&mine.when===when&&mine.hash===hash?{photo:plain(mine)}:{refusal:error('Cette photo existe déjà. Actualise les données.',409)};
  if(!now?.job)return {refusal:error('Cette fiche n’existe plus. Actualise les données.',409)};
  if(now.here>=perJob)return {refusal:error('Une fiche garde '+perJob+' photos au plus. Efface celles qui ne servent pas.',422)};
  if(now.own>=perCompany)return {refusal:error('Tu as atteint '+perCompany+' photos. Efface celles des anciens travaux pour en ajouter.',422)};
  if(now.used+size>most)return {refusal:error('Ta place est pleine. Efface des fichiers qui ne servent plus, puis recommence.',422)};
  return {};
}

// Une photo envoyée par quelqu'un qui n'a pas de compte : lue, nettoyée, comptée dans le poids du jour, puis rangée. Rend sa taille et son empreinte, ou le refus.
// Une image déjà là ne se remplace pas : l'identifiant vient de la demande, et celui d'une photo publiée se lit dans la page de l'entreprise.
export async function guestPicture(request:Request,db:Db,store:Album,{owner,id,cut,now,late}:{owner:string;id:string;cut:number;now:number;late:string}):Promise<Response|{size:number;hash:string}>{
  const bytes=await readBytes(request,/^image\/jpeg$/i,maxPhoto+maxMini,'Cette photo est trop lourde.');
  if(bytes instanceof Response)return bytes;
  const mini=cleanJpeg(bytes.subarray(0,cut)),image=cleanJpeg(bytes.subarray(cut)),key=keyOf(owner,id);
  if(!mini||!image||mini.length>maxMini||image.length>maxPhoto)return error('Cette photo ne convient pas. Choisissez une photo JPEG, PNG ou WebP.',422);
  if(await db.prepare('SELECT 1 FROM records WHERE owner=? AND id=?').bind(owner,photoId(id)).first())return error('Cette photo est déjà arrivée.',409);
  if(!await countVolume(db,owner,bytes.length,now))return error(late,429);
  await Promise.all([store.put(key,image,jpeg),store.put(small(key),mini,jpeg)]);
  return {size:image.length,hash:await digest(image)};
}
// Une image du rangement, jamais gardée dans un cache. « mini » : la petite, ou la grande quand il n'y en a pas.
export async function imageReply(store:Pick<Album,'get'>,key:string,mini=false){
  const found=mini&&await store.get(small(key))||await store.get(key);
  if(!found)return null;
  const headers=privacyHeaders(true);
  headers.set('Content-Type','image/jpeg');
  return new Response(found.body,{headers});
}
export function photosRequest(request:Request,identity:Identity<Pick<Account,'account'|'company'|'closed'|'role'|'sub'>>,db:Db,store:Album|null|undefined,{pace,offers=usual,now=Date.now()}:{pace?:Pick<RateLimit,'limit'>;offers?:Offers;now?:number}={}){
  const reading=request.method==='GET';
  return guarded('photo_failed',reading?'La photo n’a pas pu être lue.':'Photo non confirmée. Vérifie ta connexion et réessaie.',async()=>{
    const user=await identity(),owner=user?.company;
    if(!user)return error('Connexion requise.',401);
    if(!(reading?sameApp:fromApp)(request))return error('Requête refusée.',403);
    if(!owner)return moved();
    if(!store)return error('Les photos ne sont pas encore disponibles.',503);
    const {searchParams}=new URL(request.url),who=may(user.role,'everything')?'':user.account;
    if(reading){
      const id=searchParams.get('id')??'',key=keyOf(owner,id);
      const known=guid.test(id)&&mayRead(user.role,'visit')&&await db.prepare("SELECT 1 FROM records WHERE owner=? AND id=? AND kind='photo' AND "+shown).bind(owner,photoId(id),who,who).first();
      return known&&await imageReply(store,key,searchParams.has('mini'))||error('Photo introuvable.',404);
    }
    if(!await sameSpace(request,owner))return moved();
    if(await rushed(pace,user.account))return hasty();
    if(user.closed)return closedAccount();
    if(!mayWrite(user.role,'visit'))return notAllowed();
    if(!searchParams.size){
      const data=await readBody(request,200,'Demande trop longue.');
      if(data instanceof Response)return data;
      const gone=removalSchema.safeParse(data.value);
      if(!gone.success)return error('Vérifie les champs du formulaire.',422);
      const id=gone.data.remove,key=keyOf(owner,id);
      // La fiche d'abord : si l'image résiste, la nuit s'en charge.
      const {change,step}=await stepped(db,owner,db.prepare("DELETE FROM records WHERE owner=? AND id=? AND kind='photo' AND "+shown).bind(owner,photoId(id),who,who));
      if(change.meta.changes)await store.delete([key,small(key)]).catch(cause=>failed('photo_left',cause));
      return reply({removed:id,...step});
    }
    const sent=sentSchema.safeParse(Object.fromEntries(searchParams));
    if(!sent.success)return error('Vérifie les champs du formulaire.',422);
    const bytes=await readBytes(request,/^image\/jpeg$/i,maxPhoto+maxMini,'Cette photo est trop lourde.');
    if(bytes instanceof Response)return bytes;
    const {id,visit,when,at,mini:cut}=sent.data,mini=cleanJpeg(bytes.subarray(0,cut)),image=cleanJpeg(bytes.subarray(cut));
    if(!mini||!image||mini.length>maxMini||image.length>maxPhoto)return error('Cette photo ne convient pas. Choisis une photo JPEG, PNG ou WebP.',422);
    // L'heure de l'appareil, car une photo prise sans réseau arrive plus tard. Une horloge en avance ne la met pas dans le futur.
    const row:PhotoRow={kind:'photo',id:photoId(id),visit,when,at:new Date(Math.min(Date.parse(at),now)).toISOString(),size:image.length,hash:await digest(image),got:new Date(now).toISOString()},key=keyOf(owner,id);
    // Le lieu ne se garde que si l'entreprise l'a choisi, quoi que l'appareil envoie. L'en-tête ne laisse rien dans une adresse.
    const spot=spotOf(request.headers.get('x-photo-spot'));
    if(spot&&await db.prepare("SELECT 1 FROM companies WHERE id=? AND json_extract(payload,'$.spots')=1").bind(owner).first())row.spot=spot;
    const most=rightsOf(user.sub,now,offers).limits.storage*giga,before=await look(db,owner,row,who,most);
    if(before.refusal)return before.refusal;
    if(before.photo)return reply({photo:before.photo});
    if(!await countVolume(db,owner,bytes.length,now))return heavyDay();
    // Les images d'abord : une fiche ne montre jamais une photo qui n'existe pas. Un refus de la base les laisse à la nuit.
    await Promise.all([store.put(key,image,jpeg),store.put(small(key),mini,jpeg)]);
    const {change,step}=await stepped(db,owner,db.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'photo',NULL,1,? WHERE "+stillOpen+' AND '+job+' AND '+here+'<? AND '+own+'<? ON CONFLICT(owner,id) DO NOTHING')
      .bind(owner,row.id,JSON.stringify(row),owner,owner,visit,who,who,owner,visit,perJob,owner,perCompany));
    if(change.meta.changes)return reply({photo:plain(row),...step});
    // Un autre appareil est passé entre-temps, ou un second onglet a envoyé la même.
    const after=await look(db,owner,row,who,most);
    return after.refusal??(after.photo?reply({photo:after.photo}):error('Cette fiche a changé. Actualise les données.',409));
  });
}

// Toutes les images d'une entreprise, ou toutes celles du rangement : une page de mille au plus à la fois.
async function pages(store:Album,prefix:string|undefined,work:(objects:{key:string;uploaded:Date}[])=>Promise<void>){
  for(let cursor:string|undefined;;){
    const page=await store.list({prefix,cursor});
    await work(page.objects);
    if(!page.truncated)return;
    ({cursor}=page);
  }
}
// Un compte s'efface : ses images partent avant ses fiches.
export const emptyAlbum=(store:Album,owner:string)=>pages(store,owner+'/',async objects=>{if(objects.length)await store.delete(objects.map(({key})=>key))});
// La nuit : une image ou un document sans fiche disparaît. C'est ainsi que partent ceux d'un travail effacé, ou d'un envoi refusé. Un fichier d'il y a un instant attend encore sa fiche.
const grace=3_600_000;
export async function sweepPhotos({db,store,now=Date.now()}:{db:Db;store:Album|null|undefined;now?:number}){
  if(!store)return;
  try{
    await pages(store,undefined,async objects=>{
      const old=objects.filter(({uploaded})=>now-uploaded.getTime()>grace).map(({key})=>key);
      if(!old.length)return;
      const {results}=await db.prepare("SELECT j.value AS key FROM json_each(?) j WHERE NOT EXISTS (SELECT 1 FROM records WHERE owner=substr(j.value,1,36) AND id='photo:'||substr(j.value,38,36) AND kind='photo') AND NOT EXISTS (SELECT 1 FROM records WHERE owner=substr(j.value,1,36) AND id=substr(j.value,38,36) AND kind='doc' AND json_extract(payload,'$.hash')=substr(j.value,75))").bind(JSON.stringify(old)).all<{key:string}>();
      if(results.length)await store.delete(results.map(({key})=>key));
    });
  }catch(cause){
    failed('photo_sweep_failed',cause);
    // Cloudflare marque alors cette nuit en échec. La suivante recommence.
    throw Error('photo_sweep_failed');
  }
}
// La nuit : le lieu d'une photo trop ancienne disparaît.
export const eraseSpots=(db:Pick<D1Database,'prepare'>,now=Date.now())=>db.prepare("UPDATE records SET payload=json_remove(payload,'$.spot') WHERE rowid IN (SELECT r.rowid FROM companies c JOIN records r ON r.owner=c.id AND r.kind='photo' WHERE json_extract(r.payload,'$.spot') IS NOT NULL AND json_extract(r.payload,'$.got')<?)").bind(new Date(now-spotDays*86_400_000).toISOString()).run();
