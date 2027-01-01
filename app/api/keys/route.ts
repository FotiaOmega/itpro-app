import {env} from 'cloudflare:workers';
import {offersFor} from '../../plans';
import {keysRequest} from '../../../lib/key-service';
import {currentAccount} from '../../../lib/login';

export const dynamic='force-dynamic';

// Les accès donnés à d'autres logiciels (« lib/key-service.ts »).
export function POST(request:Request){
  return keysRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{offers:offersFor(env)});
}
