import {z} from 'zod';
import {current,type Given} from '../app/agreement';
import type {Account} from './login';
import {closedAccount,error,fromApp,readBody,reply,spaceFor} from './requests';

type Db=Pick<D1Database,'prepare'|'batch'>;
const envelope=z.object({version:z.literal(current.version)}).strict();

// L'écran envoie la version qu'il a montrée. Si les textes ont changé depuis, l'artisan doit d'abord les relire.
export const notAgreed=()=>error('Accepte les deux textes pour continuer. S’ils viennent de changer, actualise la page pour les relire.',422);
// L'heure est celle du serveur. Un second clic garde la première, et un compte fermé n'accepte plus rien.
export const agree=(db:Pick<Db,'prepare'>,company:string)=>db.prepare('INSERT INTO agreements (company,version,at) SELECT id,?,? FROM companies WHERE id=? AND closed IS NULL ON CONFLICT DO NOTHING').bind(current.version,Date.now(),company);
export const given=(db:Pick<Db,'prepare'>,company:string)=>db.prepare('SELECT version,at FROM agreements WHERE company=? ORDER BY version').bind(company);

// L'accord d'une entreprise déjà ouverte, quand les textes changent. Le premier accord part avec sa création (« company-service »).
export async function agreementRequest(request:Request,identity:()=>Promise<Pick<Account,'company'|'closed'>|null>,db:Db){
  try{
    const user=await identity();
    if(!user)return error('Connexion requise.',401);
    if(!fromApp(request))return error('Requête refusée.',403);
    const data=await readBody(request,2_000,'Demande trop longue.');
    if(data instanceof Response)return data;
    const {company}=user;
    if(!company||request.headers.get('x-app-space')!==await spaceFor(company))return error('Espace modifié. Rouvre l’application.',412);
    if(!envelope.safeParse(data.value).success)return notAgreed();
    const [,{results}]=await db.batch<Given>([agree(db,company),given(db,company)]);
    // Rien n'est entré : le compte vient de fermer.
    return results.some(({version})=>version===current.version)?reply({agreements:results}):closedAccount();
  }catch{return error('Accord non confirmé. Réessaie dans un instant.',503)}
}
