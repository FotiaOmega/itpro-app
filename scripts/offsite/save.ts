import {createHash} from 'node:crypto';
import {existsSync,readFileSync,readdirSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {keptDays as closedDays} from '../../app/closing';
import {shift} from '../../app/model';
import {inTemp,read,type Wrangler} from './base';
import {forgetPhotos,photoFolder,savePhotos} from './photos';
import {keyFile,outside,seal} from './vault';

// Assez long pour découvrir une erreur, assez court pour qu'un client effacé disparaisse aussi des copies.
export const keptDays=90;
// Le début du nom d'une copie. Celles de la base locale ont le leur.
export const familyOf=(online:boolean)=>'burodepoche-'+(online?'':'local-');
type Note={counts:{bills:number;payments:number}};
const kept=({counts:{bills,payments}}:Note)=>bills+payments;

// Copie toute la base dans « into », fermée avec la clé publique du projet, avec à côté un résumé lisible sans la clé.
export async function save({wrangler,online,project,into}:{wrangler:Wrangler;online:boolean;project:string;into:string}){
  const folder=outside(into,project),key=join(project,keyFile);
  if(!existsSync(key))throw new Error('Le projet n’a pas encore de clé. Crée-la avec « npm run copie:cle ».');
  const {text,copy,at,bookmark,counts,problems}=await inTemp(temp=>read({wrangler,config:join(project,'wrangler.jsonc'),name:'DB',online,drizzle:join(project,'drizzle')},temp));

  // Les photos ne sont pas dans la base : chacune a son fichier fermé, à côté, copié une seule fois.
  const album=photoFolder(folder,online),{problems:lost,...photos}=await savePhotos({wrangler,project,copy,at,folder:album,online,open:readFileSync(key,'utf8')});
  problems.push(...lost);

  // Une copie de la base locale sert à s'entraîner : son nom la tient à l'écart des vraies.
  const family=familyOf(online),pattern=new RegExp(`^${family}(\\d{4}-\\d\\d-\\d\\d)-\\d{6}\\.(sql\\.age|json)$`);
  const earlier=readdirSync(folder).sort().flatMap(name=>{const [,day,type]=name.match(pattern)??[];return type?[{name,day,type}]:[]});
  const richer=earlier.findLast(({name,type})=>{
    if(type!=='json')return false;
    try{return kept(JSON.parse(readFileSync(join(folder,name),'utf8')) as Note)>kept({counts})}catch{return false}
  });
  if(richer)problems.push(`Il y a moins de factures et de règlements que dans la copie du ${richer.day}. Après une restauration, commence un nouveau dossier de copies.`);

  // Le dernier jour se termine, la nuit passe : deux jours de plus suffisent. Au-delà, la tâche de Cloudflare ne fait plus son travail.
  const late=online?Number(copy.prepare('SELECT COUNT(*) AS n FROM companies WHERE closed<?').get(Date.parse(at)-(closedDays+2)*86_400_000)?.n):0;
  if(late)problems.push(`Comptes fermés qui devraient être effacés, et toujours là : ${late}. La tâche de nuit ne passe plus : regarde « Fermer un compte » dans le README.`);

  const box=await seal(text,readFileSync(key,'utf8')),stem=join(folder,family+at.slice(0,10)+'-'+at.slice(11,19).replaceAll(':','')),file=stem+'.sql.age';
  // Le vrai nom n'apparaît qu'une fois le fichier entier : un disque débranché trop tôt ne laisse pas une moitié de copie.
  try{writeFileSync(file+'.part',box);renameSync(file+'.part',file)}
  catch(problem){rmSync(file+'.part',{force:true});throw problem}
  writeFileSync(stem+'.json',JSON.stringify({at,bookmark,sha256:createHash('sha256').update(box).digest('hex'),size:box.length,counts,problems},null,1)+'\n');

  // Au moindre problème, les vieilles copies restent : l'une d'elles est peut-être la dernière bonne.
  const limit=shift(at.slice(0,10),-keptDays),erased=problems.length?[]:earlier.filter(({day,type})=>type==='sql.age'&&day<limit).map(({name})=>name);
  for(const name of erased)for(const old of [name,name.replace(/sql\.age$/,'json')])rmSync(join(folder,old),{force:true});
  if(!problems.length)erased.push(...forgetPhotos(album,limit));
  return {file,at,bookmark,counts,problems,erased,photos};
}
