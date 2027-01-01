// Lit un code-barres sur une photo, sur l'appareil. L'iPhone, Firefox et Chrome sous Windows ne savent pas le faire eux-mêmes.
// EAN-13, EAN-8 et UPC-A, ceux des produits, et Code 128, celui des étiquettes de fabricant. Un QR code passe par « jsqr » (« ScanButton.tsx »).
// Une ligne de points se lit comme une règle : la place de chaque bord, puis la largeur de chaque barre et de chaque blanc.
export type Gray={data:ArrayLike<number>;width:number;height:number};
type Runs={widths:number[];dark:boolean};

// Les bords d'une ligne : à mi-hauteur entre un creux et une bosse. Une ombre ou un flou déplace les deux, pas leur milieu.
export function runsOf(line:ArrayLike<number>,fine=.14):Runs{
 let low=Infinity,high=-Infinity;for(let i=0;i<line.length;i++){low=Math.min(low,line[i]);high=Math.max(high,line[i])}
 const step=Math.max(4,(high-low)*fine),tops:number[]=[];
 // Les creux et les bosses, l'un après l'autre. Une vague plus petite que « step » est du bruit.
 let bottom=0,top=0,up:boolean|null=null;
 for(let i=1;i<line.length;i++){
  if(line[i]>line[top])top=i;if(line[i]<line[bottom])bottom=i;
  if(up!==false&&line[top]-line[i]>step){tops.push(top);bottom=i;up=false}
  else if(up!==true&&line[i]-line[bottom]>step){tops.push(bottom);top=i;up=true}
 }
 tops.push(up?top:bottom);
 const edges:number[]=[];
 for(let k=1;k<tops.length;k++){
  const from=tops[k-1],to=tops[k],half=(line[from]+line[to])/2,rising=line[to]>line[from];let i=from;
  while(i<to&&(rising?line[i+1]<half:line[i+1]>half))i++;
  edges.push(i+(half-line[i])/((line[i+1]-line[i])||1));
 }
 return {widths:edges.slice(1).map((e,i)=>e-edges[i]),dark:tops.length>1&&line[tops[1]]<line[tops[0]]};
}

// La forme la plus proche, ou -1 si aucune ne l'est assez, ou si deux le sont presque autant.
function nearest(widths:readonly number[],forms:readonly (readonly number[])[],modules:number,slack:number){
 const total=widths.reduce((n,w)=>n+w,0);let best=-1,first=Infinity,second=Infinity;
 forms.forEach((form,n)=>{const gap=form.reduce((sum,m,i)=>sum+Math.abs(widths[i]*modules/total-m),0);if(gap<first){second=first;first=gap;best=n}else if(gap<second)second=gap});
 return first<=slack&&second-first>.12?best:-1;
}
const spread=(text:string)=>text.split(' ').map(form=>[...form].map(Number));
const left=spread('3211 2221 2122 1411 1132 1231 1114 1312 1213 3112'),even=left.map(form=>[...form].reverse()),both=[...left,...even];
const firsts=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
const sound=(digits:number[])=>digits.reduceRight((sum,d,i)=>sum+d*((digits.length-1-i)%2?3:1),0)%10===0;
// « at » : la première barre. « half » : quatre chiffres de chaque côté, ou six.
function product(widths:readonly number[],at:number,half:4|6):string{
 const count=half*8+11,part=widths.slice(at,at+count);
 if(part.length<count)return '';
 const unit=part.reduce((n,w)=>n+w,0)/(half*14+11),middle=3+half*4,guards=[0,1,2,...[0,1,2,3,4].map(i=>middle+i),count-3,count-2,count-1];
 // Les repères font tous une barre de large, et un blanc entoure le code.
 if(guards.some(i=>part[i]<unit*.35||part[i]>unit*2)||(at>0&&widths[at-1]<unit*4)||(at+count<widths.length&&widths[at+count]<unit*4))return '';
 // L'encre élargit les barres et rétrécit les blancs d'autant : les repères disent de combien.
 const mean=(dark:number)=>{const list=guards.filter(i=>i%2===dark);return list.reduce((n,i)=>n+part[i],0)/list.length},ink=(mean(0)-mean(1))/2,clean=part.map((w,i)=>w+(i%2?ink:-ink));
 const digits:number[]=[];let shape='';
 for(let d=0;d<half*2;d++){
  const from=d<half?3+d*4:middle+5+(d-half)*4,n=nearest(clean.slice(from,from+4),d<half&&half===6?both:left,7,1.9);
  if(n<0)return '';
  digits.push(n%10);if(d<half)shape+=n<10?'L':'G';
 }
 if(half===6){const first=firsts.indexOf(shape);if(first<0)return '';digits.unshift(first)}
 // Un code américain à douze chiffres est un EAN-13 qui commence par zéro : ses chiffres imprimés n'ont pas ce zéro.
 return sound(digits)?digits.join('').replace(/^0(?=\d{12}$)/,''):'';
}

