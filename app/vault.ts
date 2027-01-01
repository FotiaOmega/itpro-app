import {z} from './zod';
import type {Given} from './agreement';
import type {Company} from './company';
import type {Book} from './invoicing';
import type {Logos} from './logo';
import {recordSchema,type Entry} from './model';
import type {Op} from './outbox';
import type {Payment} from './payments';
import {photoSchema,shotSchema,type Photo,type Shot} from './photos';
import {pocket} from './pocket';
import type {Marks} from './retention';
import {alone,type Former,type Mate,type Me} from './scope';

// Le coffre de l'appareil : une copie chiffrée des fiches, et les changements qui attendent le réseau. Il n'existe que si l'artisan l'a demandé sur cet appareil.
// Une photo pas encore envoyée s'y range même sans cette demande : sans réseau, elle n'existe nulle part ailleurs. Une fois partie, rien n'en reste.
// La clé est faite par le navigateur, qui ne la rend à personne : un fichier copié du disque ne se lit pas. Elle ne protège pas d'un téléphone trouvé déverrouillé.
// Sans réponse du serveur pendant ce nombre de jours, la copie ne s'ouvre plus.
export const keptDays=7;
export type Copy={rows:Entry[];payments:Payment[];book:Book;company:Company;logos:Logos;marks:Marks|null;agreements:Given[];photos?:Photo[]|null;me:Me;team:Mate[];former:Former[]};
// Tout ou rien : ce qui se range et ce qui part tiennent dans une seule écriture.
export type Shelf={get(key:string):Promise<unknown>;keys():Promise<string[]>;write(set:[string,unknown][],gone?:string[]):Promise<void>;clear():Promise<void>};
type Sealed={iv:Uint8Array<ArrayBuffer>;data:ArrayBuffer};

const copySchema=z.object({rows:z.array(recordSchema),payments:z.array(z.looseObject({kind:z.literal('payment')})),book:z.looseObject({docs:z.array(z.unknown())}),company:z.looseObject({trade:z.string()}),logos:z.record(z.string(),z.string()),marks:z.unknown(),agreements:z.array(z.unknown()),photos:z.array(photoSchema).nullish(),
 // Une copie d'avant l'équipe est celle d'un artisan seul.
 me:z.looseObject({id:z.string(),role:z.string(),prefs:z.looseObject({hidden:z.array(z.string()),seen:z.number()})}).default(alone),team:z.array(z.looseObject({id:z.string(),name:z.string(),role:z.string()})).default([]),former:z.array(z.looseObject({id:z.string(),name:z.string()})).default([])});
const opSchema=z.object({id:z.string().guid(),kind:z.string(),base:z.number().int(),rev:z.number().int(),row:recordSchema,remove:z.boolean(),at:z.number(),tried:z.string(),problem:z.string()});
const sheet='fiches',clock='heure',lock='cle',prefix='op:',film='photo:',large='image:';

