// L'empreinte d'un devis signé ou d'un règlement. Le serveur l'écrit, le navigateur peut la recalculer.
export async function digest(text:string){
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)));
 return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
}
// Les champs toujours dans le même ordre : le même contenu donne toujours la même empreinte. Un champ absent ne compte pas.
export const ordered=(value:unknown):unknown=>Array.isArray(value)?value.map(ordered):value&&typeof value==='object'
 ?Object.fromEntries(Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a<b?-1:1).map(([k,v])=>[k,ordered(v)])):value;
