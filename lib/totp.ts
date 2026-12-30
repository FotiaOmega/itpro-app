import {digest} from '../app/seal';

// Codes à six chiffres d'une application de codes (TOTP, RFC 6238) : SHA-1, trente secondes, six chiffres.
// Ce sont les seuls réglages que toutes les applications lisent, celles du téléphone comprises.
const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const stepOf=(now:number)=>Math.floor(now/30_000);
export function base32(bytes:Uint8Array){
  let bits=0,value=0,text='';
  for(const byte of bytes){value=value<<8|byte;bits+=8;while(bits>=5){bits-=5;text+=letters[value>>bits&31]}value&=(1<<bits)-1}
  return bits?text+letters[value<<5-bits&31]:text;
}
export async function totp(secret:Uint8Array<ArrayBuffer>,step:number){
  const key=await crypto.subtle.importKey('raw',secret,{name:'HMAC',hash:'SHA-1'},false,['sign']),count=new DataView(new ArrayBuffer(8));
  count.setBigUint64(0,BigInt(step));
  const sum=new DataView(await crypto.subtle.sign('HMAC',key,count.buffer));
  return String((sum.getUint32(sum.getUint8(19)&15)&0x7fffffff)%1_000_000).padStart(6,'0');
}
// Le pas du code, ou null. Une horloge décalée de trente secondes passe encore. Les trois pas sont toujours calculés.
export async function matching(secret:Uint8Array<ArrayBuffer>,code:string,now:number){
  const steps=[-1,0,1].map(shift=>stepOf(now)+shift),codes=await Promise.all(steps.map(step=>totp(secret,step)));
  return steps.filter((_,i)=>codes[i]===code).at(-1)??null;
}

// Le secret ne sert qu'ici, mais il faut pouvoir le relire : il est chiffré avec une clé qui n'est pas dans la base.
// L'identifiant du compte est lié au texte chiffré : recopié sur un autre compte, il ne s'ouvre plus.
const base64=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)),plain=(text:string)=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
export async function vaultKey(key:string|undefined){
  if(!key)return null;
  const raw=plain(key.trim());
  if(raw.length!==32)throw Error('CLE_DOUBLE_VERIFICATION');
  return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
}
const bound=(iv:Uint8Array<ArrayBuffer>,account:string)=>({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('double/v1/'+account)});
export async function lock(key:CryptoKey,account:string,secret:Uint8Array<ArrayBuffer>){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  return base64(iv)+'.'+base64(new Uint8Array(await crypto.subtle.encrypt(bound(iv,account),key,secret)));
}
export async function unlock(key:CryptoKey,account:string,text:string){
  const [iv,data]=text.split('.').map(plain);
  return new Uint8Array(await crypto.subtle.decrypt(bound(iv,account),key,data));
}
// Dix lettres et chiffres, cinquante bits : impossible à deviner, même avec l'empreinte.
export const newSpares=()=>Array.from({length:8},()=>base32(crypto.getRandomValues(new Uint8Array(7))).slice(0,10));
export const spareHash=(account:string,code:string)=>digest('secours:'+account+':'+code);
