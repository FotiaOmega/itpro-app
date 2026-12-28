import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {basename,dirname,join} from 'node:path';
import {inspect,rows} from './archive';
import {differences,fresh,inTemp,migrationsOf,plan,planOf,read,type Wrangler} from './base';
import {photoFolder,restorePhotos} from './photos';
import {unseal} from './vault';

// Ouvre une copie et recrée la base avec les vraies commandes de Cloudflare, puis compare chaque fiche.
// Sans « base », dans une base jetable de l'ordinateur. Avec un nom, dans cette base en ligne, qui doit être neuve et dans l'Union européenne.
export async function restore({wrangler,file,identity,project,base}:{wrangler:Wrangler;file:string;identity:string;project:string;base?:string}){
  if(!existsSync(file))throw new Error(`La copie ${file} n’existe pas.`);
  const box=readFileSync(file),text=await unseal(box,identity),at=text.match(/^-- Copie de secours de Burodepoche, faite le (\S+)\. /)?.[1];
  if(!at)throw new Error('Ce fichier s’ouvre, mais ce n’est pas une copie de Burodepoche.');
  const source=fresh(text),{counts,problems}=await inspect(source);
  const migrations=migrationsOf(source.prepare('SELECT name FROM d1_migrations ORDER BY id').all() as {name:string}[],join(project,'drizzle'));
  return inTemp(async temp=>{
    const drizzle=join(temp,'drizzle'),config=join(temp,'wrangler.json'),name=base??'DB',online=!!base,where=online?'--remote':'--local';
    const settings=(d1_databases:object[])=>writeFileSync(config,JSON.stringify({name:'restauration',compatibility_date:'2026-05-15',d1_databases}));
    let id='';
    if(online){
      settings([]);
      const found=JSON.parse(await wrangler(config,'d1','info',name,'--json')) as {uuid:string;jurisdiction?:string|null};
      if(found.jurisdiction!=='eu')throw new Error(`La base ${name} n’est pas limitée à l’Union européenne, et cela ne se change plus. Crée une autre base avec --jurisdiction=eu.`);
      id=found.uuid;
    }
    settings([{binding:'DB',database_name:base??'restauration',database_id:id||'00000000-0000-4000-8000-000000000000',migrations_dir:'drizzle'}]);
    if(online){
      const [{results}]=JSON.parse(await wrangler(config,'d1','execute',name,where,'--json','--command',plan)) as {results:unknown[]}[];
      if(results.length)throw new Error(`La base ${name} n’est pas vide. Une copie ne va que dans une base neuve.`);
    }
    mkdirSync(drizzle);
    for(const {name,sql} of migrations)writeFileSync(join(drizzle,name),sql);
    await wrangler(config,'d1','migrations','apply',name,where);
    const data=rows(source),lines=join(temp,'lignes.sql');
    // Wrangler refuse un fichier vide : la copie d'une base sans aucune entreprise n'a rien à remettre.
    if(data){
      writeFileSync(lines,data);
      await wrangler(config,'d1','execute',name,where,'--yes','--file',lines);
    }
    const back=await read({wrangler,config,name,online,drizzle},temp);
    if(rows(back.copy)!==data)throw new Error('La base restaurée est différente de la copie. Ne t’en sers pas.');
    const moved=differences(planOf(source),planOf(back.copy));
    if(moved.length)problems.push(`Les migrations du projet ont changé depuis cette copie : ${moved.join(', ')}.`);
    // Une base jetable vérifie seulement que chaque photo s'ouvre. Une base en ligne les remet aussi dans leur rangement.
    const photos=await restorePhotos({wrangler,config,source,folder:photoFolder(dirname(file),!/burodepoche-local-/.test(basename(file))),online,identity,temp});
    return {at,counts,problems:[...new Set([...noted(file,box),...problems,...back.problems,...photos.problems])],id,...(photos.kept&&{photos:photos.kept})};
  });
}

// Ce que le résumé disait déjà, s'il est encore à côté de la copie.
function noted(file:string,box:Uint8Array){
  const note=file.replace(/\.sql\.age$/,'.json');
  if(note===file||!existsSync(note))return [];
  try{
    const {sha256,problems}=JSON.parse(readFileSync(note,'utf8')) as {sha256:string;problems:string[]};
    return sha256===createHash('sha256').update(box).digest('hex')?problems:['Le résumé à côté de cette copie n’est pas le sien.',...problems];
  }catch{return ['Le résumé à côté de cette copie est illisible.']}
}
