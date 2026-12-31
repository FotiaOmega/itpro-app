import {env,waitUntil} from 'cloudflare:workers';
import {offersFor} from '../../plans';
import {cashierFor} from '../../../lib/cashier';
import {checkoutRequest} from '../../../lib/checkout-service';
import {currentAccount} from '../../../lib/login';
import {letterSender} from '../../../lib/mail';

export const dynamic='force-dynamic';

// Le paiement en ligne : l'artisan prépare le lien, son client paie chez le prestataire (« lib/checkout-service.ts »). Sans caisse, rien ne s'ouvre.
export function POST(request:Request){
  return checkoutRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{cashier:cashierFor(env,request.url),post:letterSender(env,process.env.NODE_ENV==='development'),background:work=>waitUntil(work),pace:env.LIMITE_ESSAIS,offers:offersFor(env)});
}
