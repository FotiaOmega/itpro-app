// Se fait sur l'appareil, avant l'envoi : le serveur ne garde pas une vidéo entière en mémoire.
// Une vidéo de téléphone porte le lieu, l'heure et le nom de l'appareil, comme une photo. Ces blocs sont vidés sur place, et marqués « libres » :
// rien ne bouge dans le fichier, donc ses images se retrouvent. Renvoie null si ce n'est pas une vidéo MP4 ou MOV entière.
const nameless=new Set(['udta','meta','uuid']),open=new Set(['moov','trak']);
export function cleanVideo(b:Uint8Array<ArrayBuffer>):Uint8Array<ArrayBuffer>|null{
  const view=new DataView(b.buffer,b.byteOffset,b.byteLength),name=(at:number)=>String.fromCharCode(...b.subarray(at,at+4));
  const seen=new Set<string>();
  const walk=(from:number,to:number,deep:boolean):boolean=>{
    for(let at=from;at<to;){
      if(at+8>to)return false;
      const short=view.getUint32(at),type=name(at+4);
      // « 1 » : la taille suit sur huit octets. « 0 » : le dernier bloc va jusqu'au bout.
      const head=short===1?16:8,size=short===1?at+16<=to?Number(view.getBigUint64(at+8)):0:short===0?to-at:short;
      if(size<head||at+size>to)return false;
      if(!deep)seen.add(type);
      if(nameless.has(type)){b.set([0x66,0x72,0x65,0x65],at+4);b.fill(0,at+head,at+size)}
      else if(open.has(type)&&!walk(at+head,at+size,true))return false;
      at+=size;
    }
    return true;
  };
  return b.length>12&&name(4)==='ftyp'&&walk(0,b.length,false)&&seen.has('moov')&&seen.has('mdat')?b:null;
}
