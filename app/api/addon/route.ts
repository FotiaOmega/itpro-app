import {env,waitUntil} from 'cloudflare:workers';
import {offersFor} from '../../plans';
import {cashierFor} from '../../../lib/cashier';
import {addonRequest} from '../../../lib/addon-service';
import {currentAccount} from '../../../lib/login';
import {letterSender} from '../../../lib/mail';

export const dynamic='force-dynamic';

// Des travaux en plus : l'artisan prépare le lien, son client l'ouvre sans compte (« lib/addon-service.ts »).
export function POST(request:Request){
  return addonRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{post:letterSender(env,process.env.NODE_ENV==='development'),store:env.PHOTOS,background:work=>waitUntil(work),pace:env.LIMITE_ESSAIS,offers:offersFor(env),cashier:cashierFor(env,request.url)});
}
