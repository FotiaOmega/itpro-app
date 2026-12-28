import {z} from 'zod';
import {maxPhoto,perCompany,perJob,photoId,photoRequest,photosOf,type PhotoRow} from '../app/photos';
import {stillOpen} from '../db/queries';
import {cleanJpeg} from './jpeg';
import type {Account} from './login';
import {privacyHeaders} from './private-response';
import {closedAccount,error,fromApp,readBody,reply,sameApp,spaceFor} from './requests';
import {countVolume} from './volume';

// Les photos d'un travail. L'image est dans R2, sous « entreprise/photo ». La base en garde la fiche : sans fiche, l'image s'efface la nuit.
type Db=Pick<D1Database,'prepare'|'batch'>;
export type Store=Pick<R2Bucket,'put'|'get'|'delete'|'list'>;
const guid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const keyOf=(owner:string,id:string)=>owner+'/'+id;
const removal=z.object({remove:z.string().regex(guid)}).strict();
const digestOf=async(bytes:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(bytes))),n=>n.toString(16).padStart(2,'0')).join('');
const known="SELECT 1 FROM records WHERE owner=? AND id=? AND kind='photo'";

export async function photosRequest(request:Request,identity:()=>Promise<Pick<Account,'company'|'closed'>|null>,db:Db,store:Store|null|undefined,now=Date.now()){
  try{
    const user=await identity();
    if(!user)return error('Connexion requise.',401);
    if(!sameApp(request))return error('Requête refusée.',403);
    const owner=user.company;
    if(!owner)return error('Espace modifié. Rouvre l’application.',412);
    if(!store)return error('Les photos ne sont pas encore disponibles.',503);
    if(request.method==='GET'){
      const id=new URL(request.url).searchParams.get('id')??'',lost=()=>error('Photo introuvable.',404);
      if(!guid.test(id)||!await db.prepare(known).bind(owner,photoId(id)).first())return lost();
      const found=await store.get(keyOf(owner,id));
      if(!found)return lost();
      const headers=privacyHeaders(true);
      headers.set('Content-Type','image/jpeg');
      return new Response(found.body,{headers});
    }
    if(!fromApp(request))return error('Requête refusée.',403);
    if(request.headers.get('x-app-space')!==await spaceFor(owner))return error('Espace modifié. Rouvre l’application.',412);
    const data=await readBody(request,Math.ceil(maxPhoto/3)*4+500,'Cette photo est trop lourde.');
    if(data instanceof Response)return data;
    if(user.closed)return closedAccount();
    const gone=removal.safeParse(data.value);
    if(gone.success){
      const id=gone.data.remove;
      // La fiche d'abord : si l'image résiste, la nuit s'en charge.
      const dropped=await db.prepare("DELETE FROM records WHERE owner=? AND id=? AND kind='photo'").bind(owner,photoId(id)).run();
      if(dropped.meta.changes)await store.delete(keyOf(owner,id)).catch(()=>{});
      return reply({removed:id});
    }
    const parsed=photoRequest.safeParse(data.value);
    const bytes=parsed.success?cleanJpeg(Uint8Array.from(atob(parsed.data.image.slice(parsed.data.image.indexOf(',')+1)),c=>c.charCodeAt(0))):null;
    if(!parsed.success||!bytes||bytes.length>maxPhoto)return error('Cette photo ne convient pas. Choisis une photo JPEG, PNG ou WebP.',422);
    if(!await countVolume(db,owner,bytes.length,now))return error('Tu as enregistré trop de données en une journée. Réessaie demain.',429);
    const {visit,when}=parsed.data,id=crypto.randomUUID(),row:PhotoRow={kind:'photo',id:photoId(id),visit,when,at:new Date(now).toISOString(),size:bytes.length,hash:await digestOf(bytes)};
    // L'image d'abord : une fiche ne montre jamais une photo qui n'existe pas. Un refus de la base l'enlève aussitôt.
    await store.put(keyOf(owner,id),bytes,{httpMetadata:{contentType:'image/jpeg'}});
    const own="SELECT COUNT(*) FROM records p WHERE p.owner=? AND p.kind='photo'",here=own+" AND json_extract(p.payload,'$.visit')=?";
    const saved=await db.prepare("INSERT INTO records (owner,id,kind,client,revision,payload) SELECT ?,?,'photo',NULL,1,? WHERE "+stillOpen+" AND EXISTS (SELECT 1 FROM records v WHERE v.owner=? AND v.id=? AND v.kind='visit') AND ("+here+')<? AND ('+own+')<?')
      .bind(owner,row.id,JSON.stringify(row),owner,owner,visit,owner,visit,perJob,owner,perCompany).run()
      .catch(async cause=>{await store.delete(keyOf(owner,id)).catch(()=>{});throw cause});
    if(saved.meta.changes)return reply({photo:photosOf([row])[0]});
    await store.delete(keyOf(owner,id)).catch(()=>{});
    const count=await db.prepare('SELECT ('+here+') AS here,('+own+') AS own').bind(owner,visit,owner).first<{here:number;own:number}>();
    return count&&count.here>=perJob?error('Une fiche garde '+perJob+' photos au plus. Efface celles qui ne servent pas.',422)
      :count&&count.own>=perCompany?error('Tu as atteint '+perCompany+' photos. Efface celles des anciens travaux pour en ajouter.',422)
      :error('Cette fiche a changé ou n’existe plus. Actualise les données.',409);
  }catch{return error(request.method==='GET'?'La photo n’a pas pu être lue.':'Photo non confirmée. Vérifie ta connexion et réessaie.',503)}
}

// La nuit : une image sans fiche disparaît. C'est ainsi que partent les photos d'un travail effacé ou d'un compte fermé depuis trente jours.
const grace=3_600_000;
export async function sweepPhotos({db,store,now=Date.now()}:{db:Db;store:Store|null|undefined;now?:number}){
  if(!store)return;
  try{
    for(let cursor:string|undefined;;){
      const page=await store.list({cursor}),old=page.objects.filter(({uploaded})=>now-uploaded.getTime()>grace).map(({key})=>key);
      if(old.length){
        const {results}=await db.prepare("SELECT j.value AS key FROM json_each(?) j WHERE NOT EXISTS (SELECT 1 FROM records WHERE owner=substr(j.value,1,36) AND id='photo:'||substr(j.value,38) AND kind='photo')").bind(JSON.stringify(old)).all<{key:string}>();
        if(results.length)await store.delete(results.map(({key})=>key));
      }
      if(!page.truncated)return;
      cursor=page.cursor;
    }
  }catch{
    console.error(JSON.stringify({event:'photo_sweep_failed'}));
    throw Error('photo_sweep_failed');
  }
}
