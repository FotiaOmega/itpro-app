// Lit une vidéo MP4 ou MOV, puis en écrit une neuve, sans bibliothèque, pour l'alléger sur l'appareil (« lighten.ts »). Aucune image ne se calcule ici : ce fichier dit
// où elles sont et quand elles passent, puis range des images réduites avec le son d'origine. Rien d'autre n'est repris : ni lieu, ni date, ni nom d'appareil.
import {lightFrom} from './papers';

type Bytes=Uint8Array;
type Box={type:string;at:number;from:number;to:number};
export type Sample={at:number;size:number;pts:number;span:number;key:boolean};
export type Track={scale:number;samples:Sample[];head:Bytes;times:Bytes;edits:Bytes|null};
export type Film={start:Bytes;video:Track&{width:number;height:number;codec:string;description:Bytes;turn:number[]};sound:(Track&{entry:Bytes})|null};
export type Frame={data:Bytes;pts:number;key:boolean};
const text=(b:Bytes,at:number)=>String.fromCharCode(...b.subarray(at,at+4)),viewOf=(b:Bytes)=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const broken=()=>Error('film');

// Les boîtes posées l'une après l'autre. Une taille impossible arrête tout : le fichier est coupé ou abîmé.
function boxes(b:Bytes,from=0,to=b.length):Box[]{
 const view=viewOf(b),list:Box[]=[];
 for(let at=from;at+8<=to;){
  const short=view.getUint32(at),head=short===1?16:8;if(at+head>to)throw broken();
  const size=short===1?Number(view.getBigUint64(at+8)):short||to-at;if(size<head||at+size>to)throw broken();
  list.push({type:text(b,at+4),at,from:at+head,to:at+size});at+=size;
 }
 return list;
}
export function splitFilm(b:Bytes){try{return boxes(b)}catch{return []}}
const maybe=(b:Bytes,box:Box,...path:string[]):Box|undefined=>path.reduce<Box|undefined>((x,type)=>x&&boxes(b,x.from,x.to).find(y=>y.type===type),box);
function need(b:Bytes,box:Box,...path:string[]):Box{const found=maybe(b,box,...path);if(!found)throw broken();return found}
// Un tableau de nombres de quatre octets, « wide » par ligne, après son nombre de lignes.
function rows(b:Bytes,box:Box|undefined,wide:number,skip=4):number[][]{
 if(!box)return [];
 const view=viewOf(b),from=box.from+skip+4;if(from>box.to)throw broken();
 const count=view.getUint32(from-4);if(count*wide*4>box.to-from)throw broken();
 return Array.from({length:count},(_,i)=>Array.from({length:wide},(_,j)=>view.getUint32(from+(i*wide+j)*4)));
}
const most=500_000;
function samplesOf(b:Bytes,stbl:Box,size:number):Sample[]{
 const view=viewOf(b),sizes=need(b,stbl,'stsz');if(sizes.to-sizes.from<12)throw broken();
 const same=view.getUint32(sizes.from+4),count=view.getUint32(sizes.from+8);if(!count||count>most)throw broken();
 const weights=same?Array<number>(count).fill(same):rows(b,sizes,1,8).map(([n])=>n);if(weights.length!==count)throw broken();
 const wide=maybe(b,stbl,'co64'),chunks=wide?rows(b,wide,2).map(([high,low])=>high*2**32+low):rows(b,need(b,stbl,'stco'),1).map(([n])=>n),per=rows(b,need(b,stbl,'stsc'),3);
 if(!per.length||per.some(([first,n,entry],i)=>entry!==1||!n||first<=(per[i-1]?.[0]??0)))throw broken();
 const starts:number[]=[];
 for(let chunk=0,rule=0;chunk<chunks.length&&starts.length<count;chunk++){
  while(per[rule+1]&&per[rule+1][0]<=chunk+1)rule++;
  for(let k=0,at=chunks[chunk];k<per[rule][1]&&starts.length<count;k++){starts.push(at);at+=weights[starts.length-1]}
 }
 // « signed » : un décalage négatif s'écrit en complément, quelle que soit la version annoncée.
 const signed=(n:number)=>n|0,spread=(list:number[][])=>{const all:number[]=[];for(const [n,value] of list){if(all.length+n>most)throw broken();for(let i=0;i<n;i++)all.push(value)}return all};
 const spans=spread(rows(b,need(b,stbl,'stts'),2)),shifts=spread(rows(b,maybe(b,stbl,'ctts'),2)),sync=maybe(b,stbl,'stss'),keys=new Set(rows(b,sync,1).map(([n])=>n));
 if(starts.length!==count||spans.length!==count||shifts.length&&shifts.length!==count)throw broken();
 let clock=0;
 return starts.map((at,i)=>{if(at+weights[i]>size)throw broken();const pts=clock+signed(shifts[i]??0);clock+=spans[i];return {at,size:weights[i],pts,span:spans[i],key:!sync||keys.has(i+1)}});
}
const hex=(n:number)=>n.toString(16).padStart(2,'0');
// Le nom que le navigateur attend pour ouvrir ces images : H.264 pour la plupart des téléphones, H.265 pour un iPhone récent.
function codecOf(type:string,d:Bytes){
 if(type==='avcC')return 'avc1.'+hex(d[1])+hex(d[2])+hex(d[3]);
 let flags=0;for(let i=0;i<32;i++)if(viewOf(d).getUint32(2)>>>i&1)flags+=2**(31-i);
 const more=Array.from(d.subarray(6,12));while(more.length&&!more[more.length-1])more.pop();
 return ['hvc1',['','A','B','C'][d[1]>>6]+(d[1]&31),flags.toString(16),(d[1]&32?'H':'L')+d[12],...more.map(n=>n.toString(16).toUpperCase())].join('.');
}
// Une boîte écrite, ses nombres, et la copie d'une boîte dont les dates passent à zéro.
const join=(parts:Bytes[])=>{const all=new Uint8Array(parts.reduce((sum,p)=>sum+p.length,0));let at=0;for(const p of parts){all.set(p,at);at+=p.length}return all};
const n32=(...list:number[])=>{const b=new Uint8Array(list.length*4),view=viewOf(b);list.forEach((n,i)=>view.setUint32(i*4,n));return b},n16=(...list:number[])=>{const b=new Uint8Array(list.length*2),view=viewOf(b);list.forEach((n,i)=>view.setUint16(i*2,n));return b};
const word=(s:string)=>Uint8Array.from(s,c=>c.charCodeAt(0)),pack=(type:string,...parts:Bytes[])=>{const body=join(parts);return join([n32(body.length+8),word(type),body])};
const dateless=(b:Bytes,box:Box)=>{const copy=b.slice(box.from,box.to);copy.fill(0,4,copy[0]?20:12);return copy};
// La fiche du son, réécrite à la façon MP4 : un fichier MOV la range autrement.
function soundEntry(b:Bytes,entry:Box):Bytes|null{
 if(entry.type!=='mp4a'||entry.to-entry.from<28)return null;
 const view=viewOf(b),version=view.getUint16(entry.from+8),inner=boxes(b,entry.from+28+([0,16,36][version]??0),entry.to),esds=[...inner,...inner.filter(x=>x.type==='wave').flatMap(x=>boxes(b,x.from,x.to))].find(x=>x.type==='esds');
 return esds&&version<2?pack('mp4a',new Uint8Array(6),n16(1),n32(0,0),b.slice(entry.from+16,entry.from+18),n16(16),n32(0),b.slice(entry.from+24,entry.from+28),b.slice(esds.at,esds.to)):null;
}
// « moov » : le sommaire, sans son en-tête. « size » : la taille du fichier entier. Rend null si la vidéo est abîmée, ou d'une sorte que l'on ne sait pas refaire.
export function readFilm(moov:Bytes,size:number):Film|null{
 try{
  const whole:Box={type:'moov',at:0,from:0,to:moov.length},start=need(moov,whole,'mvhd');let video:Film['video']|null=null,sound:Film['sound']=null,mute=true;
  // Des morceaux rangés à part, comme pour une vidéo en direct : un téléphone n'en écrit pas.
  if(maybe(moov,whole,'mvex'))return null;
  for(const trak of boxes(moov).filter(x=>x.type==='trak')){
   const kind=text(moov,need(moov,trak,'mdia','hdlr').from+8);if(kind!=='vide'&&kind!=='soun')continue;
   if(kind==='vide'?video:sound)continue;
   const head=dateless(moov,need(moov,trak,'tkhd')),times=dateless(moov,need(moov,trak,'mdia','mdhd')),scale=viewOf(times).getUint32(times[0]?20:12),stbl=need(moov,trak,'mdia','minf','stbl'),edits=maybe(moov,trak,'edts');
   const stsd=need(moov,stbl,'stsd'),entries=boxes(moov,stsd.from+8,stsd.to);if(!scale||head.length!==(head[0]?96:84))throw broken();
   const entry=entries[0],common={scale,head,times,edits:edits?moov.slice(edits.at,edits.to):null};
   if(kind==='soun'){mute=false;const ready=entries.length===1&&soundEntry(moov,entry);if(ready)sound={...common,entry:ready,samples:samplesOf(moov,stbl,size)};continue}
   if(entries.length!==1||!/^(avc1|hvc1|hev1)$/.test(entry.type))return null;
   const setup=boxes(moov,entry.from+78,entry.to).find(x=>x.type==='avcC'||x.type==='hvcC'),view=viewOf(moov);if(!setup||setup.to-setup.from<13)throw broken();
   const description=moov.slice(setup.from,setup.to),matrix=viewOf(head),from=head.length-44;
   video={...common,samples:samplesOf(moov,stbl,size),width:view.getUint16(entry.from+24),height:view.getUint16(entry.from+26),codec:codecOf(setup.type,description),description,turn:[0,1,3,4].map(i=>matrix.getInt32(from+i*4)/65536)};
  }
  // Un son que l'on ne sait pas ranger : mieux vaut garder la vidéo d'origine que la rendre muette.
  return video&&video.samples[0].key&&video.width&&video.height&&(mute||sound)?{start:dateless(moov,start),video,sound}:null;
 }catch{return null}
}
const ends=(samples:Sample[])=>samples.reduce((last,s)=>Math.max(last,s.pts+s.span),0);
export const lengthOf=({samples,scale}:Pick<Track,'samples'|'scale'>)=>(ends(samples)-samples.reduce((first,s)=>Math.min(first,s.pts),Infinity))/scale;

