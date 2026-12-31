import {env,waitUntil} from 'cloudflare:workers';
import {offersFor} from '../../plans';
import {cashierFor} from '../../../lib/cashier';
import {guestRequest} from '../../../lib/guest-service';
import {letterSender} from '../../../lib/mail';

export const dynamic='force-dynamic';

// L'espace d'un client. Aucun compte : le lien secret et le code disent qui il est (« lib/guest-service.ts »).
function handle(request:Request){
  return guestRequest(request,env.DB,{post:letterSender(env,process.env.NODE_ENV==='development'),background:work=>waitUntil(work),store:env.PHOTOS,pace:env.LIMITE_ESSAIS,offers:offersFor(env),cashier:cashierFor(env,request.url)});
}
export {handle as GET,handle as POST};
