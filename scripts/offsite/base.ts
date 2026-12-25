import {existsSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import type {DatabaseSync} from 'node:sqlite';
import {compose,inspect,open,present} from './archive';

// Une commande de Wrangler avec sa configuration : rend ce qu'elle affiche, ou s'arrête avec son message.
export type Wrangler=(config:string,...args:string[])=>Promise<string>;
// Une base, en ligne ou sur l'ordinateur, et le dossier des migrations qui l'ont construite.
export type Base={wrangler:Wrangler;config:string;name:string;online:boolean;drizzle:string};
type Plan={name:string;sql:string}[];

// Le plan de la base : ses tables, ses index et ses verrous, sans ceux que SQLite et Cloudflare ajoutent.
export const plan="SELECT name,sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*'";
export const planOf=(db:DatabaseSync)=>db.prepare(plan).all() as Plan;

// Lit une base entière et la rend en un seul texte SQL, déjà rouvert et vérifié. La base passe en clair dans « folder », à effacer ensuite.
export async function read({wrangler,config,name,online,drizzle}:Base,folder:string){
  const where=online?'--remote':'--local',file=join(folder,'donnees.sql');
  const ask=async(...questions:string[])=>JSON.parse(await wrangler(config,'d1','execute',name,where,'--json','--command',questions.join(';')));
  const [{results:known},{results:applied}]=await ask(plan,'SELECT name FROM d1_migrations ORDER BY id') as [{results:Plan},{results:{name:string}[]}];
  // Une table qui manque alors que sa migration est passée se voit plus bas, en comparant les plans.
  const copied=[...present(known),'d1_migrations'],total='SELECT '+copied.map(table=>`(SELECT COUNT(*) FROM ${table})`).join('+')+' AS total';
  // L'heure vient de la base : une horloge déréglée sur l'ordinateur ferait effacer de bonnes copies.
  const [{results:[before]}]=await ask(total+",strftime('%Y-%m-%dT%H:%M:%SZ','now') AS at") as [{results:{total:number;at:string}[]}];
  const migrations=migrationsOf(applied,drizzle).map(({name,sql})=>`-- Migration ${name}\n`+sql);
  const bookmark=online?(JSON.parse(await wrangler(config,'d1','time-travel','info',name,'--json')) as {bookmark:string}).bookmark:'';
  await wrangler(config,'d1','export',name,where,'--no-schema',...copied.flatMap(table=>['--table',table]),'--output',file);
  const ledger=known.find(part=>part.name==='d1_migrations')?.sql+';';
  const text=compose({at:before.at,bookmark,schema:[ledger,...migrations],data:readFileSync(file,'utf8')}),copy=fresh(text);
  const {counts,problems}=await inspect(copy),differs=differences(known,planOf(copy));
  if(differs.length)problems.unshift(`La base ne ressemble plus aux migrations du projet : ${differs.join(', ')}.`);
  if(Number(copy.prepare(total).get()?.total)<before.total)problems.unshift('La copie est incomplète : la base avait plus de lignes juste avant. Recommence.');
  return {text,copy,at:before.at,bookmark,counts,problems};
}
// Les migrations déjà passées dans une base, avec leur texte pris dans le projet.
export const migrationsOf=(applied:{name:string}[],drizzle:string)=>applied.map(({name})=>{
  const path=join(drizzle,name);
  if(!existsSync(path))throw new Error(`La base a reçu la migration ${name}, qui n’est pas dans ce projet. Prends la version du projet qui allait avec.`);
  return {name,sql:readFileSync(path,'utf8')};
});
export function fresh(text:string){
  try{return open(text)}
  catch(problem){throw new Error('Les données lues ne remplissent pas une base neuve : '+(problem as Error).message)}
}
// Ce qui manque, ce qui est en trop et ce qui a changé, sans compter les retours à la ligne.
export function differences(one:Plan,two:Plan){
  const [a,b]=[one,two].map(list=>new Map(list.map(({name,sql})=>[name,sql.replace(/\s+/g,' ')])));
  return [...new Set([...a.keys(),...b.keys()])].filter(name=>a.get(name)!==b.get(name)).sort();
}

// Un dossier que toi seul peux lire, effacé quoi qu'il arrive, même après Ctrl+C.
export async function inTemp<T>(work:(folder:string)=>Promise<T>){
  const folder=mkdtempSync(join(tmpdir(),'burodepoche-')),clear=()=>rmSync(folder,{recursive:true,force:true,maxRetries:5,retryDelay:200});
  // Un arrêt demandé passe par la sortie du programme : tous les dossiers encore ouverts s'y effacent, pas seulement le dernier.
  const stop=()=>process.exit(130),signals=['SIGINT','SIGTERM','SIGHUP'] as const;
  process.on('exit',clear);
  for(const signal of signals)process.on(signal,stop);
  try{return await work(folder)}
  finally{
    clear();
    process.off('exit',clear);
    for(const signal of signals)process.off(signal,stop);
  }
}
