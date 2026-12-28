// Campagne de tests en masse : des cas tirés au hasard, toujours les mêmes pour une même graine.
// GRAINE=7 rejoue une autre série. ECHELLE=2 double le nombre de cas.
import {appendFileSync} from 'node:fs';
export const seed=Number(process.env.GRAINE??1),scale=Number(process.env.ECHELLE??1);
export function random(name){
  let h=seed*2654435761>>>0;for(const c of name)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
  const next=()=>{h=h+0x6d2b79f5>>>0;let t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296};
  const int=(a,b)=>a+Math.floor(next()*(b-a+1)),pick=list=>list[int(0,list.length-1)],chance=p=>next()<p;
  const guid=()=>'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g,()=>int(0,15).toString(16));
  const text=(max=20)=>Array.from({length:int(1,max)},()=>pick(alphabet)).join('');
  return {next,int,pick,chance,guid,text};
}
const alphabet=[...'abcdefgéèàçùÉ ABC 0123456789.,;:!?\'"<>&/\\=+-@#%()[]{}|~`^$*_€\n\t«»’\u00a0'];
const results=[];
// Un scénario : « times » cas. Un cas qui échoue est noté et n'arrête pas les autres.
export async function run(family,name,times,test){
  const total=Array.isArray(times)?times.length:Math.round(times*scale),r=random(name),failures=[],start=performance.now();
  for(let i=0;i<total;i++){
    try{await test(Array.isArray(times)?times[i]:r,i,r)}
    catch(e){failures.push({i,message:String(e?.message??e).slice(0,400)})}
  }
  const line={family,name,total,failed:failures.length,ms:Math.round(performance.now()-start),examples:failures.slice(0,3)};
  results.push(line);
  console.log((failures.length?'ÉCHEC ':'ok    ')+family+' · '+name+' : '+(total-failures.length)+'/'+total+' ('+line.ms+' ms)');
  for(const f of line.examples)console.log('        cas '+f.i+' : '+f.message.replace(/\s+/g,' '));
  if(process.env.BILAN)appendFileSync(process.env.BILAN,JSON.stringify(line)+'\n');
}
export const ok=(value,message)=>{if(!value)throw Error(message)};
export const eq=(a,b,message='')=>{if(!Object.is(a,b))throw Error(message+' : '+String(JSON.stringify(a)).slice(0,200)+' au lieu de '+String(JSON.stringify(b)).slice(0,200))};
// Des textes hostiles, connus de tous les outils de test de sécurité.
export const hostile=['<script>alert(1)</script>','"><img src=x onerror=alert(1)>',"' OR 1=1 --","'; DROP TABLE records; --",'" OR ""="','1); DELETE FROM records WHERE (1=1','${7*7}','{{7*7}}','<%= 7*7 %>','javascript:alert(1)','../../../../etc/passwd','..\\..\\windows\\win.ini','%00','\\u0000','%0d%0aSet-Cookie: x=1','=cmd|\'/C calc\'!A0','+1+1','@SUM(1)','-1+2','<svg/onload=alert(1)>','&lt;script&gt;','__proto__','constructor','toString','null','undefined','NaN','true','0x10','1e309','🔧🏠','株式会社','مرحبا','\u202eabc','a\u0301','ﬃ','İ','ß','\'\'','""','``','\\','\\\\','--','/*','*/','#',';','|| ls','&& id','$(id)','`id`','\r\nBcc: a@b.fr','(select 1)','x\' AND json_extract(payload,\'$.rev\')=1 --','UNION SELECT payload FROM records --'];
// Des contrôles faits à l'intérieur d'un scénario, comptés à part.
export function count(family,name,total){if(process.env.BILAN)appendFileSync(process.env.BILAN,JSON.stringify({family,name,total,failed:0,inside:true,examples:[]})+'\n')}
