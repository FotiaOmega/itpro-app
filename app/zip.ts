import {today} from './model';
import {parisTime} from './paris';

// Un dossier ZIP sans compression : les PDF sont déjà compressés, et aucune bibliothèque de plus n'est à livrer au navigateur.
export type Packed={name:string;data:Uint8Array<ArrayBuffer>|Aside};
// Un fichier déjà pesé et confié au navigateur : cent photos ne restent pas dans la mémoire de la page.
type Aside={blob:Blob;size:number;sum:number};
export const aside=(data:Uint8Array<ArrayBuffer>):Aside=>({blob:new Blob([data]),size:data.length,sum:check(data)});
// L'empreinte CRC-32, que tout logiciel recalcule à l'ouverture pour savoir si un fichier est entier.
const table=Uint32Array.from({length:256},(_,n)=>{for(let bit=0;bit<8;bit++)n=n&1?n>>>1^0xedb88320:n>>>1;return n});
function check(data:Uint8Array){
  let sum=0xffffffff;
  for(let i=0;i<data.length;i++)sum=sum>>>8^table[(sum^data[i])&255];
  return (sum^0xffffffff)>>>0;
}
type Field=[size:2|4,value:number];
function header(...fields:Field[]){
  const bytes=new Uint8Array(fields.reduce((n,[size])=>n+size,0)),view=new DataView(bytes.buffer);
  let at=0;
  for(const [size,value] of fields){
    if(size===2)view.setUint16(at,value,true);else view.setUint32(at,value,true);
    at+=size;
  }
  return bytes;
}
// Les morceaux du dossier, dans l'ordre : chaque fichier, puis la table qui dit où ils sont.
export function zip(files:Packed[],at:string):(Uint8Array<ArrayBuffer>|Blob)[]{
  const tooBig=()=>Error('Trop de documents pour un seul dossier.');
  if(files.length>=0xffff)throw tooBig();
  const [year,month,day]=today(new Date(at)).split('-').map(Number),[hour,minute]=parisTime(at).split(':').map(Number);
  const encoder=new TextEncoder(),body:(Uint8Array<ArrayBuffer>|Blob)[]=[],index:Uint8Array<ArrayBuffer>[]=[];
  let offset=0;
  for(const {name,data} of files){
    const title=encoder.encode(name),file=data instanceof Uint8Array?{blob:data,size:data.length,sum:check(data)}:data;
    // Version, nom en UTF-8, sans compression, heure, jour, empreinte, tailles, longueur du nom, rien de plus.
    const facts:Field[]=[[2,20],[2,0x800],[2,0],[2,hour<<11|minute<<5],[2,year-1980<<9|month<<5|day],[4,file.sum],[4,file.size],[4,file.size],[2,title.length],[2,0]];
    body.push(header([4,0x04034b50],...facts),title,file.blob);
    index.push(header([4,0x02014b50],[2,20],...facts,[2,0],[2,0],[2,0],[4,0],[4,offset]),title);
    offset+=30+title.length+file.size;
  }
  const size=index.reduce((n,part)=>n+part.length,0);
  if(offset+size>=0xffffffff)throw tooBig();
  return [...body,...index,header([4,0x06054b50],[2,0],[2,0],[2,files.length],[2,files.length],[4,size],[4,offset],[2,0])];
}