export function openVault(shelf:Shelf|null,opened:()=>string){
 const encode=(text:string)=>new TextEncoder().encode(text),pack=(value:unknown)=>encode(JSON.stringify(value)),place=(owner:string,name:string)=>encode(owner+' '+name);
 async function key(make:boolean):Promise<CryptoKey|null>{
  const kept=await shelf!.get(lock) as CryptoKey|undefined;
  if(kept||!make)return kept??null;
  const fresh=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  await shelf!.write([[lock,fresh]]);
  // Deux onglets ont pu en faire une au même instant : celle qui est rangée sert à tous.
  return await shelf!.get(lock) as CryptoKey|undefined??null;
 }
 async function unlock(owner:string,name:string):Promise<ArrayBuffer|undefined>{
  const box=await shelf!.get(name) as Sealed|undefined,secret=box&&await key(false);
  return box&&secret?crypto.subtle.decrypt({name:'AES-GCM',iv:box.iv,additionalData:place(owner,name)},secret,box.data):undefined;
 }
 async function read(owner:string,name:string):Promise<unknown>{
  const bytes=await unlock(owner,name);
  return bytes&&JSON.parse(new TextDecoder().decode(bytes));
 }
 // Range sous clé, en une seule écriture, puis relit. Vrai seulement si c'est bien sur l'appareil, et si l'entreprise y est encore ouverte.
 async function store(owner:string,...things:[string,Uint8Array<ArrayBuffer>][]):Promise<boolean>{
  try{
   if(!shelf||!owner||opened()!==owner)return false;
   const secret=await key(true);if(!secret)return false;
   const boxes=await Promise.all(things.map(async([name,plain]):Promise<[string,Sealed]>=>{
    const iv=crypto.getRandomValues(new Uint8Array(12));
    return [name,{iv,data:await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:place(owner,name)},secret,plain)}];
   }));
   if(opened()!==owner)return false;
   await shelf.write(boxes);
   // La déconnexion est passée pendant l'écriture : rien ne reste.
   if(opened()!==owner){await shelf.clear();return false}
   for(const [name,{data}] of boxes)if((await shelf.get(name) as Sealed|undefined)?.data.byteLength!==data.byteLength)return false;
   return true;
  }catch{return false}
 }
 // Sans verrou de navigateur, une file dans cet onglet suffit : c'est le cas des vieux appareils et des tests.
 let last:Promise<unknown>=Promise.resolve();
 const alone=<T>(run:()=>Promise<T>):Promise<T>=>{
  if(globalThis.navigator?.locks)return navigator.locks.request('arwetowa-coffre',run) as Promise<T>;
  const next=last.then(run);last=next.catch(()=>{});return next;
 };
 // Effacer attend son tour, lui aussi : une copie commencée juste avant ne se pose pas après.
 const attempt=async(run:()=>Promise<unknown>)=>{if(shelf)try{await alone(run)}catch{}};
 const vault={
  // Toutes les fiches, telles que le serveur vient de les donner.
  keep:(owner:string,copy:Copy,at:number)=>alone(async()=>await store(owner,[sheet,pack(copy)])&&await store(owner,[clock,pack(at)])).catch(()=>false),
  // Le serveur a répondu que rien n'a changé : seule l'heure avance.
  touch:(owner:string,at:number)=>alone(()=>store(owner,[clock,pack(at)])).catch(()=>false),
  async open(owner:string,now:number):Promise<(Copy&{at:number})|null>{
   try{
    if(!shelf||opened()!==owner)return null;
    const at=Number(await read(owner,clock));
    if(!at||now<at||now-at>keptDays*864e5)return null;
    const {data}=copySchema.safeParse(await read(owner,sheet));
    return data?{...data as unknown as Copy,at}:null;
   }catch{return null}
  },
  // Relit le changement en attente d'une fiche, puis le remplace. Une seule écriture à la fois, tous onglets compris : un envoi qui finit n'efface pas ce qui vient d'être écrit.
  // « next » rend le nouveau, « null » pour l'enlever, ou rien pour ne pas y toucher. Vrai quand l'appareil l'a bien fait.
  change:(owner:string,id:string,next:(now?:Op)=>Op|null|undefined)=>alone(async()=>{
   try{
    if(!shelf||opened()!==owner)return false;
    const name=prefix+id,{data}=opSchema.safeParse(await read(owner,name).catch(()=>undefined)),op=next(data as Op|undefined);
    if(op)return await store(owner,[name,pack(op)]);
    if(op===null)await shelf.write([],[name]);
    return true;
   }catch{return false}
  }).catch(()=>false),
  async ops(owner:string):Promise<Op[]>{
   const found:Op[]=[];
   try{
    if(!shelf||opened()!==owner)return found;
    for(const name of (await shelf.keys()).filter(k=>k.startsWith(prefix)))try{const {data}=opSchema.safeParse(await read(owner,name));if(data)found.push(data as Op)}catch{}
   }catch{}
   return found.sort((a,b)=>a.at-b.at);
  },
  // Une photo qui attend : sa fiche avec la petite image, et la grande à part, qui se lit seulement pour partir ou pour se voir. Les deux, ou rien.
  shoot:(owner:string,shot:Shot,image:Uint8Array<ArrayBuffer>)=>alone(()=>store(owner,[film+shot.id,pack(shot)],[large+shot.id,image])).catch(()=>false),
  async shots(owner:string):Promise<Shot[]>{
   const found:Shot[]=[];
   try{
    if(!shelf||opened()!==owner)return found;
    for(const name of (await shelf.keys()).filter(k=>k.startsWith(film)))try{const {data}=shotSchema.safeParse(await read(owner,name));if(data)found.push(data)}catch{}
   }catch{}
   return found.sort((a,b)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id));
  },
  async picture(owner:string,id:string):Promise<Uint8Array<ArrayBuffer>|null>{
   try{const bytes=shelf&&opened()===owner?await unlock(owner,large+id):undefined;return bytes?new Uint8Array(bytes):null}catch{return null}
  },
  // Ce qui la retient, ou un texte vide pour la laisser repartir. Une photo déjà partie ne revient pas.
  hold:(owner:string,id:string,problem:string)=>alone(async()=>{
   if(!shelf||opened()!==owner)return false;
   const {data}=shotSchema.safeParse(await read(owner,film+id));
   return !!data&&store(owner,[film+id,pack({...data,problem})]);
  }).catch(()=>false),
  // Partie, ou abandonnée. Quand plus rien d'autre n'est gardé, la clé s'en va aussi.
  release:(owner:string,id:string)=>attempt(async()=>{
   if(opened()!==owner)return;
   const mine=[film+id,large+id],rest=(await shelf!.keys()).filter(k=>k!==lock&&!mine.includes(k));
   await shelf!.write([],rest.length?mine:[...mine,lock]);
  }),
  // Session fermée : les fiches s'effacent. Ce qui n'est pas encore envoyé reste, chiffré, jusqu'à la reconnexion.
  forget:()=>attempt(()=>shelf!.write([],[sheet,clock])),
  clear:()=>attempt(()=>shelf!.clear()),
  // Une entreprise s'ouvre : ce qui est à une autre ne se lit pas avec son nom, et s'efface.
  only:(owner:string)=>attempt(async()=>{
   // Une grande image suit sa fiche : la relire prendrait du temps pour ne rien dire de plus.
   const names=(await shelf!.keys()).filter(k=>k!==lock&&!k.startsWith(large));
   for(const name of names)try{await read(owner,name)}catch{return shelf!.clear()}
  })
 };
 return vault;
}
// « oui » : garder toutes les fiches de cette entreprise sur cet appareil. « non » : la question a été posée. Vide : pas encore.
// Le choix part avec la déconnexion : le suivant décide pour lui.
const wish='arwetowa.fiches';
export function wished(owner:string):''|'oui'|'non'{try{const [who,said]=(localStorage.getItem(wish)??'').split(' ');return who===owner&&(said==='oui'||said==='non')?said:''}catch{return ''}}
export function wishFor(owner:string,said:''|'oui'|'non'){try{if(said)localStorage.setItem(wish,owner+' '+said);else localStorage.removeItem(wish)}catch{}}
// L'étagère du navigateur. Une navigation privée ou un disque plein la refuse : tout ce qui précède répond alors « non ».
function browserShelf():Shelf|null{
 try{if(!globalThis.indexedDB)return null}catch{return null}
 let base:Promise<IDBDatabase|null>|undefined;
 // Lire ne crée rien : l'appareil d'un artisan qui n'a pas fait ce choix reste vide. « null » : il n'y a pas de coffre.
 const open=(make:boolean)=>base??=new Promise<IDBDatabase|null>((done,fail)=>{
  const asked=indexedDB.open('arwetowa',1);let absent=false;
  asked.onupgradeneeded=()=>{if(make)asked.result.createObjectStore('coffre');else{absent=true;asked.transaction!.abort()}};
  asked.onsuccess=()=>{asked.result.onclose=()=>{base=undefined};done(asked.result)};
  asked.onerror=()=>{base=undefined;if(absent)done(null);else fail(asked.error)};asked.onblocked=()=>{base=undefined;fail(Error('blocked'))};
 });
 // « make » : cette écriture a le droit de créer le coffre. Une lecture au même instant a pu répondre qu'il n'y en a pas.
 async function run<T>(mode:IDBTransactionMode,make:boolean,act:(store:IDBObjectStore)=>IDBRequest<T>|void):Promise<T|undefined>{
  const db=await open(make)??(make?await open(true):null);
  if(!db){if(make)throw Error('absent');return undefined}
  const work=db.transaction('coffre',mode),asked=act(work.objectStore('coffre'));
  return new Promise((done,fail)=>{work.oncomplete=()=>done(asked?.result);work.onabort=work.onerror=()=>fail(work.error)});
 }
 return {
  get:key=>run('readonly',false,s=>s.get(key)),
  keys:async()=>(await run('readonly',false,s=>s.getAllKeys())??[]).map(String),
  write:async(set,gone=[])=>{await run('readwrite',!!set.length,s=>{for(const k of gone)s.delete(k);for(const [k,v] of set)s.put(v,k)})},
  // Un coffre abîmé, qui ne se vide pas, s'enlève en entier.
  clear:async()=>{try{await run('readwrite',false,s=>{s.clear()})}catch{indexedDB.deleteDatabase('arwetowa')}}
 };
}
export const vault=openVault(typeof window==='undefined'?null:browserShelf(),()=>pocket.opened());
