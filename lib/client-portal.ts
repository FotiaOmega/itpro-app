import {z} from 'zod';
import {total,type Person,type Visit} from '../app/model';
import type {PortalAlert} from '../app/alerts';
import pricing from '../app/pricing.json';

type DB=Pick<D1Database,'prepare'>;
export type Portal={key?:string};
type Grant={grant_id:string,email_hash:string,version:number,published:number,updated:number,closing:number};
const command=z.object({
  action:z.enum(['status','enable','refresh','disable']),
  id:z.string().guid(),rev:z.number().int().positive()
}).strict();
const utf8=new TextEncoder();
const error=(message:string,status=409)=>({message,status});
const failure='Connexion au site non confirmée. Réessaie depuis la fiche client.';
const find=(db:DB,owner:string,id:string)=> db.prepare('SELECT * FROM portal_grants WHERE owner=? AND client=?').bind(owner,id).first<Grant>();

// L'intitulé d'une visite est un texte libre, parfois confidentiel. Le site ne reçoit que le nom public de la prestation.
function publicLabel(service:string){
  const name=pricing.services.find(s=>s.id===service)?.name;
  return name?.replace(/^(Pack|Option :|Je ne sais pas encore \/) /,'')??'Intervention informatique';
}

async function hash(email:string){
  const digest=await crypto.subtle.digest('SHA-256',utf8.encode(email.trim().toLowerCase()));
  return Array.from(new Uint8Array(digest),c=>c.toString(16).padStart(2,'0')).join('');
}

type PortalMessage={at:number;grant:string}&({ping:true}|{revoke:true}|{version:number;email:string;visits:object[]});
type LinkError='CLE_ABSENTE'|'CLE_INVALIDE'|'SIGNATURE'|'DELAI'|'RESEAU'|'REPONSE_INVALIDE'|'REDIRECTION_REFUSEE'|'REVOCATION_NON_CONFIRMEE'|
  `HTTP_${number}_${'JSON'|'HTML'|'TEXTE'|'CHALLENGE'}`;

function linkError(code:LinkError){
  // Ne jamais inclure l'exception, les en-têtes ou le corps, même sur la sonde privée.
  console.error(JSON.stringify({event:'portal_link',code}));
  return {ok:false,code} as const;
}

async function transmit(config:Portal,changes:PortalMessage){
  if(!config.key)return linkError('CLE_ABSENTE');
  let step:LinkError='CLE_INVALIDE';
  try{
    const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(config.key),c=>c.charCodeAt(0)),
      {name:'ECDSA',namedCurve:'P-256'},false,['sign']);
    step='SIGNATURE';
    const body=JSON.stringify(changes);
    const bytes=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,utf8.encode(body));
    const signature=btoa(String.fromCharCode(...new Uint8Array(bytes)));
    step='RESEAU';
    // workerd ne prend pas en charge « error ». Ne jamais retransmettre le POST signé.
    const result=await fetch('https://espace.itpro68.com/api/espace/manager',{
      method:'POST',redirect:'manual',signal:AbortSignal.timeout(7000),
      headers:{'Content-Type':'application/json','X-ITPRO-Signature':signature},body
    });
    if(result.status>=300&&result.status<400)return linkError('REDIRECTION_REFUSEE');
    const type=result.headers.get('content-type')??'';
    const format=result.headers.get('cf-mitigated')==='challenge'?'CHALLENGE':
      type.includes('application/json')?'JSON':type.includes('text/html')?'HTML':'TEXTE';
    if(result.status!==200||format!=='JSON')return linkError(`HTTP_${result.status}_${format}`);
    step='REPONSE_INVALIDE';
    if('ping' in changes&&(await result.json<{ok?:boolean}>())?.ok!==true)return linkError(step);
    if('revoke' in changes){
      step='REVOCATION_NON_CONFIRMEE';
      if((await result.json<{revoked?:string}>())?.revoked!==changes.grant)return linkError(step);
    }
    return {ok:true} as const;
  }catch(e){
    return linkError(e instanceof Error && (e.name==='TimeoutError'||e.name==='AbortError')?'DELAI':step);
  }
}

async function send(config:Portal,changes:PortalMessage){
  return (await transmit(config,changes)).ok;
}

