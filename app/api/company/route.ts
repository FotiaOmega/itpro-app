import {env} from 'cloudflare:workers';
import {companyRequest} from '../../../lib/company-service';
import {offersFor} from '../../plans';
import {currentAccount} from '../../../lib/login';

export const dynamic='force-dynamic';

export function POST(request:Request){
  return companyRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{offers:offersFor(env)});
}
