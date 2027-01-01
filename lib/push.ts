import type {Bell} from '../app/bells';
import {publisher} from '../app/publisher';

// Les notifications des navigateurs (RFC 8030, 8291 et 8292). Le texte est chiffré pour un seul appareil : Apple, Google, Microsoft ou Mozilla le transportent sans pouvoir le lire.
// Aucune bibliothèque : ce que le serveur sait déjà faire suffit, et l'exemple officiel est dans « tests/push.mjs ».
type Call=typeof fetch;
type Keys=Pick<Bell,'p256dh'|'auth'>;
type Bytes=Uint8Array<ArrayBuffer>;
const utf=(text:string)=>new TextEncoder().encode(text) as Bytes;
const plain=(text:string)=>Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)) as Bytes;
const safe=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function join(...parts:Uint8Array[]){
  const all=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;
  for(const part of parts){all.set(part,at);at+=part.length}
  return all;
}
const curve={name:'ECDH',namedCurve:'P-256'} as const;
async function hkdf(salt:Bytes,secret:Bytes,info:Bytes,length:number){
  const key=await crypto.subtle.importKey('raw',secret,'HKDF',false,['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},key,length*8));
}
// « own » et « salt » ne se donnent que dans un test : ailleurs, ils sont neufs à chaque envoi.
export async function sealed(text:string,{p256dh,auth}:Keys,own?:CryptoKeyPair,salt:Bytes=crypto.getRandomValues(new Uint8Array(16))){
  const theirs=plain(p256dh),pair=own??await crypto.subtle.generateKey(curve,true,['deriveBits']) as CryptoKeyPair,mine=new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey) as ArrayBuffer);
  const shared=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:await crypto.subtle.importKey('raw',theirs,curve,false,[])} as unknown as Parameters<SubtleCrypto['deriveBits']>[0],pair.privateKey,256));
  const secret=await hkdf(plain(auth),shared,join(utf('WebPush: info\0'),theirs,mine),32);
  const key=await crypto.subtle.importKey('raw',await hkdf(salt,secret,utf('Content-Encoding: aes128gcm\0'),16),'AES-GCM',false,['encrypt']),iv=await hkdf(salt,secret,utf('Content-Encoding: nonce\0'),12);
  // Un seul morceau de 4096 octets au plus, que l'octet 2 termine.
  return join(salt,new Uint8Array([0,0,16,0,65]),mine,new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,join(utf(text),new Uint8Array([2])))));
}

// « key » : la clé publique, que le navigateur demande pour s'abonner. « ring » rend faux quand l'appareil n'existe plus.
// « local » : une adresse de l'ordinateur de développement, acceptée par le service simulé seulement.
export type Ringer={by:string;key:string;ring:(to:Bell,text:string)=>Promise<boolean>;local?:(endpoint:string)=>boolean};
export function ringerOf({NOTIFICATIONS_CLE}:{NOTIFICATIONS_CLE?:string},call:Call=fetch,now=Date.now,by='Apple, Google, Microsoft ou Mozilla'):Ringer|null{
  let secret:JsonWebKey;
  try{secret=JSON.parse(NOTIFICATIONS_CLE??'') as JsonWebKey;if(!secret.x||!secret.y||!secret.d)return null}catch{return null}
  const key=safe(join(new Uint8Array([4]),plain(secret.x),plain(secret.y)));
  async function signed(origin:string){
    const said=[{typ:'JWT',alg:'ES256'},{aud:origin,exp:Math.floor(now()/1000)+12*3600,sub:'mailto:'+publisher.email}].map(part=>safe(utf(JSON.stringify(part)))).join('.');
    const own=await crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:secret.x,y:secret.y,d:secret.d},{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
    return 'vapid t='+said+'.'+safe(new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},own,utf(said))))+', k='+key;
  }
  return {by,key,async ring(to,text){
    const {status,ok}=await call(to.endpoint,{method:'POST',redirect:'manual',headers:{Authorization:await signed(new URL(to.endpoint).origin),'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream',TTL:'86400'},body:await sealed(text,to),signal:AbortSignal.timeout(10_000)});
    if(status===404||status===410)return false;
    if(!ok)throw Error('push_'+status);
    return true;
  }};
}
