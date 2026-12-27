import {z} from 'zod';
import {digest} from '../app/seal';
import type {Account} from './login';
import {error,fromApp,readBody,reply,spaceFor} from './requests';
import {outcome,securityLog,type References} from './security-log';
import {limitAction} from './rate-limit';

type Db=Pick<D1Database,'prepare'|'batch'>;
const envelope=z.union([
  z.object({action:z.literal('prepare')}).strict(),
  z.object({action:z.enum(['ready','failed','cancelled']),operation:z.uuidv4()}).strict(),
]);
const reported={ready:'reported_ready',failed:'reported_failed',cancelled:'reported_cancelled'} as const;

// Le ZIP reste sur l'appareil. Un reçu temporaire relie la préparation à un unique résultat déclaré par le navigateur.
export async function exportRequest(request:Request,identity:()=>Promise<Account|null>,db:Db,now=Date.now()){
  const refs:References={};
  let event:'zip_prepare'|'zip_result'='zip_prepare';
  const finish=async(response:Response,result=outcome(response.status))=>{
    await securityLog(event,result,refs);
    return response;
  };
  try{
    if(request.method!=='POST')return finish(error('Méthode refusée.',405));
    if(!fromApp(request))return finish(error('Requête refusée.',403));
    const user=await identity();
    if(!user)return finish(error('Connexion requise.',401));
    const {company,account}=user;
    if(!company||request.headers.get('x-app-space')!==await spaceFor(company))return finish(error('Espace modifié. Rouvre l’application.',412));
    refs.company=company;
    const body=await readBody(request,256,'Demande trop longue.');
    if(body instanceof Response)return finish(body);
    const parsed=envelope.safeParse(body.value);
    if(!parsed.success)return finish(error('Demande incomprise. Actualise la page.',422));
    const data=parsed.data;
    event=data.action==='prepare'?'zip_prepare':'zip_result';
    const refusal=await limitAction(db,company,event,now);
    if(refusal)return finish(refusal);
    const receipt=async(id:string)=>'zip:'+await digest(JSON.stringify([company,account,id]));
    if(data.action==='prepare'){
      const operation=crypto.randomUUID();
      await db.batch([
        db.prepare('DELETE FROM limits WHERE expires<=?').bind(now),
        db.prepare('INSERT INTO limits (id,count,expires) VALUES (?,1,?)').bind(await receipt(operation),now+15*60_000),
      ]);
      refs.operation=operation;
      return finish(reply({operation},202));
    }
    const used=await db.prepare('DELETE FROM limits WHERE id=? AND expires>?').bind(await receipt(data.operation),now).run();
    if(!used.meta.changes)return finish(error('Préparation inconnue ou expirée.',409));
    refs.operation=data.operation;
    return finish(reply({}),reported[data.action]);
  }catch{return finish(error('Préparation momentanément indisponible. Réessaie dans un instant.',503))}
}
