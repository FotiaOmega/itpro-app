import {env,waitUntil} from 'cloudflare:workers';
import {offersFor} from '../../plans';
import {currentAccount} from '../../../lib/login';
import {newsSender} from '../../../lib/news-sender';
import {relayRequest} from '../../../lib/relay-service';

export const dynamic='force-dynamic';

// Un chantier transmis : l'artisan connecté le propose, son confrère répond avec un lien (« lib/relay-service.ts »).
export function POST(request:Request){
  return relayRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{post:newsSender(env,request.url),background:work=>waitUntil(work),store:env.PHOTOS,pace:env.LIMITE_ESSAIS,offers:offersFor(env)});
}
