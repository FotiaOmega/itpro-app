import {env} from 'cloudflare:workers';
import {offersFor} from '../../plans';
import {currentAccount} from '../../../lib/login';
import {outsideRequest} from '../../../lib/outside-service';
import {servicesFor} from '../../../lib/services';

export const dynamic='force-dynamic';

// Les services extérieurs : SMS, propositions de texte, publication, lettre recommandée électronique (« lib/outside-service.ts »). Aucun n'est branché : la route répond « pas ouverte ».
export function POST(request:Request){
  return outsideRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{services:servicesFor(env,request.url),offers:offersFor(env),pace:env.LIMITE_ESSAIS});
}
