import {digest} from '../app/seal';
import {privacyHeaders} from './private-response';

// Outils communs à toutes les routes : origine, taille, format et réponses sans cache.
// Un texte est déjà du JSON : il part tel quel.
export function reply(data:object|string,status=200,cookies:string[]=[]) {
  const headers=privacyHeaders(true);
  headers.set('Content-Type','application/json');
  for(const cookie of cookies) headers.append('Set-Cookie',cookie);
  return new Response(typeof data==='string'?data:JSON.stringify(data),{status,headers});
}
export const error = (message:string,status:number) => reply({message},status);
// 412 : l'appareil recharge la page et montre l'écran d'un compte fermé.
export const closedAccount = () => error('Ton compte est fermé. Rouvre-le pour continuer.',412);

// Une page folle ou un script ne vide pas la réserve d'écritures de tout le monde. Une panne du compteur ne bloque personne.
export const rushed=async(pace:Pick<RateLimit,'limit'>|undefined,key:string)=>(await pace?.limit({key}).catch(()=>null))?.success===false;
// Un autre programme lit le délai dans « Retry-After », et attend sans comprendre la phrase.
export function slowly(message:string,seconds=60){const answer=error(message,429);answer.headers.set('Retry-After',String(seconds));return answer}
export const hasty = () => error('Trop d’enregistrements d’un coup. Attends une minute, puis réessaie.',429);
export const heavyDay = () => error('Tu as enregistré trop de données en une journée. Réessaie demain.',429);

// Un droit qui manque n'est pas une connexion perdue : l'écran affiche ce message et reste ouvert.
export const notAllowed = () => error('Ton rôle ne permet pas ce geste. Demande à un administrateur de ton entreprise.',422);

// Repère de l'entreprise ouverte dans l'onglet. Il détecte un changement de compte entre lecture et écriture.
// Il ne donne aucun droit : seule la session désigne l'entreprise dans les requêtes SQL.
export const spaceFor = (company:string) => digest('space/v1/'+company);

export function sameApp(request:Request) {
  const site = request.headers.get('sec-fetch-site');
  if (site !== null) return site === 'same-origin';
  const origin = request.headers.get('origin');
  return origin === null || origin === new URL(request.url).origin;
}

// Un autre site ne peut pas ajouter cet en-tête : il s'ajoute au contrôle de l'origine.
export const fromApp = (request:Request) => sameApp(request) && request.headers.get('x-app-request')==='manager';

const invalid = () => error('Contenu illisible.',400);
// Les octets d'une demande, du type attendu et sans dépasser la taille permise.
export async function readBytes(request:Request,type:RegExp,maxBytes:number,tooLong:string):Promise<Uint8Array|Response> {
  const h=request.headers;
  if (!type.test(h.get('content-type')?.trim()??'') ||
      (h.has('content-encoding') && h.get('content-encoding')!=='identity')) {
    return error('Format de requête non pris en charge.',415);
  }
  const tooLarge=()=>error(tooLong,413);
  const length=h.get('content-length');
  if (length!==null && !/^\d+$/.test(length)) return invalid();
  if (Number(length)>maxBytes) return tooLarge();
  if (!request.body) return invalid();

  // La taille annoncée est facultative. On borne aussi les octets reçus en flux.
  const reader=request.body.getReader();
  const bytes=new Uint8Array(maxBytes);
  let used=0;
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if(done) break;
      if(value.byteLength>maxBytes-used){
        void reader.cancel().catch(()=>{});
        return tooLarge();
      }
      bytes.set(value,used);
      used+=value.byteLength;
    }
    return bytes.subarray(0,used);
  } catch { return invalid() }
  finally { reader.releaseLock() }
}
export async function readBody(request:Request,maxBytes:number,tooLong:string):Promise<{value:unknown}|Response> {
  const bytes=await readBytes(request,/^application\/json(?:\s*;\s*charset\s*=\s*"?utf-8"?)?$/i,maxBytes,tooLong);
  if (bytes instanceof Response) return bytes;
  try { return {value:JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))} } catch { return invalid() }
}
