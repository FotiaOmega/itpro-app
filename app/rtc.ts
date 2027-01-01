import {inPieces,mostPhoto,pieces,rebuild} from './visio';

// Ce que les deux pages de la vidéo partagent dans le navigateur : trouver ses adresses, ouvrir la caméra, prendre une photo, la faire passer.

// Attend que l'appareil connaisse toutes ses adresses, trois secondes au plus. Sa description part alors en une seule fois, sans autre échange.
export const gathered=(pc:RTCPeerConnection)=>new Promise<string>(done=>{
 const end=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',look);done(pc.localDescription?.sdp??'')},look=()=>{if(pc.iceGatheringState==='complete')end()},timer=setTimeout(end,3000);
 pc.addEventListener('icegatheringstatechange',look);look();
});
// L'appareil photo du dos, en haute définition s'il le peut.
export const camera=()=>navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
export const microphone=async()=>(await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})).getAudioTracks()[0]??null;

// Une photo à la taille de la caméra, pas à celle de la vidéo, que le réseau réduit.
export async function still(video:HTMLVideoElement):Promise<Blob|null>{
 const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;
 if(!canvas.width||!canvas.height)return null;
 canvas.getContext('2d')!.drawImage(video,0,0);
 for(const quality of [.9,.75,.5]){
  const photo=await new Promise<Blob|null>(done=>canvas.toBlob(done,'image/jpeg',quality));
  if(photo&&photo.size<=mostPhoto)return photo;
 }
 return null;
}
export async function sendPhoto(channel:RTCDataChannel,photo:Blob){
 const parts=inPieces(new Uint8Array(await photo.arrayBuffer()));
 channel.bufferedAmountLowThreshold=pieces*8;channel.send(JSON.stringify({photo:photo.size}));
 for(const part of parts){
  // Le tuyau est plein : la suite attend qu'il se vide.
  if(channel.bufferedAmount>pieces*32)await new Promise<void>(done=>{const next=()=>{channel.removeEventListener('bufferedamountlow',next);channel.removeEventListener('close',next);done()};channel.addEventListener('bufferedamountlow',next);channel.addEventListener('close',next)});
  if(channel.readyState!=='open')return;
  channel.send(part);
 }
}
// Recolle les morceaux d'une photo. Ils viennent d'un autre appareil : une taille folle ou un morceau de trop ne donnent rien.
export function receiver({photo:arrived,bye}:{photo:(photo:Blob)=>void;bye:()=>void}){
 let size=0,parts:Uint8Array[]=[],count=0;
 return ({data}:MessageEvent<string|ArrayBuffer>)=>{
  if(data==='bye')return bye();
  if(typeof data==='string'){
   let told=0;try{told=Number((JSON.parse(data) as {photo?:number}).photo)}catch{/* Un message inconnu s'ignore. */}
   size=told>0&&told<=mostPhoto?told:0;parts=[];count=0;return;
  }
  if(!size)return;
  parts.push(new Uint8Array(data));count+=data.byteLength;
  if(count<size)return;
  const all=rebuild(parts,size);size=0;parts=[];
  if(all)arrived(new Blob([all],{type:'image/jpeg'}));
 };
}
