import {env} from 'cloudflare:workers';
import {agreementRequest} from '../../../lib/agreement-service';
import {currentAccount} from '../../../lib/login';

export const dynamic='force-dynamic';

export function POST(request:Request){
  return agreementRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB);
}