// On réserve une version avant de lire les visites. Un envoi en retard ne peut pas écraser le suivant.
export async function publishClient(db:DB,owner:string,id:string,config:Portal){
  const at=Date.now();
  const g=await db.prepare('UPDATE portal_grants SET version=version+1 WHERE owner=? AND client=? AND closing=0 RETURNING *')
    .bind(owner,id).first<Grant>();
  if(!g)return true;
  const {results}=await db.prepare("SELECT payload FROM records WHERE owner=? AND client=? AND kind='visit' ORDER BY json_extract(payload,'$.date') DESC,json_extract(payload,'$.time') DESC LIMIT 100")
    .bind(owner,id).all<{payload:string}>();
  const visits=results.map(row=>{
    const v:Visit=JSON.parse(row.payload);
    return {label:publicLabel(v.service),date:v.date,time:v.time,state:v.state,remote:v.remote,amount:total(v),paid:!!v.paid};
  });
  if(!await send(config,{at,grant:g.grant_id,version:g.version,email:g.email_hash,visits}))return false;
  await db.prepare('UPDATE portal_grants SET published=?,updated=? WHERE owner=? AND client=? AND grant_id=? AND published<? AND closing=0')
    .bind(g.version,at,owner,id,g.grant_id,g.version).run();
  return true;
}

export async function portalCommand(db:DB,owner:string,raw:unknown,config:Portal){
  const parsed=command.safeParse(raw);
  if(!parsed.success)return error('Action inconnue.',422);
  const {id,action,rev}=parsed.data;
  const record=await db.prepare("SELECT payload FROM records WHERE owner=? AND id=? AND kind='person'").bind(owner,id).first<{payload:string}>();
  if(!record)return error('Fiche introuvable.',404);
  const person:Person=JSON.parse(record.payload);
  if(person.rev!==rev)return error('Actualise la fiche avant de continuer.');
  if((action==='enable'||action==='refresh')&&!config.key)return error('La liaison avec le site est indisponible.',503);
  if(action==='enable'){
    if(!person.email)return error('Ajoute une adresse e-mail à cette fiche.',422);
    const email=await hash(person.email);
    const result=await db.prepare(`INSERT OR IGNORE INTO portal_grants(owner,client,grant_id,email_hash)
      SELECT owner,id,?,? FROM records WHERE owner=? AND id=? AND kind='person' AND revision=?
      AND NOT EXISTS (SELECT 1 FROM records WHERE owner=? AND kind='person' AND id<>? AND lower(json_extract(payload,'$.email'))=?)`)
      .bind(crypto.randomUUID(),email,owner,id,rev,owner,id,person.email.toLowerCase()).run();
    if(!result.meta.changes)return error('Vérifie que cette adresse appartient à une seule fiche et actualise les données.');
  }
  if(action==='disable'){
    // Bloquer les publications dès la demande, même si la liaison est indisponible.
    const g=await db.prepare('UPDATE portal_grants SET closing=1 WHERE owner=? AND client=? RETURNING *').bind(owner,id).first<Grant>();
    if(g){
      if(!await send(config,{at:Date.now(),grant:g.grant_id,revoke:true}))return error('Révocation non confirmée. L’accès peut rester actif. Relance la révocation.',503);
      await db.prepare('DELETE FROM portal_grants WHERE owner=? AND client=? AND grant_id=?').bind(owner,id,g.grant_id).run();
    }
  }else if(action==='enable'||action==='refresh'){
    if(!await publishClient(db,owner,id,config))return error(failure,503);
  }
  const g=await find(db,owner,id);
  return {portal:g?{closing:!!g.closing,updated:g.updated,pending:g.version!==g.published||!g.updated}:null};
}

// Accès à vérifier : coupure ou mise à jour que le site n'a pas confirmée.
export async function portalAlerts(db:DB,owner:string):Promise<PortalAlert[]>{
  const {results}=await db.prepare('SELECT client,closing FROM portal_grants WHERE owner=? AND (closing=1 OR updated=0 OR version<>published)')
    .bind(owner).all<{client:string,closing:number}>();
  return results.map(g=>({id:g.client,closing:!!g.closing}));
}

// Un accès reste lié à la même adresse jusqu'à la confirmation de la coupure sur le site.
export function protectChange(sql:string,params:(string|number|null)[],owner:string,row:Person|Visit,remove:boolean){
  if(!row.rev)return {sql,params};
  if(row.kind==='person'){
    const guard='NOT EXISTS (SELECT 1 FROM portal_grants WHERE owner=? AND client=?)';
    if(remove)return {sql:sql+' AND '+guard,params:[...params,owner,row.id]};
    return {sql:sql+" AND ("+guard+" OR lower(json_extract(payload,'$.email'))=?)",params:[...params,owner,row.id,row.email.toLowerCase()]};
  }
  // Ne pas laisser une ancienne copie en cas de déplacement vers un autre client.
  if(!remove)return {sql:sql+' AND (client=? OR NOT EXISTS (SELECT 1 FROM portal_grants g WHERE g.owner=records.owner AND g.client=records.client))',params:[...params,row.clientId]};
  return {sql:sql+' AND client=?',params:[...params,row.clientId]};
}

// Contrôle de bout en bout sans lire ni publier de fiche et sans envoi de courriel.
export async function checkPortal(config:Portal){
  return transmit(config,{at:Date.now(),grant:crypto.randomUUID(),ping:true});
}
