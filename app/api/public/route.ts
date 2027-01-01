import {env,waitUntil} from 'cloudflare:workers';
import {offersFor} from '../../plans';
import {leadRequest} from '../../../lib/lead-service';
import {newsSender} from '../../../lib/news-sender';
import {robotGuard} from '../../../lib/turnstile';

export const dynamic='force-dynamic';
const development=process.env.NODE_ENV==='development';

// Une demande sans compte : le site, la carte de visite et le parrainage (« lib/lead-service.ts »).
function handle(request:Request){
  return leadRequest(request,env.DB,{guard:robotGuard(env,development,'demande'),pace:env.LIMITE_ESSAIS,post:newsSender(env,request.url),background:work=>waitUntil(work),store:env.PHOTOS,offers:offersFor(env)});
}
export {handle as GET,handle as POST};
