import {existsSync,realpathSync,writeFileSync} from 'node:fs';
import {basename,dirname,isAbsolute,join,relative,resolve,sep} from 'node:path';
import {Decrypter,Encrypter,generateX25519Identity,identityToRecipient} from 'age-encryption';

// Les copies sont au format « age » : l'outil officiel du même nom les ouvre aussi, sans ce projet.
// La clé publique ferme les copies et reste dans le projet. La clé privée les ouvre et n'y entre jamais.
export const keyFile='cle-publique-copies.txt';

// Un dossier qui existe déjà, hors du projet : rien de ce qu'il contient ne peut partir sur GitHub.
export function outside(folder:string,project:string){
  if(!existsSync(folder))throw new Error(`Le dossier ${folder} n’existe pas. Vérifie son nom, ou branche le disque.`);
  const real=realpathSync(folder),way=relative(realpathSync(project),real);
  if(way!=='..'&&!way.startsWith('..'+sep)&&!isAbsolute(way))throw new Error('Choisis un dossier hors du projet : le projet part sur GitHub.');
  return real;
}

export async function createKey(file:string,project:string){
  const target=join(outside(dirname(resolve(file)),project),basename(file)),own=join(project,keyFile);
  if(existsSync(own))throw new Error(`Le projet a déjà une clé, dans ${keyFile}. Une nouvelle clé n’ouvrirait pas les copies déjà faites.`);
  const identity=await generateX25519Identity(),recipient=await identityToRecipient(identity),at=new Date().toISOString();
  try{
    writeFileSync(target,`# Clé privée des copies de secours d’Arwetowa. Elle ouvre toutes les copies.\n# Garde-la ailleurs que les copies. Si tu la perds, plus personne ne peut les ouvrir.\n# created: ${at}\n# public key: ${recipient}\n${identity}\n`,{flag:'wx',mode:0o600});
  }catch(problem){
    throw (problem as NodeJS.ErrnoException).code==='EEXIST'?new Error(`Le fichier ${target} existe déjà. Choisis un autre nom.`):problem;
  }
  writeFileSync(own,`# Clé publique des copies de secours, créée le ${at.slice(0,10)}. Elle ferme les copies, elle ne les ouvre pas.\n# La clé privée ne doit jamais entrer dans ce projet.\n${recipient}\n`,{flag:'wx'});
  return target;
}

const lines=(text:string)=>text.split(/\r?\n/).map(line=>line.trim()).filter(line=>line&&!line.startsWith('#'));

// « open » : le texte de la clé publique. Il peut contenir plusieurs clés, une par ligne.
export async function seal(content:string|Uint8Array,open:string){
  if(/AGE-SECRET-KEY/i.test(open))throw new Error(`Il y a une clé privée dans ${keyFile}. Enlève-la et change de clé : GitHub a pu la recevoir.`);
  const box=new Encrypter(),keys=lines(open);
  if(!keys.length)throw new Error('Aucune clé publique. Crée la paire de clés avec « npm run copie:cle ».');
  try{for(const key of keys)box.addRecipient(key)}
  catch{throw new Error(`Une clé publique de ${keyFile} est mal écrite.`)}
  return box.encrypt(content);
}
export const unseal=async(file:Uint8Array,identity:string)=>new TextDecoder().decode(await unsealBytes(file,identity));
export async function unsealBytes(file:Uint8Array,identity:string){
  const box=new Decrypter();
  try{
    const keys=lines(identity);
    if(!keys.length)throw Error();
    for(const key of keys)box.addIdentity(key);
  }catch{throw new Error('Ce fichier n’est pas une clé privée. Elle commence par AGE-SECRET-KEY.')}
  try{return await box.decrypt(file,'uint8array')}
  catch(problem){throw new Error(/no identity matched/.test(String(problem))?'Cette clé n’ouvre pas cette copie : elle a été fermée avec une autre.':'Cette copie est abîmée ou incomplète : elle ne s’ouvre pas.')}
}
