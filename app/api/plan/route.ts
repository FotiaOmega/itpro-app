import {env} from 'cloudflare:workers';
import {offersFor} from '../../plans';
import {currentAccount} from '../../../lib/login';
import {planRequest} from '../../../lib/plan-service';
import {tillFor} from '../../../lib/till';

export const dynamic='force-dynamic';

export function POST(request:Request){
  return planRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{till:tillFor(env,request.url),offers:offersFor(env)});
}
