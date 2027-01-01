import {env,waitUntil} from 'cloudflare:workers';
import {offersFor} from '../../plans';
import {newsSender} from '../../../lib/news-sender';
import {reviewRequest} from '../../../lib/review-service';

export const dynamic='force-dynamic';

// L'avis d'un client, avec son lien personnel (« lib/review-service.ts »).
export function POST(request:Request){
  return reviewRequest(request,env.DB,{post:newsSender(env,request.url),background:work=>waitUntil(work),pace:env.LIMITE_ESSAIS,offers:offersFor(env)});
}