const forms=spread('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232');
export const code128=forms;
// Le dernier signe a une barre de plus, mais ses six premières largeurs suffisent à le reconnaître.
const signs=[...forms,[2,3,3,1,1,1]],end=forms.length;
function label(widths:readonly number[],at:number):string{
 const values:number[]=[];
 for(let i=at;i+6<=widths.length;i+=6){
  const part=widths.slice(i,i+6);
  const n=nearest(part,signs,11,2.1);
  if(n===end){
   const check=values.length>2?values.pop():-1;
   return check===values.reduce((sum,v,n)=>sum+v*Math.max(1,n),0)%103?words(values):'';
  }
  if(n<0||(values.length?n>102:n<103||at>0&&widths[at-1]<part.reduce((s,w)=>s+w,0)/11*4))return '';
  values.push(n);
 }
 return '';
}
// Trois alphabets : A et B pour les lettres, C pour deux chiffres à la fois. Un signe passe de l'un à l'autre, ou change le suivant seulement.
function words([start,...rest]:number[]):string{
 let set='ABC'[start-103],once='',text='';
 for(const v of rest){
  const now=once||set;once='';
  if(now==='C'){if(v<100)text+=String(v).padStart(2,'0');else if(v===100)set='B';else if(v===101)set='A'}
  else if(v<96)text+=String.fromCharCode(now==='A'&&v>=64?v-64:v+32);
  else if(v===98)once=now==='A'?'B':'A';
  else if(v===99)set='C';
  else if(v===100&&now==='A')set='B';
  else if(v===101&&now==='B')set='A';
 }
 return text;
}
// Tous les codes d'une ligne, lue dans les deux sens.
export function readLine(line:ArrayLike<number>,fine?:number):string[]{
 const {widths,dark}=runsOf(line,fine),found:string[]=[];
 for(const [list,starts] of [[widths,dark?0:1],[[...widths].reverse(),(widths.length-1)%2===(dark?0:1)?0:1]] as const)for(let at=starts;at+20<list.length;at+=2){
  const code=product(list,at,6)||product(list,at,4)||label(list,at);
  if(code){found.push(code);break}
 }
 return found;
}
// Plusieurs lignes à travers la photo, du milieu vers les bords. Un code ne compte que si deux lignes, à plus de neuf points l'une de l'autre, lisent la même chose : une erreur ne se répète pas.
// D'abord les contrastes francs. Une photo floue ou sombre repasse avec des écarts plus petits, sur des lignes plus épaisses.
const passes=[[.14,1],[.07,2],[.04,4],[.22,1]] as const,apart=9;
export function readBars({data,width,height}:Gray):string{
 const votes=new Map<string,number>(),lines=96;
 for(const [fine,thick] of passes)for(let n=0;n<lines;n++)for(const flat of [true,false]){
  const long=flat?width:height,wide=flat?height:width,place=Math.round(wide*(.5+(n%2?1:-1)*Math.ceil(n/2)/lines*.94)),line=new Float32Array(long);
  for(let i=0;i<long;i++){let sum=0;for(let d=-thick;d<=thick;d++){const across=Math.min(wide-1,Math.max(0,place+d));sum+=flat?data[across*width+i]:data[i*width+across]}line[i]=sum/(thick*2+1)}
  for(const code of readLine(line,fine)){const seen=votes.get(flat+code)??place;if(Math.abs(place-seen)>apart)return code;votes.set(flat+code,seen)}
 }
 return '';
}
