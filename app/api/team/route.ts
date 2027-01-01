import {env} from 'cloudflare:workers';
import {offersFor} from '../../plans';
import {currentAccount} from '../../../lib/login';
import {teamRequest} from '../../../lib/team-service';

export const dynamic='force-dynamic';

export function POST(request:Request){
  return teamRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{offers:offersFor(env)});
}
