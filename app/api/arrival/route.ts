import {env} from 'cloudflare:workers';
import {offersFor} from '../../plans';
import {arrivalRequest} from '../../../lib/arrival-service';
import {currentAccount} from '../../../lib/login';

export const dynamic='force-dynamic';

// « En route » : l'artisan connecté prépare le lien, son client lit l'heure prévue (« lib/arrival-service.ts »).
export function POST(request:Request){
  return arrivalRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{pace:env.LIMITE_ESSAIS,offers:offersFor(env)});
}
