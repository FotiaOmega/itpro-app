import {env,waitUntil} from 'cloudflare:workers';
import {offersFor} from '../../plans';
import {currentAccount} from '../../../lib/login';
import {letterSender} from '../../../lib/mail';
import {missionRequest} from '../../../lib/mission-service';

export const dynamic='force-dynamic';

// Un travail confié à un confrère : l'artisan connecté prépare le lien, son confrère lit, répond et envoie ses photos (« lib/mission-service.ts »).
export function POST(request:Request){
  return missionRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{post:letterSender(env,process.env.NODE_ENV==='development'),background:work=>waitUntil(work),store:env.PHOTOS,pace:env.LIMITE_ESSAIS,offers:offersFor(env)});
}
