import {env,waitUntil} from 'cloudflare:workers';
import {cashierFor} from '../../../lib/cashier';
import {servicesFor} from '../../../lib/services';
import {currentAccount} from '../../../lib/login';
import {recordsRequest} from '../../../lib/records-service';
import {offersFor} from '../../plans';

export const dynamic='force-dynamic';

// La session et l'entreprise sont contrôlées avant toute lecture ou écriture.
function handle(request:Request){
  return recordsRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{pace:env.LIMITE_ECRITURES,album:!!env.PHOTOS,offers:offersFor(env),cashier:cashierFor(env,request.url),services:servicesFor(env,request.url),background:work=>waitUntil(work)});
}
export {handle as GET,handle as POST};
