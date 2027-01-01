import {env} from 'cloudflare:workers';
import {bellRequest} from '../../../lib/bell-service';
import {currentAccount} from '../../../lib/login';
import {servicesFor} from '../../../lib/services';

export const dynamic='force-dynamic';

// Les appareils à prévenir (« lib/bell-service.ts »). Sans clé, la route répond « pas ouverte ».
export function POST(request:Request){
  return bellRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{bell:servicesFor(env,request.url).alerte,pace:env.LIMITE_ESSAIS});
}
