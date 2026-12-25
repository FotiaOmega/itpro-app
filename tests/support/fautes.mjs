// Contrôle des tests : introduit une faute à la fois dans une copie du projet, puis vérifie qu'un test échoue.
// Usage : node tests/support/fautes.mjs liste.json
// {"tests":["tests/login.mjs"],"fautes":[["lib/login.ts","texte exact du code","texte fautif","ce que la faute casse"]]}
// Sans « tests », toute la suite est lancée pour chaque faute.
import {spawn} from 'node:child_process';
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {availableParallelism,tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
const {tests=['tests/*.mjs'],fautes}=JSON.parse(readFileSync(process.argv[2],'utf8'));
function copyProject(){
  const folder=mkdtempSync(join(tmpdir(),'burodepoche-fautes-'));
  for(const part of ['app','lib','db','drizzle','tests','public','scripts','worker','package.json','package-lock.json','tsconfig.json','wrangler.jsonc'])cpSync(join(root,part),join(folder,part),{recursive:true});
  symlinkSync(join(root,'node_modules'),join(folder,'node_modules'));
  return folder;
}
const suite=folder=>new Promise(done=>{
  // Un test raté peut laisser une minuterie en route : la suite s'arrête dès que ses tests sont finis.
  const child=spawn(process.execPath,['--import','tsx','--test','--test-force-exit','--test-reporter=tap',...tests],{cwd:folder,stdio:['ignore','pipe','ignore']});
  let output='';
  child.stdout.on('data',text=>{output+=text});
  child.on('close',code=>done({code,failed:[...output.matchAll(/^not ok \d+ - (.*)$/gm)].map(m=>m[1])}));
});
const waiting=fautes.map((faute,index)=>({faute,index})),lines=[];
let missed=0;
async function work(){
  const folder=copyProject();
  try{
    for(let next;(next=waiting.shift());){
      const [file,from,to,label]=next.faute,target=join(folder,file),source=readFileSync(target,'utf8'),found=source.split(from).length-1;
      if(found!==1){missed++;lines[next.index]='À CORRIGER  '+label+' : le texte est présent '+found+' fois dans '+file;continue}
      writeFileSync(target,source.replace(from,()=>to));
      const {code,failed}=await suite(folder);
      writeFileSync(target,source);
      if(!code)missed++;
      lines[next.index]=code?'attrapée    '+label+' → '+(failed[0]??'arrêt de la suite'):'MANQUÉE     '+label;
    }
  }finally{rmSync(folder,{recursive:true,force:true})}
}
// Une liste n'a de sens que si la suite passe sans aucune faute.
const clean=copyProject();
const {code,failed}=await suite(clean);
rmSync(clean,{recursive:true,force:true});
if(code)throw Error('La suite échoue déjà sans faute : '+failed.join(', '));
await Promise.all(Array.from({length:Math.max(1,Math.min(3,availableParallelism()-1))},work));
console.log(lines.join('\n')+'\n\n'+(fautes.length-missed)+' fautes attrapées sur '+fautes.length);
process.exitCode=missed?1:0;
