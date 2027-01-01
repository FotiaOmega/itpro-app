// Les copies de secours de toute la base, gardées hors de Cloudflare. La marche à suivre est dans le README, « Copies de secours ».
import {existsSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {inTemp} from './offsite/base';
import {restore} from './offsite/restore';
import {keptDays,save} from './offsite/save';
import {schedule} from './offsite/schedule';
import {createKey,keyFile} from './offsite/vault';
import {launch} from './offsite/wrangler';

// Aucune option à retenir : selon la version, npm perd les « -- » tapés dans PowerShell.
const usages={
  cle:['npm run copie:cle','<fichier où ranger la clé privée>'],
  faire:['npm run copie','<dossier où ranger la copie>'],
  locale:['npm run copie:locale','<dossier où ranger la copie>'],
  planifier:['npm run copie:planifier','<dossier où ranger la copie>'],
  relire:['npm run copie:relire','<copie .sql.age>','<fichier de la clé privée>'],
  restaurer:['npm run copie:restaurer','<copie .sql.age>','<fichier de la clé privée>','<nom de la base neuve>']
};
type Action=keyof typeof usages;
const isAction=(value:string|undefined):value is Action=>!!value&&value in usages;
const project=process.cwd(),[asked,...rest]=process.argv.slice(2),action=isAction(asked)?asked:'faire';
// « npm run » se place à la racine du projet. Un chemin court part pourtant du dossier où la commande a été tapée.
const path=(text:string)=>resolve(process.env.INIT_CWD??project,text);
const some=(n:number,one:string,many=one+'s')=>n.toLocaleString('fr-FR')+' '+(n>1?many:one);
const say=(...lines:string[])=>console.log(lines.join('\n'));

type Counts={companies:number;records:number;bills:number;payments:number};
const content=({companies,records,bills,payments}:Counts)=>`${some(companies,'entreprise')} et ${some(records,'fiche')}, dont ${some(bills,'facture ou avoir','factures ou avoirs')} et ${some(payments,'règlement')}.`;
const moment=(at:string)=>new Date(at).toLocaleString('fr-FR',{dateStyle:'long',timeStyle:'short',timeZone:'Europe/Paris'});
// Un problème ne passe jamais pour une réussite : une tâche planifiée le voit au code de sortie.
function warn(problems:string[]){
  if(!problems.length)return;
  process.exitCode=1;
  console.error(['','À regarder avant de compter sur cette copie :',...problems.map(text=>'- '+text)].join('\n'));
}

async function run(){
  if(asked!==action||rest.length!==usages[action].length-1)throw new Error('La commande s’écrit ainsi :\n'+usages[action].join(' '));
  const [first,second,base]=rest,target=path(first);
  if(action==='cle'){
    const file=await createKey(target,project);
    say(`Clé privée rangée dans ${file}`,'Garde-la à deux endroits sûrs, jamais avec les copies : ton gestionnaire de mots de passe et une clé USB, par exemple.',
      'Si tu la perds, aucune copie ne s’ouvrira plus. Celui qui a la clé et une copie peut lire toute la base.',`La clé publique est dans ${keyFile}. Envoie ce fichier sur GitHub avec le projet.`);
  }else if(action==='faire'||action==='locale'||action==='planifier'){
    const online=action!=='locale';
    if(online&&/"database_id":\s*"0{8}-/.test(readFileSync(join(project,'wrangler.jsonc'),'utf8')))
      throw new Error('La base en ligne n’existe pas encore : wrangler.jsonc garde un identifiant provisoire. Pour t’entraîner avec la base de cet ordinateur : npm run copie:locale <dossier>');
    const done=await inTemp(logs=>save({wrangler:launch(logs),online,project,into:target}));
    say(`Copie faite : ${done.file}`,content(done.counts));
    if(done.photos.kept)say(`${some(done.photos.kept,'photo')}, dont ${some(done.photos.added,'nouvelle')} dans cette copie.`);
    if(done.bookmark)say(`Point de retour chez Cloudflare : ${done.bookmark}`);
    if(done.erased.length)say(`Copies de plus de ${keptDays} jours effacées : ${done.erased.length}.`);
    warn(done.problems);
    if(done.problems.length)console.error('Les anciennes copies sont toutes gardées.');
    // La première copie se fait devant toi : si elle réussit, la clé, le compte et le dossier conviennent. La suite peut se faire sans personne.
    if(action==='planifier')say(await schedule({project,folder:target,problems:done.problems}));
  }else{
    const key=path(second);
    if(!existsSync(key))throw new Error(`Le fichier de la clé ${key} n’existe pas.`);
    say(base?`Je remplis la base ${base}…`:'Je recrée la base dans une base jetable de cet ordinateur…');
    const identity=readFileSync(key,'utf8'),done=await inTemp(logs=>restore({wrangler:launch(logs),file:target,identity,project,base}));
    say(`La copie du ${moment(done.at)} recrée toute la base, à l’identique.`,content(done.counts));
    if(done.photos)say(`${some(done.photos,'photo')} ${base?'remise'+(done.photos>1?'s':'')+' en ligne':done.photos>1?'s’ouvrent':'s’ouvre'}.`);
    if(base)say(`La base ${base} est prête, mais l’application ne s’en sert pas encore. La suite est dans le README, « Revenir à une copie ».`,`Son identifiant, pour wrangler.jsonc : ${done.id}`);
    else say('La base jetable est effacée. Rien n’a changé en ligne.');
    warn(done.problems);
  }
}
run().catch((problem:Error)=>{console.error(problem.message);process.exitCode=1});
