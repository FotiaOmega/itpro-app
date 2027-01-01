// Repère les visages et les plaques d'immatriculation sur une photo, sur l'appareil : rien ne part, et personne n'est reconnu.
// C'est la méthode de Viola et Jones, avec deux modèles libres d'OpenCV (« scripts/reperes.mjs »). Une fenêtre parcourt la photo à toutes les tailles ;
// à chaque étape, elle compare des rectangles clairs et sombres, et s'arrête au premier doute. Ce n'est qu'une proposition : l'artisan vérifie.
import type {Blur} from './promo';

export type Box={x:number;y:number;w:number;h:number};
// « f » : les formes (inclinée ou non, puis x, y, largeur, hauteur et poids de chaque rectangle). « s » : les étapes (seuil, puis ses arbres : questions, réponses).
export type Model={w:number;h:number;f:number[][];s:[number,[number[],number[]][]][]};
export type Models={visage:Model;plaque:Model};

// La même photo, plus petite : chaque point est la moyenne de ses quatre voisins, selon sa distance à chacun.
function shrink(gray:Uint8Array,width:number,height:number,w:number,h:number){
 if(w===width&&h===height)return gray;
 const out=new Uint8Array(w*h),left=new Int32Array(w),part=new Float32Array(w);
 for(let x=0;x<w;x++){const at=Math.min(width-1,Math.max(0,(x+.5)*width/w-.5));left[x]=Math.min(width-2,Math.floor(at));part[x]=at-left[x]}
 for(let y=0;y<h;y++){
  const at=Math.min(height-1,Math.max(0,(y+.5)*height/h-.5)),top=Math.min(height-2,Math.floor(at)),down=at-top,row=top*width;
  for(let x=0;x<w;x++){const a=row+left[x],b=a+width,p=part[x],high=gray[a]+(gray[a+1]-gray[a])*p,low=gray[b]+(gray[b+1]-gray[b])*p;out[y*w+x]=Math.round(high+(low-high)*down)}
 }
 return out;
}
// Les sommes de tout ce qui est au-dessus et à gauche d'un point : la somme d'un rectangle se lit alors en quatre nombres, quelle que soit sa taille.
// « slant » fait de même pour un rectangle incliné d'un demi-angle droit.
export function sums(gray:Uint8Array,w:number,h:number,slanted:boolean){
 const line=w+1,plain=new Int32Array(line*(h+1)),square=new Float64Array(line*(h+1)),slant=slanted?new Int32Array(line*(h+1)):plain;
 for(let y=1;y<=h;y++){
  let sum=0,power=0;
  for(let x=1;x<=w;x++){const v=gray[(y-1)*w+x-1],i=y*line+x;sum+=v;power+=v*v;plain[i]=plain[i-line]+sum;square[i]=square[i-line]+power}
 }
 if(slanted)for(let y=1;y<=h;y++)for(let x=0;x<=w;x++){
  const i=y*line+x,here=x?gray[(y-1)*w+x-1]:0,above=x&&y>1?gray[(y-2)*w+x-1]:0;
  slant[i]=(x?slant[i-line-1]:0)+(x<w?slant[i-line+1]-(y>1?slant[i-2*line]:0):0)+here+above;
  if(!x)slant[i]=slant[i-line+1];
 }
 return {line,plain,square,slant};
}
// Plusieurs fenêtres voisines pour une même chose : elle est sûre. Leur moyenne en fait une seule zone. Une fenêtre isolée est un hasard.
export function group(found:Box[],near:number):Box[]{
 const sets:Box[][]=[];
 for(const box of found){
  const like=(o:Box)=>{const gap=.1*(Math.min(box.w,o.w)+Math.min(box.h,o.h));return Math.abs(box.x-o.x)<=gap&&Math.abs(box.y-o.y)<=gap&&Math.abs(box.x+box.w-o.x-o.w)<=gap&&Math.abs(box.y+box.h-o.y-o.h)<=gap};
  const same=sets.filter(set=>set.some(like));
  for(const set of same)sets.splice(sets.indexOf(set),1);
  sets.push([...same.flat(),box]);
 }
 return sets.filter(set=>set.length>near).map(set=>{const mean=(of:(b:Box)=>number)=>set.reduce((sum,b)=>sum+of(b),0)/set.length;return {x:mean(b=>b.x),y:mean(b=>b.y),w:mean(b=>b.w),h:mean(b=>b.h)}});
}
// Un modèle mis à plat, en longues listes de nombres : des millions de fenêtres passent par là, et chaque détour se paierait en secondes sur un téléphone.
// « trees » : où commencent les questions et les réponses de chaque arbre. « most » : trois rectangles au plus par forme.
const most=3;
function flatten({f,s}:Model){
 const nodes=s.flatMap(([,trees])=>trees.map(([asks])=>asks.length/4)),ask=s.flatMap(([,trees])=>trees.flatMap(([asks])=>asks)),answer=Float64Array.from(s.flatMap(([,trees])=>trees.flatMap(([,answers])=>answers)));
 const pick=(n:number)=>ask.filter((_,i)=>i%4===n),starts=new Int32Array(nodes.length+1),first=new Int32Array(s.length+1),weight=new Float64Array(f.length*most);
 nodes.forEach((n,i)=>{starts[i+1]=starts[i]+n});s.forEach(([,trees],i)=>{first[i+1]=first[i]+trees.length});
 f.forEach(([,...rects],i)=>{for(let r=0;r*5<rects.length;r++)weight[i*most+r]=rects[r*5+4]});
 return {low:Int32Array.from(pick(0)),high:Int32Array.from(pick(1)),shape:Int32Array.from(pick(2)),limit:Float64Array.from(pick(3)),answer,starts,first,weight,floors:Float64Array.from(s.map(([floor])=>floor)),tilted:Uint8Array.from(f.map(([tilt])=>tilt)),count:s.length};
}
// « rest » : une respiration entre deux tailles, pour que l'écran réponde pendant la recherche.
export async function spot(gray:Uint8Array,width:number,height:number,model:Model,{step=1.1,least=24,near=2,rest=async()=>{}}={}):Promise<Box[]>{
 const {w,h,f}=model,{low,high,shape,limit,answer,starts,first,weight,floors,tilted,count}=flatten(model),found:Box[]=[],slanted=tilted.includes(1),corners=new Int32Array(f.length*most*4),area=(w-2)*(h-2);
 for(let scale=1;;scale*=step){
  const boxW=Math.round(w*scale),boxH=Math.round(h*scale);
  if(boxW>width||boxH>height)break;
  if(boxW<least)continue;
  await rest();
  const sw=Math.round(width/scale),sh=Math.round(height/scale),{line,plain,square,slant}=sums(shrink(gray,width,height,sw,sh),sw,sh,slanted);
  // Chaque rectangle devient quatre places dans le tableau des sommes, valables pour toute la photo à cette taille.
  f.forEach(([tilt,...rects],i)=>{for(let r=0;r*5<rects.length;r++){
   const [x,y,rw,rh]=rects.slice(r*5,r*5+4);
   corners.set(tilt?[x+line*y,x-rh+line*(y+rh),x+rw+line*(y+rw),x+rw-rh+line*(y+rw+rh)]:[x+line*y,x+rw+line*y,x+line*(y+rh),x+rw+line*(y+rh)],(i*most+r)*4);
  }});
  const a=1+line,b=w-1+line,c=1+line*(h-1),d=w-1+line*(h-1),jump=scale>2?1:2;
  // Le nombre d'étapes passées : toutes, et la fenêtre montre ce qu'on cherche.
  const passes=(at:number)=>{
   const sum=plain[at+a]-plain[at+b]-plain[at+c]+plain[at+d],spread=area*(square[at+a]-square[at+b]-square[at+c]+square[at+d])-sum*sum;
   // Une zone unie, comme un mur ou le ciel, n'a rien à montrer.
   if(spread<=100*area*area)return 0;
   const light=1/Math.sqrt(spread);
   for(let stage=0;stage<count;stage++){
    let score=0;
    for(let tree=first[stage];tree<first[stage+1];tree++){
     const root=starts[tree];let node=0;
     do{
      const ask=root+node,one=shape[ask],from=tilted[one]?slant:plain;let value=0;
      for(let r=one*most;r<one*most+most&&weight[r]!==0;r++){const k=r*4;value+=(from[at+corners[k]]-from[at+corners[k+1]]-from[at+corners[k+2]]+from[at+corners[k+3]])*weight[r]}
      node=value*light<limit[ask]?low[ask]:high[ask];
     }while(node>0);
     // Un arbre a toujours une réponse de plus que de questions.
     score+=answer[root+tree-node];
    }
    if(score<floors[stage])return stage;
   }
   return count;
  };
  for(let y=0;y<=sh-h;y+=jump)for(let x=0;x<=sw-w;x+=jump){const stages=passes(y*line+x);if(stages===count)found.push({x:Math.round(x*scale),y:Math.round(y*scale),w:boxW,h:boxH});else if(!stages)x+=jump}
 }
 return group(found,near);
}
// Une même chose ne se cache pas deux fois. Les lettres d'une plaque ressemblent parfois à deux yeux : la plaque passe d'abord, et sa zone les contient.
// Une plaque ne disparaît que dans une zone aussi longue qu'elle. « ratio » : la largeur de la photo divisée par sa hauteur.
export function distinct(list:Blur[],ratio:number):Blur[]{
 const inside=(a:Blur,b:Blur)=>Math.abs(a.x-b.x)<=b.r&&Math.abs(a.y-b.y)/ratio<=(b.h??b.r)&&(!a.h||Math.abs(a.x-b.x)+a.r<=b.r),kept:Blur[]=[];
 for(const zone of [...list].sort((a,b)=>+!a.h-+!b.h||b.r-a.r))if(!kept.some(k=>inside(zone,k)))kept.push(zone);
 return kept;
}
// Ce qu'il faut cacher, avec une marge : ni un menton, ni un bout de plaque ne doit dépasser. Une plaque donne une zone large (« h »), un visage un rond.
// Un pas plus fin pour les plaques : mesuré sur 108 photos de voitures européennes, 107 plaques sont alors cachées en entier, et une zone sur deux photos est de trop.
export async function zones(gray:Uint8Array,width:number,height:number,{visage,plaque}:Models,rest?:()=>Promise<void>):Promise<Blur[]>{
 const part=({x,y,w,h}:Box,side:number,tall?:number):Blur=>({x:(x+w/2)/width,y:(y+h/2)/height,r:side/width,...(tall&&{h:tall/width}),found:true});
 const plates=(await spot(gray,width,height,plaque,{step:1.05,least:40,rest})).map(b=>part(b,b.w*.7,b.h*.75)),faces=(await spot(gray,width,height,visage,{rest})).map(b=>part(b,b.w*.7));
 return distinct([...plates,...faces],width/height);
}

