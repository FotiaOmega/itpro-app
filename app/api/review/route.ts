import {env,waitUntil} from 'cloudflare:workers';
import {offersFor} from '../../plans';
import {letterSender} from '../../../lib/mail';
import {reviewRequest} from '../../../lib/review-service';

export const dynamic='force-dynamic';

// L'avis d'un client, avec son lien personnel (« lib/review-service.ts »).
export function POST(request:Request){
  return reviewRequest(request,env.DB,{post:letterSender(env,process.env.NODE_ENV==='development'),background:work=>waitUntil(work),pace:env.LIMITE_ESSAIS,offers:offersFor(env)});
}
