import {env} from 'cloudflare:workers';
import {currentAccount} from '../../../lib/login';
import {recordsRequest} from '../../../lib/records-service';

export const dynamic='force-dynamic';

// La session et l'entreprise sont contrôlées avant toute lecture ou écriture.
function handle(request:Request){
  return recordsRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,env.LIMITE_ECRITURES,!!env.PHOTOS);
}
export {handle as GET,handle as POST};
