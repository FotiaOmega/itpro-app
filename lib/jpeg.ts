// Une photo de téléphone porte souvent le lieu, l'heure et le nom de l'appareil, et parfois une vidéo collée à la fin.
// Seuls restent les blocs qui servent à dessiner l'image. Renvoie null si ce n'est pas un JPEG entier.
export function cleanJpeg(b:Uint8Array):Uint8Array<ArrayBuffer>|null{
  if(b.length<4||b[0]!==0xff||b[1]!==0xd8)return null;
  const kept=[b.subarray(0,2)];
  let at=2,frame=false,drawn=false;
  for(;;){
    // Des octets « FF » de remplissage peuvent précéder un bloc.
    while(b[at]===0xff&&b[at+1]===0xff)at++;
    // « FF D9 » : la vraie fin. Ce qui suit n'est pas repris.
    if(drawn&&b[at]===0xff&&b[at+1]===0xd9){kept.push(b.subarray(at,at+2));break}
    if(at+4>b.length||b[at]!==0xff||b[at+1]===0xd9)return null;
    const mark=b[at+1],size=b[at+2]*256+b[at+3],end=at+2+size;
    // Sous « C0 », ou de « D0 » à « D8 » : pas un bloc.
    if(mark<0xc0||mark>=0xd0&&mark<=0xd8||size<2||end>b.length)return null;
    // SOF : la taille de l'image. DHT, JPG et DAC portent un numéro voisin sans en être un.
    if(mark>=0xc0&&mark<=0xcf&&![0xc4,0xc8,0xcc].includes(mark))frame=(b[at+5]||b[at+6])>0&&(b[at+7]||b[at+8])>0;
    // JFIF, le profil de couleurs et le bloc d'Adobe changent les couleurs. Les autres blocs d'application et les commentaires sont enlevés.
    const color=mark===0xe0||mark===0xee||mark===0xe2&&String.fromCharCode(...b.subarray(at+4,at+15))==='ICC_PROFILE';
    if(color||!(mark>=0xe0&&mark<=0xef)&&mark!==0xfe)kept.push(b.subarray(at,end));
    at=end;
    if(mark!==0xda)continue;
    if(!frame)return null;
    // Le dessin lui-même. Dedans, « FF » est suivi d'un zéro ou d'un repère : tout autre « FF » ouvre un bloc, vérifié comme les premiers.
    // « indexOf » saute d'un « FF » au suivant : le serveur a peu de temps de calcul par demande.
    let stop=b.indexOf(0xff,at);
    while(stop>=0&&stop+1<b.length&&(b[stop+1]===0||b[stop+1]>=0xd0&&b[stop+1]<=0xd7))stop=b.indexOf(0xff,stop+2);
    if(stop<0||stop+1>=b.length)return null;
    kept.push(b.subarray(at,stop));at=stop;drawn=true;
  }
  const clean=new Uint8Array(kept.reduce((n,part)=>n+part.length,0));
  let to=0;for(const part of kept){clean.set(part,to);to+=part.length}
  return clean;
}
