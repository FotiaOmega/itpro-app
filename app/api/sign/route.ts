import {env,waitUntil} from 'cloudflare:workers';
import {letterSender} from '../../../lib/mail';
import {signRequest} from '../../../lib/signing-service';

export const dynamic='force-dynamic';

// La page du client n'a pas de session : le lien et le code reçu par e-mail en tiennent lieu, pour un seul devis.
export function POST(request:Request){
  return signRequest(request,{db:env.DB,post:letterSender(env,process.env.NODE_ENV==='development'),pace:env.LIMITE_ESSAIS,background:work=>waitUntil(work)});
}
