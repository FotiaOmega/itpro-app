import {env} from 'cloudflare:workers';
import {offersFor} from '../../plans';
import {currentAccount} from '../../../lib/login';
import {servicesFor} from '../../../lib/services';
import {visioRequest} from '../../../lib/visio-service';

export const dynamic='force-dynamic';

// Le diagnostic en vidéo : présente deux appareils l'un à l'autre (« lib/visio-service.ts »). L'image ne passe pas ici.
export function POST(request:Request){
  return visioRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{services:servicesFor(env,request.url),pace:env.LIMITE_ACCES,offers:offersFor(env)});
}
