// Contrôle des tests : introduit une faute à la fois dans une copie du projet, puis vérifie qu'un test échoue.
// Usage : node tests/support/fautes.mjs liste.json
// {"tests":["tests/login.mjs"],"fautes":[["lib/login.ts","texte exact du code","texte fautif","ce que la faute casse"]]}
// Sans « tests », toute la suite est lancée pour chaque faute.
import {spawn} from 'node:child_process';
import {cpSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {availableParallelism,tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
const {tests,fautes}=JSON.parse(readFileSync(process.argv[2],'utf8'));
const files=tests??readdirSync(join(root,'tests')).filter(name=>name.endsWith('.mjs')).map(name=>'tests/'+name);
// Le projet copié et les fichiers temporaires de ses tests, effacés ensemble : une faute casse parfois le nettoyage lui-même.
function copyProject(){
  const room=mkdtempSync(join(tmpdir(),'burodepoche-fautes-')),folder=join(room,'projet');
  for(const part of [folder,join(room,'temp')])mkdirSync(part);
  for(const part of ['app','lib','db','docs','drizzle','tests','public','scripts','worker','README.md','package.json','package-lock.json','tsconfig.json','wrangler.jsonc'])cpSync(join(root,part),join(folder,part),{recursive:true});
  symlinkSync(join(root,'node_modules'),join(folder,'node_modules'));
  return room;
}
// Un fichier de tests à la fois, jusqu'au premier test raté : la faute est attrapée, le reste n'apprend rien de plus.
// Sans cet arrêt, une minuterie laissée en route par le test raté ferait attendre une minute.
const run=(room,file)=>new Promise(done=>{
  const temp=join(room,'temp'),env={...process.env,TMPDIR:temp,TEMP:temp,TMP:temp};
  const child=spawn(process.execPath,['--import','tsx','--test-reporter=tap',file],{cwd:join(room,'projet'),env,stdio:['ignore','pipe','ignore']});
  let output='',failed;
  child.stdout.on('data',text=>{
    output+=text;
    failed??=/^not ok \d+ - (.*)\n/m.exec(output)?.[1];
    if(failed)child.kill('SIGKILL');
  });
  child.on('close',code=>done(failed??(code===0?'':'arrêt de '+file)));
});
async function suite(room){
  for(const file of files){const failed=await run(room,file);if(failed)return failed}
  return '';
}
const waiting=fautes.map((faute,index)=>({faute,index})),lines=[];
let missed=0;
async function work(){
  const room=copyProject();
  try{
    for(let next;(next=waiting.shift());){
      const [file,from,to,label]=next.faute,target=join(room,'projet',file),source=readFileSync(target,'utf8'),found=source.split(from).length-1;
      if(found!==1){missed++;lines[next.index]='À CORRIGER  '+label+' : le texte est présent '+found+' fois dans '+file;continue}
      writeFileSync(target,source.replace(from,()=>to));
      const failed=await suite(room);
      writeFileSync(target,source);
      if(!failed)missed++;
      lines[next.index]=failed?'attrapée    '+label+' → '+failed:'MANQUÉE     '+label;
    }
  }finally{rmSync(room,{recursive:true,force:true})}
}
// Une liste n'a de sens que si la suite passe sans aucune faute.
const clean=copyProject();
const broken=await suite(clean);
rmSync(clean,{recursive:true,force:true});
if(broken)throw Error('La suite échoue déjà sans faute : '+broken);
await Promise.all(Array.from({length:Math.max(1,Math.min(3,availableParallelism()-1))},work));
console.log(lines.join('\n')+'\n\n'+(fautes.length-missed)+' fautes attrapées sur '+fautes.length);
process.exitCode=missed?1:0;