// Dans la page : une image s'ouvre, puis se cherche en gris, à huit cents points de large au plus. Les modèles ne se chargent qu'à la première photo.
export const loadImage=(url:string)=>new Promise<HTMLImageElement>((done,fail)=>{const image=new Image();image.onload=()=>done(image);image.onerror=()=>fail(Error('image'));image.src=url});
// « null » : la recherche n'a pas pu se faire. L'artisan cache alors tout lui-même.
export async function toHide(image:HTMLImageElement):Promise<Blur[]|null>{
 const models=await import('./reperes.json').then(file=>file.default as unknown as Models,()=>null);if(!models)return null;
 const {naturalWidth,naturalHeight}=image,scale=Math.min(1,800/Math.max(naturalWidth,naturalHeight)),w=Math.round(naturalWidth*scale),h=Math.round(naturalHeight*scale),board=document.createElement('canvas'),pen=board.getContext('2d',{willReadFrequently:true})!;
 board.width=w;board.height=h;pen.imageSmoothingQuality='high';pen.drawImage(image,0,0,w,h);
 const {data}=pen.getImageData(0,0,w,h),gray=new Uint8Array(w*h);for(let i=0;i<gray.length;i++)gray[i]=Math.round(data[i*4]*.299+data[i*4+1]*.587+data[i*4+2]*.114);
 return zones(gray,w,h,models,()=>new Promise(done=>setTimeout(done)));
}