// Ce que devient la vidéo : 720 lignes au plus et un débit qui tient sous « limit ». Null : déjà légère, ou trop longue pour rester lisible.
export function aim({video,sound}:{video:Pick<Film['video'],'samples'|'scale'|'width'|'height'>;sound:Pick<Track,'samples'>|null},size:number,limit:number){
 const {width,height}=video,seconds=lengthOf(video),share=Math.min(1,1280/Math.max(width,height),720/Math.min(width,height)),even=(n:number)=>Math.max(2,Math.round(n*share/2)*2),goal={width:even(width),height:even(height)};
 if(size<=lightFrom||!(seconds>0))return null;
 const part=Math.min(1,goal.width*goal.height/(1280*720)),heard=(sound?.samples??[]).reduce((sum,s)=>sum+s.size,0),room=(limit*.92-heard)*8/seconds,bitrate=Math.floor(Math.min(2_500_000*part,room));
 return bitrate<900_000*part||bitrate*seconds/8+heard>size*.8?null:{...goal,bitrate};
}

// Les suites de valeurs égales s'écrivent une fois, avec leur nombre.
const runs=(list:number[])=>{const all:[number,number][]=[];for(const value of list){const last=all[all.length-1];if(last?.[1]===value)last[0]++;else all.push([1,value])}return all};
const list=(type:string,lines:number[][],version=0)=>pack(type,n32(version*2**24,lines.length),n32(...lines.flat()));
// « frames » et « sound » dans l'ordre du fichier. « setup » : la fiche des images neuves. Le sommaire passe devant : la vidéo démarre sans attendre la fin.
export function writeFilm({start,video,sound}:Film,made:{frames:Frame[];sound:Bytes[];width:number;height:number;setup:Bytes}):Bytes[]{
 const shown=made.frames.map(f=>f.pts).sort((a,b)=>a-b),end=ends(video.samples),spans=shown.map((pts,i)=>(shown[i+1]??end)-pts),shifts=made.frames.map((f,i)=>f.pts-shown[i]+shown[0]);
 const size=new Uint8Array(video.head);viewOf(size).setUint32(size.length-8,made.width*65536);viewOf(size).setUint32(size.length-4,made.height*65536);
 const entry=pack('avc1',new Uint8Array(6),n16(1),new Uint8Array(16),n16(made.width,made.height),n32(0x480000,0x480000,0),n16(1),new Uint8Array(32),n16(24,0xffff),pack('avcC',made.setup));
 const tracks=[{track:video,head:size,kind:'vide',entry,media:pack('vmhd',n32(1,0,0)),data:made.frames.map(f=>f.data),spans,keys:made.frames.flatMap((f,i)=>f.key?[[i+1]]:[]),shifts},
  ...(sound&&made.sound.length?[{track:sound,head:sound.head,kind:'soun',entry:sound.entry,media:pack('smhd',n32(0,0)),data:made.sound,spans:sound.samples.map(s=>s.span),keys:[],shifts:[]}]:[])];
 // Une demi-seconde d'images, puis une demi-seconde de son : la lecture avance sans faire d'allers-retours dans le fichier.
 const chunks=tracks.flatMap((t,which)=>{const groups:{which:number;half:number;data:Bytes[]}[]=[];let clock=0;t.data.forEach((data,i)=>{const half=Math.floor(clock*2/t.track.scale),last=groups[groups.length-1];if(last?.half===half)last.data.push(data);else groups.push({which,half,data:[data]});clock+=t.spans[i]});return groups}).sort((a,b)=>a.half-b.half||a.which-b.which);
 const first=pack('ftyp',word('isom'),n32(512),word('isomiso2avc1mp41'));
 const index=(from:number)=>{
  const starts:number[][][]=tracks.map(()=>[]),counts:number[][]=tracks.map(()=>[]);let at=from;
  for(const c of chunks){starts[c.which].push([at]);counts[c.which].push(c.data.length);at+=c.data.reduce((sum,d)=>sum+d.length,0)}
  return pack('moov',pack('mvhd',start),...tracks.map((t,i)=>{
   const order=runs(counts[i]);let chunk=1;const per=order.map(([n,each])=>{const line=[chunk,each,1];chunk+=n;return line});
   return pack('trak',pack('tkhd',t.head),...(t.track.edits?[t.track.edits]:[]),pack('mdia',pack('mdhd',t.track.times),pack('hdlr',n32(0,0),word(t.kind),new Uint8Array(13)),pack('minf',t.media,pack('dinf',pack('dref',n32(0,1),pack('url ',n32(1)))),
    pack('stbl',pack('stsd',n32(0,1),t.entry),list('stts',runs(t.spans)),...(t.shifts.some(n=>n)?[list('ctts',runs(t.shifts),t.shifts.some(n=>n<0)?1:0)]:[]),...(t.keys.length?[list('stss',t.keys)]:[]),
     list('stsc',per),pack('stsz',n32(0,0,t.data.length),n32(...t.data.map(d=>d.length))),list('stco',starts[i])))));
  }));
 };
 const weight=chunks.reduce((sum,c)=>sum+c.data.reduce((n,d)=>n+d.length,0),0);
 return [first,index(first.length+index(0).length+8),n32(weight+8),word('mdat'),...chunks.flatMap(c=>c.data)];
}
