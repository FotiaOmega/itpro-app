import {aim,lengthOf,readFilm,writeFilm,type Film,type Frame,type Sample} from './film';
import {maxFile} from './papers';

// Allège une vidéo sur l'appareil, avant l'envoi : ses images passent à 720 lignes, 30 par seconde au plus, et son son reste le même. Elle ne va chez aucun prestataire.
// Null : le navigateur ne sait pas le faire, la vidéo est déjà légère, ou quelque chose a manqué. Elle suit alors le chemin habituel, avec sa limite de poids.
const codecs=['avc1.64001f','avc1.4d001f','avc1.42001f'],micro=(n:number,scale:number)=>Math.round(n/scale*1e6);
const pause=()=>new Promise<void>(done=>setTimeout(done,4));
// Le sommaire est au début ou à la fin du fichier, jamais lu en entier : une vidéo d'une minute peut peser plusieurs centaines de mégaoctets.
async function opened(file:Blob):Promise<Film|null>{
 for(let at=0;at+8<=file.size;){
  const view=new DataView(await file.slice(at,at+16).arrayBuffer()),short=view.getUint32(0),head=short===1?16:8;
  if(view.byteLength<head)return null;
  const size=short===1?Number(view.getBigUint64(8)):short||file.size-at;
  if(size<head||at+size>file.size)return null;
  if(view.getUint32(4)===0x6d6f6f76)return size>40_000_000?null:readFilm(new Uint8Array(await file.slice(at+head,at+size).arrayBuffer()),file.size);
  at+=size;
 }
 return null;
}
// Lit le fichier par morceaux de quatre mégaoctets, dans l'ordre où ses images se suivent.
function reader(file:Blob){
 let from=0,kept=new Uint8Array(0);
 return async({at,size}:Sample)=>{
  if(at<from||at+size>from+kept.length){kept=new Uint8Array(await file.slice(at,at+Math.max(size,4_000_000)).arrayBuffer());from=at}
  return kept.slice(at-from,at-from+size);
 };
}
export async function lighten(file:Blob,say:(percent:number)=>void):Promise<Blob|null>{
 if(typeof VideoEncoder==='undefined'||typeof VideoDecoder==='undefined'||typeof OffscreenCanvas==='undefined')return null;
 let decoder:VideoDecoder|undefined,encoder:VideoEncoder|undefined;
 try{
  const film=await opened(file),goal=film&&aim(film,file.size,maxFile.mp4);
  if(!film||!goal)return null;
  const {video,sound}=film,from:VideoDecoderConfig={codec:video.codec,description:video.description,codedWidth:video.width,codedHeight:video.height};
  const choices=await Promise.all(codecs.map(codec=>VideoEncoder.isConfigSupported({...goal,codec,framerate:30,latencyMode:'quality',avc:{format:'avc'}}).catch(()=>null))),to=choices.find(c=>c?.supported)?.config;
  if(!to||!(await VideoDecoder.isConfigSupported(from)).supported)return null;
  const pen=new OffscreenCanvas(goal.width,goal.height),ink=pen.getContext('2d',{alpha:false});if(!ink)return null;
  // L'heure exacte de chaque image, retrouvée d'après celle que le navigateur arrondit.
  const clock=new Map(video.samples.map(s=>[micro(s.pts,video.scale),s.pts])),frames:Frame[]=[];
  let setup:Uint8Array|null=null,failed=false,last=-Infinity,key=-Infinity,alive=performance.now();
  const fail=()=>{failed=true};
  const writer=encoder=new VideoEncoder({error:fail,output:(chunk,about)=>{
   const given=about?.decoderConfig?.description,pts=clock.get(chunk.timestamp),data=new Uint8Array(chunk.byteLength);alive=performance.now();
   if(given&&!setup)setup=ArrayBuffer.isView(given)?new Uint8Array(given.buffer,given.byteOffset,given.byteLength).slice():new Uint8Array(given).slice();
   if(pts===undefined)return fail();
   chunk.copyTo(data);frames.push({data,pts,key:chunk.type==='key'});
  }});
  const viewer=decoder=new VideoDecoder({error:fail,output:frame=>{
   alive=performance.now();
   try{
    // Une image sur deux suffit à une vidéo de soixante par seconde. Une image entière toutes les deux secondes permet d'avancer dans la vidéo.
    if(failed||frame.timestamp-last<30_000)return;
    last=frame.timestamp;ink.drawImage(frame,0,0,goal.width,goal.height);
    const next=new VideoFrame(pen,{timestamp:last}),whole=last-key>=2_000_000;if(whole)key=last;
    writer.encode(next,{keyFrame:whole});next.close();
   }catch{fail()}finally{frame.close()}
  }});
  writer.configure(to);viewer.configure(from);
  // Rien n'avance depuis vingt secondes : l'appareil n'y arrive pas, et l'artisan ne doit pas attendre pour rien.
  const moving=()=>{if(failed||performance.now()-alive>20_000)throw Error('film')};
  const read=reader(file),total=video.samples.length;let told=-1;
  for(const [i,s] of video.samples.entries()){
   while(viewer.decodeQueueSize>8||writer.encodeQueueSize>8){moving();await pause()}
   moving();
   // De cinq en cinq : un lecteur d'écran lit chaque changement.
   const percent=Math.floor(i/total*20)*5;if(percent!==told)say(told=percent);
   viewer.decode(new EncodedVideoChunk({type:s.key?'key':'delta',timestamp:micro(s.pts,video.scale),duration:micro(s.span,video.scale),data:await read(s)}));
  }
  let done=false;const flushed=viewer.flush().then(()=>writer.flush()).then(()=>{done=true},fail);
  while(!done){moving();await Promise.race([flushed,pause()])}
  if(!setup||!frames[0]?.key)return null;
  const heard:Uint8Array[]=[],hear=reader(file);for(const s of sound?.samples??[])heard.push(await hear(s));
  const light=new Blob(writeFilm(film,{frames,sound:heard,...goal,setup}) as BlobPart[]),again=await opened(light);
  // Elle remplace l'autre seulement si elle se relit en entier, avec sa durée et son son, et si elle pèse vraiment moins.
  return again&&again.video.samples.length===frames.length&&again.sound?.samples.length===sound?.samples.length&&Math.abs(lengthOf(again.video)-lengthOf(video))<.5&&light.size<file.size&&light.size<=maxFile.mp4?light:null;
 }catch{return null}
 finally{for(const one of [decoder,encoder])if(one&&one.state!=='closed')one.close()}
}
