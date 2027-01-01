import {cleanVideo} from './mp4';
import {files,lightFrom,maxFile,type FileType} from './papers';
import {shrinkPage} from './shrink';

// Un fichier choisi sur l'appareil, prêt à partir. Une photo est réduite et redessinée, une vidéo perd le lieu et le nom de l'appareil, un PDF part tel quel.
export type Picked={type:FileType;blob:Blob;hash:string};
export const accepted='application/pdf,image/jpeg,image/png,image/webp,video/mp4,video/quicktime';
const heavy=(type:FileType)=>'Ce fichier est trop lourd\u00a0: '+Math.round(maxFile[type]/1_000_000)+'\u00a0Mo au plus.'+(type==='mp4'?' Coupe la vidéo, ou filme moins longtemps.':'');
const unreadable='Ce fichier ne peut pas être lu. Choisis un PDF, une photo ou une vidéo.';
// Ce que dit le début du fichier. Le nom ne suffit pas : une photo peut s'appeler « devis.pdf ».
const kindOf=(head:string):FileType=>head.includes('%PDF-')?'pdf':head.slice(4,8)==='ftyp'&&!/^(heic|heix|hevc|mif1|msf1|avif)/.test(head.slice(8,12))?'mp4':'jpg';
// « heavy » : le fichier est lisible, mais trop lourd. « say » : où en est une vidéo que l'appareil allège. Sans lui, elle ne se touche pas.
export async function pickFile(given:Blob,say?:(percent:number)=>void):Promise<Picked|{problem:string;heavy?:true}>{
 try{
  const type=kindOf(new TextDecoder('latin1').decode(await given.slice(0,1024).arrayBuffer()));
  // Chargé seulement pour une vidéo lourde : les autres fichiers n'en ont pas besoin. S'il manque, la vidéo part telle quelle, ou se refuse comme avant.
  const file=type==='mp4'&&say&&given.size>lightFrom?await import('./lighten').then(({lighten})=>lighten(given,say)).catch(()=>null)??given:given;
  if(type!=='jpg'&&file.size>maxFile[type])return {problem:heavy(type),heavy:true};
  const bytes=type==='jpg'?await shrinkPage(file):new Uint8Array(await file.arrayBuffer()),ready=type==='mp4'?cleanVideo(bytes):bytes;
  if(!ready)return {problem:unreadable};
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',ready)),n=>n.toString(16).padStart(2,'0')).join('');
  return {type,blob:new Blob([ready],{type:files[type].mime}),hash};
 }catch{return {problem:unreadable}}
}
