import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,readdirSync,renameSync,rmSync,statSync,utimesSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import type {DatabaseSync} from 'node:sqlite';
import type {PhotoRow} from '../../app/photos';
import {inTemp,type Wrangler} from './base';
import {seal,unsealBytes} from './vault';

// Les photos des travaux sont dans R2, pas dans la base. Chacune est copiée une seule fois, fermée avec la même clé publique que la base.
const bucket='burodepoche-photos',end='.jpg.age';
export const photoFolder=(folder:string,online:boolean)=>join(folder,online?'burodepoche-photos':'burodepoche-local-photos');
const where=(online:boolean)=>online?['--remote','--jurisdiction','eu']:['--local','--jurisdiction','eu'];
const sha=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
const list=(db:DatabaseSync)=>(db.prepare("SELECT owner,payload FROM records WHERE kind='photo' ORDER BY id").all() as {owner:string;payload:string}[]).map(({owner,payload})=>{
  const {id,hash}=JSON.parse(payload) as PhotoRow,name=id.replace(/^photo:/,'');
  return {name,hash,path:`${bucket}/${owner}/${name}`};
});

// « at » : l'heure de la copie. Elle date chaque photo encore utile. Une photo effacée garde sa vieille date, et s'en va avec les vieilles copies.
export async function savePhotos({wrangler,config,copy,at,folder,online,open}:{wrangler:Wrangler;config:string;copy:DatabaseSync;at:string;folder:string;online:boolean;open:string}){
  const wanted=list(copy),date=new Date(at);let added=0;const lost:string[]=[];
  if(!wanted.length)return {kept:0,added,problems:[]};
  mkdirSync(folder,{recursive:true});
  await inTemp(async temp=>{
    for(const {name,hash,path} of wanted){
      const target=join(folder,name+end);
      if(!existsSync(target)){
        const plain=join(temp,'photo');
        rmSync(plain,{force:true});
        const bytes=await wrangler(config,'r2','object','get',path,'--file',plain,...where(online)).then(()=>readFileSync(plain),()=>null);
        if(!bytes||sha(bytes)!==hash){lost.push(name);continue}
        writeFileSync(target+'.part',await seal(bytes,open));renameSync(target+'.part',target);added++;
      }
      utimesSync(target,date,date);
    }
  });
  return {kept:wanted.length-lost.length,added,problems:lost.length?[`Photos absentes de leur rangement ou abîmées : ${lost.length}. Les fiches sont copiées, pas ces images.`]:[]};
}
// Les photos qu'aucune copie gardée ne demande plus.
export function forgetPhotos(folder:string,limit:string){
  if(!existsSync(folder))return [];
  const old=readdirSync(folder).filter(name=>name.endsWith(end)&&statSync(join(folder,name)).mtime.toISOString().slice(0,10)<limit);
  for(const name of old)rmSync(join(folder,name),{force:true});
  return old;
}
export async function restorePhotos({wrangler,config,source,folder,online,identity,temp}:{wrangler:Wrangler;config:string;source:DatabaseSync;folder:string;online:boolean;identity:string;temp:string}){
  let kept=0,lost=0;
  for(const {name,hash,path} of list(source)){
    const file=join(folder,name+end),bytes=existsSync(file)?await unsealBytes(readFileSync(file),identity).catch(()=>null):null;
    if(!bytes||sha(bytes)!==hash){lost++;continue}
    if(online){
      const plain=join(temp,'photo.jpg');
      writeFileSync(plain,bytes);
      await wrangler(config,'r2','object','put',path,'--file',plain,'--content-type','image/jpeg',...where(true));
      rmSync(plain,{force:true});
    }
    kept++;
  }
  return {kept,problems:lost?[`Photos absentes de la copie ou abîmées : ${lost}.`]:[]};
}
