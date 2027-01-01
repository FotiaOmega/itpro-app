// Des photos dessinées : un mur ou un ciel, un visage inventé et une plaque qui n'existe pas. Aucune vraie personne dans les essais.
// Une photo est un tableau de gris, un nombre de 0 (noir) à 255 (blanc) par point.
// « AB-123-CD », écrit avec la police DejaVu : 260 points de large, 55 de haut, un bit par point.
const wide=260,tall=55,ink=Buffer.from('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAfwAA/wAAAAA/gAAAAAAAAAAAAAAAA/wAP/+AAAAP/AB//gB//AAAAB//Af/4AAAAAAAAAAAAf8AD//4AAAP/wA//8Af/8AAAA//4H//wAAAAAAAAAAAH/AA///AAAD/8AP//gH//gAAAf/+B//+AAAAAAAAAAAB/4AP//wAAA//AD//4B//4AAAP//gf//wAAAAAAAAAAA/+AD8P+AAAP/wA+D/AYH+AAAH/D4H//+AAAAAAAAAAAP/gA/A/gAACD8AOAfwAAfgAAD/AGB+B/wAAAAAAAAAAD/8APwP4AAAA/AAAH8AAH4AAA/gAAfgP8AAAAAAAAAAB+/AD8D+AAAAPwAAA/AAB+AAAfwAAH4B/gAAAAAAAAAAfvwA/A/gAAAD8AAAPwAAfgAAH8AAB+AP4AAAAAAAAAAH5+APwPwAAAA/AAAD8AAP4AAB/AAAfgB+AAAAAAAAAAD8fgD//8AAAAPwAAB/AAP8AAAfgAAH4AfwAAAAAAAAAA/H4A//+AAAAD8AAAfgA/+AAAH4AAB+AH8AAAAAAAAAAPw/AP//AAAAA/AAAPwAP/AAAD+AAAfgB/AAAAAAAAAAH4PwD//8AAAAPwAAH8AD/8AAA/gAAH4AfwAAAAAAAAAB+D8A///g/8AD8AAD+AA//gf+P4AAB+AH8AAAAAAAAAA/g/gPwP4P/AA/AAB/AAAf4H/h+AAAfgB/AAAAAAAAAAPwH4D8B+D/wAPwAA/gAAB/B/4fgAAH4AfgAAAAAAAAAD//+A/Afw/8AD8AAfwAAAfwf+H8AAB+AP4AAAAAAAAAB///wPwH8P/AA/AAP4AAAD8H/h/AAAfgD+AAAAAAAAAAf//8D8B/AAAAPwAH8AAAA/AAAf4AAH4B/gAAAAAAAAAH///A/AfwAAAD8AD+AAAAfwAAD+ACB+A/wAAAAAAAAAD///4PwP8AAAA/AB/AACAH8AAA/4Bgfh/8AAAAAAAAAA/AB+D//+AAAP//g///A8H+AAAH//4H//+AAAAAAAAAAPwAfg///gAAD//4P//wP//gAAA//+B///AAAAAAAAAAH8AH8P//wAAA//+D//8D//wAAAH//gf//gAAAAAAAAAB/AA/D//4AAAP//g///A//4AAAA//4H//gAAAAAAAAAAfgAPw//wAAAD//4P//wP/4AAAAD/4B//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAAAAABgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA','base64');
export function blank(width=640,height=480){
  // Un hasard toujours pareil : l'essai ne change pas d'une fois à l'autre.
  let seed=7;const dice=()=>(seed=seed*16807%2147483647)/2147483647,gray=new Float32Array(width*height),cell=16,w=Math.ceil(width/cell)+2,spots=Float32Array.from({length:w*(Math.ceil(height/cell)+2)},()=>dice()*50-25);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const a=Math.floor(x/cell),b=Math.floor(y/cell),p=x/cell-a,q=y/cell-b,i=b*w+a;gray[y*width+x]=100+60*y/height+(spots[i]*(1-p)+spots[i+1]*p)*(1-q)+(spots[i+w]*(1-p)+spots[i+w+1]*p)*q}
  return {width,height,gray};
}
const paint=({width,height,gray},x,y,w,h,inside,tone)=>{for(let j=Math.max(0,Math.floor(y));j<Math.min(height,y+h);j++)for(let i=Math.max(0,Math.floor(x));i<Math.min(width,x+w);i++)if(inside((i+.5-x)/w,(j+.5-y)/h))gray[j*width+i]=tone};
const round=(u,v)=>(u-.5)**2+(v-.5)**2<=.25,full=()=>true;
export function face(photo,x,y,size){
  const k=size/60,oval=(a,b,c,d,tone)=>paint(photo,x+a*k,y+b*k,(c-a)*k,(d-b)*k,round,tone),bar=(a,b,c,d,tone)=>paint(photo,x+a*k,y+b*k,(c-a)*k,(d-b)*k,full,tone);
  oval(8,0,52,60,196);bar(12,16,26,19,110);bar(34,16,48,19,110);oval(14,20,27,29,92);oval(33,20,46,29,92);oval(26,24,34,42,214);bar(25,41,35,43,120);oval(19,46,41,53,112);return photo;
}
export function plate(photo,x,y,width){
  const height=width*tall/wide,rect=(a,b,w,h,tone)=>paint(photo,x+a*width,y+b*height,w*width,h*height,full,tone);
  rect(0,0,1,1,40);rect(.012,.05,.976,.9,236);rect(.012,.05,.08,.9,70);rect(.908,.05,.08,.9,70);
  // Chaque point de la photo prend la part d'encre de ce qu'il recouvre.
  const {gray}=photo,step=Math.max(1,Math.round(wide/width));
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    let dark=0;for(let b=0;b<step;b++)for(let a=0;a<step;a++){const n=Math.min(tall-1,Math.floor((j+(b+.5)/step)*wide/width))*wide+Math.min(wide-1,Math.floor((i+(a+.5)/step)*wide/width));dark+=ink[n>>3]>>(7-(n&7))&1}
    const at=Math.floor(y+j)*photo.width+Math.floor(x+i);if(dark)gray[at]+=(28-gray[at])*dark/step**2;
  }
  return photo;
}
// Un appareil photo n'est jamais parfaitement net. « light » : 1 en plein jour, moins à l'ombre.
export function shot({width,height,gray},light=1){
  const out=new Uint8Array(width*height),at=(x,y)=>gray[Math.min(height-1,Math.max(0,y))*width+Math.min(width-1,Math.max(0,x))];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){let sum=0;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)sum+=at(x+i,y+j)*(2-Math.abs(i))*(2-Math.abs(j));out[y*width+x]=Math.max(0,Math.min(255,Math.round(sum/16*light)))}
  return out;
}
