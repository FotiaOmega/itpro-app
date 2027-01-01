import assert from 'node:assert/strict';
import test from 'node:test';
import {code128,readBars,readLine} from '../app/barcode.ts';
import {newRow} from '../app/kinds.ts';
import {findCode} from '../app/stock.ts';

// Un code-barres lu sur une photo, sans l'aide du navigateur : l'iPhone n'en a pas. Mesuré sur 362 photos publiques de codes-barres (TEST_REPORT.md).
// Ces images sont dessinées, avec ce qui arrive à une vraie photo : flou, grain, ombre, code penché, debout ou à l'envers.
const thin={L:['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011']};
thin.R=thin.L.map(c=>[...c].map(b=>1-b).join(''));thin.G=thin.R.map(c=>[...c].reverse().join(''));
const parity=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
const ean13=text=>'101'+[...text.slice(1,7)].map((d,i)=>thin[parity[text[0]][i]][d]).join('')+'01010'+[...text.slice(7)].map(d=>thin.R[d]).join('')+'101',ean8=text=>'101'+[...text.slice(0,4)].map(d=>thin.L[d]).join('')+'01010'+[...text.slice(4)].map(d=>thin.R[d]).join('')+'101';
const bars=widths=>widths.map((w,i)=>String(1-i%2).repeat(w)).join('');
const label=(text,wrong=0)=>{const pairs=/^(\d\d)+$/.test(text),values=pairs?[105,...text.match(/../g).map(Number)]:[104,...[...text].map(c=>c.charCodeAt(0)-32)],check=values.reduce((n,v,i)=>n+v*Math.max(1,i),0)%103;return [...values,(check+wrong)%103].map(v=>bars(code128[v])).join('')+'1100011101011'};
// Une photo : le fond d'une table, une étiquette blanche, puis le code. « tilt » : la pente, en degrés. « swell » : l'encre qui a bavé, en points de chaque côté d'une barre.
function shot(modules,{swell=0,unit=3,tall=150,tilt=0,blur=0,grain=0,shade=0,turn=0,ink=35,paper=225}={}){
  const wide=modules.length*unit,w=wide+160,h=tall+160,gray=new Float32Array(w*h).fill(90);let seed=11;const dice=()=>(seed=seed*16807%2147483647)/2147483647-.5,rad=tilt*Math.PI/180;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=(x-w/2)*Math.cos(rad)+(y-h/2)*Math.sin(rad)+wide/2,v=-(x-w/2)*Math.sin(rad)+(y-h/2)*Math.cos(rad)+tall/2;const bar=at=>at>=0&&at<wide&&modules[Math.floor(at/unit)]==='1';if(u>-45&&u<wide+45&&v>-25&&v<tall+25)gray[y*w+x]=v>=0&&v<tall&&(bar(u)||bar(u-swell)||bar(u+swell))?ink:paper}
  let img=gray;for(let pass=0;pass<blur;pass++){const next=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let sum=0,n=0;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const a=x+i,b=y+j;if(a>=0&&b>=0&&a<w&&b<h){sum+=img[b*w+a];n++}}next[y*w+x]=sum/n}img=next}
  const data=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)data[y*w+x]=Math.max(0,Math.min(255,img[y*w+x]*(1-shade*x/w)+dice()*grain));
  if(!turn)return {data,width:w,height:h};
  const spun=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(turn===180)spun[(h-1-y)*w+w-1-x]=data[y*w+x];else spun[x*h+h-1-y]=data[y*w+x];
  return turn===180?{data:spun,width:w,height:h}:{data:spun,width:h,height:w};
}
test('Un code de produit se lit, droit, penché, debout ou à l’envers',()=>{
  for(const [text,draw] of [['3017620422003',ean13],['4006381333931',ean13],['9780201379624',ean13],['96385074',ean8]])for(const how of [{},{tilt:12},{tilt:-15},{turn:90},{turn:180},{unit:2},{unit:6}])assert.equal(readBars(shot(draw(text),how)),text,text+' '+JSON.stringify(how));
  // Les douze chiffres imprimés d'un produit américain : pas de zéro devant.
  assert.equal(readBars(shot(ean13('0036000291452'))),'036000291452');
});
test('Le flou, le grain et l’ombre d’une vraie photo ne l’arrêtent pas',()=>{
  const code=ean13('3017620422003');for(const how of [{blur:3},{blur:2,grain:30},{shade:.6},{grain:60},{ink:95,paper:150},{blur:2,shade:.5,grain:20,tilt:6}])assert.equal(readBars(shot(code,how)),'3017620422003',JSON.stringify(how));
  // L'encre a bavé : les barres ont grossi, les blancs ont maigri d'autant.
  for(const text of ['3017620422003','4006381333931','7612345678900'])for(const swell of [1,1.5])assert.equal(readBars(shot(ean13(text),{unit:6,swell})),text,text+', encre de '+swell);
});
test('L’étiquette d’un fabricant se lit aussi, lettres ou chiffres',()=>{
  for(const text of ['SN-4521/AB','RB 15x21','Plaque-7','00371234567890','12345678'])for(const how of [{},{blur:1,grain:20},{turn:90},{tilt:8}])assert.equal(readBars(shot(label(text),how)),text,text+' '+JSON.stringify(how));
  // Chaque signe fait onze largeurs, et aucun ne ressemble à un autre.
  assert.equal(code128.length,106);assert.equal(new Set(code128.map(String)).size,106);assert.ok(code128.every(form=>form.reduce((n,w)=>n+w,0)===11));
});
test('Un doute ne choisit rien : ni faux chiffre de contrôle, ni photo sans code, ni lecture faite une seule fois',()=>{
  for(const wrong of ['3017620422004','4006381333930'])assert.equal(readBars(shot(ean13(wrong))),'',wrong);assert.equal(readBars(shot(ean8('96385075'))),'');for(const off of [1,50])assert.equal(readBars(shot(label('SN-4521/AB',off))),'','une étiquette dont le contrôle est faux');
  let seed=5;const dice=()=>(seed=seed*16807%2147483647)/2147483647;for(let n=0;n<12;n++)assert.equal(readBars({data:Uint8Array.from({length:300*200},(_,i)=>n%2?dice()*255:128+100*Math.sin(i/(n+2)+dice())),width:300,height:200}),'');
  assert.equal(readBars({data:new Uint8Array(40*40).fill(200),width:40,height:40}),'');assert.equal(readBars({data:new Uint8Array(0),width:0,height:0}),'');
  // Une seule ligne de la photo porte le code : elle ne suffit pas.
  const one=shot(ean13('3017620422003')),row=Math.round(one.height/2),lonely=new Uint8Array(one.width*400).fill(200);for(let y=199;y<=201;y++)lonely.set(one.data.slice(row*one.width,(row+1)*one.width),y*one.width);
  assert.deepEqual(readLine(one.data.slice(row*one.width,(row+1)*one.width)),['3017620422003']);assert.equal(readBars({data:lonely,width:one.width,height:400}),'');
});
test('Un code américain retrouve son article, avec ou sans le zéro que certains appareils ajoutent',()=>{
  const rows={more:{item:[{...newRow('item',{label:'Ruban',code:'036000291452'})},{...newRow('item',{label:'Colle',code:'0012'})}]}};
  assert.equal(findCode(rows,'0036000291452')?.label,'Ruban');assert.equal(findCode(rows,'036000291452')?.label,'Ruban');assert.equal(findCode(rows,'36000291452'),undefined,'un chiffre en moins n’est pas le même code');assert.equal(findCode(rows,'12'),undefined,'un code court garde ses zéros');assert.equal(findCode(rows,'03600029'),undefined,'un début de code ne choisit rien');
});
