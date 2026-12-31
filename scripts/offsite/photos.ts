import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,readdirSync,renameSync,rmSync,statSync,utimesSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import type {DatabaseSync} from 'node:sqlite';
import {files,type FileType} from '../../app/papers';
import {inTemp,type Wrangler} from './base';
import {seal,unsealBytes} from './vault';

// Les photos des travaux et les fichiers des documents sont dans R2, pas dans la base. Chacun est copié une seule fois, fermé avec la même clé publique que la base.
// La petite image d'une photo n'est pas copiée : sans elle, l'application montre la grande.
const closed=/\.(jpg|pdf|mp4)\.age$/;
export const photoFolder=(folder:string,online:boolean)=>join(folder,online?'photos':'photos-locales');
// Le nom du rangement, écrit dans wrangler.jsonc le jour où les photos s'ouvrent. Vide : elles ne sont pas encore ouvertes.
const bucketOf=(project:string)=>/"binding":\s*"PHOTOS",\s*"bucket_name":\s*"([^"]+)"/.exec(readFileSync(join(project,'wrangler.jsonc'),'utf8'))?.[1]??'';
const where=(online:boolean)=>[online?'--remote':'--local','--jurisdiction','eu'];
const sha=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
// « path » : sa place dans R2, la même que celle de « lib/photo-service.ts » et de « lib/file-service.ts ». Un document sans fichier n'a rien à copier.
const list=(db:DatabaseSync)=>(db.prepare("SELECT owner,kind,payload FROM records WHERE kind IN ('photo','doc') AND json_extract(payload,'$.hash')!='' ORDER BY id").all() as {owner:string;kind:string;payload:string}[]).map(({owner,kind,payload})=>{
  const {id,hash,type}=JSON.parse(payload) as {id:string;hash:string;type?:FileType},name=kind==='doc'?id+'-'+hash:id.replace(/^photo:/,''),{end,mime}=files[kind==='doc'?type!:'jpg'];
  return {file:owner+'.'+name+end+'.age',hash,path:owner+'/'+name,mime};
});

// « at » : l'heure de la copie. Elle date chaque photo encore utile. Une photo effacée garde sa vieille date, et s'en va avec les vieilles copies.
export async function savePhotos({wrangler,project,copy,at,folder,online,open}:{wrangler:Wrangler;project:string;copy:DatabaseSync;at:string;folder:string;online:boolean;open:string}){
  const wanted=list(copy),date=new Date(at);let added=0,lost=0;
  if(!wanted.length)return {kept:0,added,problems:[]};
  const bucket=bucketOf(project);
  mkdirSync(folder,{recursive:true});
  await inTemp(async temp=>{
    for(const {file,hash,path} of wanted){
      const target=join(folder,file);
      if(!existsSync(target)){
        const plain=join(temp,'photo');
        rmSync(plain,{force:true});
        const bytes=bucket?await wrangler(join(project,'wrangler.jsonc'),'r2','object','get',bucket+'/'+path,'--file',plain,...where(online)).then(()=>readFileSync(plain),()=>null):null;
        if(!bytes||sha(bytes)!==hash){lost++;continue}
        // Le vrai nom n'apparaît qu'une fois le fichier entier, comme pour la base.
        writeFileSync(target+'.part',await seal(bytes,open));renameSync(target+'.part',target);added++;
      }
      utimesSync(target,date,date);
    }
  });
  return {kept:wanted.length-lost,added,problems:lost?[`Photos ou documents absents de leur rangement, ou abîmés : ${lost}. Les fiches sont copiées, pas ces fichiers.`]:[]};
}
// Les photos qu'aucune copie gardée ne demande plus.
export function forgetPhotos(folder:string,limit:string){
  if(!existsSync(folder))return [];
  const old=readdirSync(folder).filter(name=>closed.test(name)&&statSync(join(folder,name)).mtime.toISOString().slice(0,10)<limit);
  for(const name of old)rmSync(join(folder,name),{force:true});
  return old;
}
// Ouvre chaque photo de la copie et la compare à son empreinte. En ligne, elle retourne aussi dans son rangement.
export async function restorePhotos({wrangler,project,source,folder,online,identity,temp}:{wrangler:Wrangler;project:string;source:DatabaseSync;folder:string;online:boolean;identity:string;temp:string}){
  const wanted=list(source);let kept=0,lost=0;
  if(!wanted.length)return {kept,problems:[]};
  const bucket=bucketOf(project);
  if(online&&!bucket)return {kept,problems:['Les photos ne sont pas remises : leur rangement n’est pas dans wrangler.jsonc.']};
  for(const {file,hash,path,mime} of wanted){
    const box=join(folder,file),bytes=existsSync(box)?await unsealBytes(readFileSync(box),identity).catch(()=>null):null;
    if(!bytes||sha(bytes)!==hash){lost++;continue}
    if(online){
      const plain=join(temp,'photo.jpg');
      writeFileSync(plain,bytes);
      await wrangler(join(project,'wrangler.jsonc'),'r2','object','put',bucket+'/'+path,'--file',plain,'--content-type',mime,...where(true));
      rmSync(plain,{force:true});
    }
    kept++;
  }
  return {kept,problems:lost?[`Photos ou documents absents de la copie, ou abîmés : ${lost}.`]:[]};
}
