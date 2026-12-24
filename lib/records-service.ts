import {z} from 'zod';
import {recordSchema, today} from '../app/model';
import {isMark,marksOf} from '../app/retention';
import {change,markBackup} from '../db/queries';
import {isBilling,bookOf} from '../app/invoicing';
import {writeBill} from './bill-service';
import {privacyHeaders} from './private-response';
import {portalAlerts,portalCommand,protectChange,publishClient,type Portal} from './client-portal';

const maxBytes = 48_000;
const mutation = z.object({row:recordSchema,remove:z.boolean()}).strict();
const reply = (data:unknown,status=200) => Response.json(data,{status,headers:privacyHeaders(true)});
const error = (message:string,status:number) => reply({message},status);

// Ce repère détecte un changement de compte entre lecture et écriture.
// Seule l'identité fournie par le serveur détermine le propriétaire en SQL.
async function spaceFor(owner:string) {
  const input = new TextEncoder().encode('ITPRO68 Manager/space/v1/'+owner);
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256',input));
  return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
}

function sameApp(request:Request) {
  const site = request.headers.get('sec-fetch-site');
  if (site !== null) return site === 'same-origin';
  const origin = request.headers.get('origin');
  return origin === null || origin === new URL(request.url).origin;
}

async function readBody(request:Request):Promise<{value:unknown}|Response> {
  const h=request.headers;
  if (!/^application\/json(?:\s*;\s*charset\s*=\s*"?utf-8"?)?$/i.test(h.get('content-type')?.trim()??'') ||
      (h.has('content-encoding') && h.get('content-encoding')!=='identity')) {
    return error('Format de requête non pris en charge.',415);
  }
  const tooLarge=()=>error('La fiche dépasse 48 ko. Raccourcis le texte ou le tracé.',413);
  const invalid=()=>error('Fiche illisible.',400);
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
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,used));
    return {value:JSON.parse(raw)};
  } catch { return invalid() }
  finally { reader.releaseLock() }
}

export async function recordsRequest(
  request:Request,
  identity:()=>Promise<{userId:string}|null>,
  db:Pick<D1Database,'prepare'>,
  portal?:Portal
) {
  try {
    const account=await identity();
    if(!account?.userId) return error('Connexion requise.',401);
    if(!sameApp(request)) return error('Requête refusée.',403);
    const owner=account.userId;
    const space=await spaceFor(owner);
    if(request.method==='GET'){
      if(new URL(request.url).searchParams.get('session')==='1') return reply({space});
      const {results}=await db.prepare('SELECT payload FROM records WHERE owner=?').bind(owner).all<{payload:string}>();
      const all=results.map(r=>JSON.parse(r.payload));
      // Sans réponse du suivi des accès, le champ est absent : l'écran garde les alertes déjà connues.
      const alerts=portal?await portalAlerts(db,owner).catch(()=>undefined):undefined;
      return reply({space,rows:all.filter(r=>!isBilling(r)&&!isMark(r)),book:bookOf(all.filter(isBilling)),alerts,marks:marksOf(all)});
    }
    if(request.method!=='POST') return error('Méthode refusée.',405);
    if(request.headers.get('x-itpro-request')!=='manager') return error('Requête refusée.',403);
    if(request.headers.get('x-itpro-space')!==space) return error('Espace modifié. Rouvre l’application.',412);

    const data=await readBody(request);
    if(data instanceof Response) return data;
    if(portal && data.value && typeof data.value==='object' && 'portal' in data.value && Object.keys(data.value).length===1){
      try{
        const result=await portalCommand(db,owner,data.value.portal,portal);
        return 'portal' in result?reply(result):error(result.message,result.status);
      }catch{return error('Liaison non confirmée. Vérifie l’accès depuis la fiche client.',503)}
    }
    if(data.value && typeof data.value==='object' && 'billing' in data.value && Object.keys(data.value).length===1){
      const outcome=await writeBill(db,owner,data.value.billing);
      return 'item' in outcome?reply(outcome):error(outcome.message,outcome.status);
    }
    const at=new Date().toISOString();
    if(data.value && typeof data.value==='object' && 'backup' in data.value && data.value.backup===true && Object.keys(data.value).length===1){
      const mark=markBackup(owner,at);
      await db.prepare(mark.sql).bind(...mark.params).run();
      return reply({at});
    }
    const parsed=mutation.safeParse(data.value);
    if(!parsed.success) return error('Vérifie les champs du formulaire.',422);
    const {row,remove}=parsed.data;
    if(remove && row.rev===0) return error('Fiche non enregistrée.',422);
    if(!remove && row.kind==='visit' && row.paid && row.paid>today()) {
      return error('La date du règlement est dans le futur.',422);
    }
    const mutationSql=change(owner,row,remove,at);
    const {sql,params}=portal&&(row.kind==='person'||row.kind==='visit')?
      protectChange(mutationSql.sql,mutationSql.params,owner,row,remove):mutationSql;
    const result=await db.prepare(sql).bind(...params).run();
    if(!result.meta.changes && portal && (row.kind==='person'||row.kind==='visit')){
      return error('Vérifie la version et les liens de cette fiche. Désactive l’accès client avant de changer son e-mail, supprimer son dossier ou transférer une intervention.',409);
    }
    if(!result.meta.changes) return error('Fiche modifiée, protégée ou liée à un autre dossier. Actualise les données avant de réessayer.',409);
    if(portal && row.kind==='visit'){
      const synced=await publishClient(db,owner,row.clientId,portal).catch(()=>false);
      if(!synced)return reply({row:{...row,rev:row.rev+1},portalPending:true});
    }
    return reply({row:{...row,rev:row.rev+1},...(remove&&row.kind==='person'?{erasedAt:at}:{})});
  } catch {
    return error(request.method==='GET'?'La lecture des données a échoué.':'Enregistrement non confirmé. Actualise les données.',503);
  }
}
