import {env} from 'cloudflare:workers';
import {offersFor} from '../../plans';
import {currentAccount} from '../../../lib/login';
import {letterSender} from '../../../lib/mail';
import {portalRequest} from '../../../lib/portal-service';

export const dynamic='force-dynamic';

export function POST(request:Request){
  return portalRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{post:letterSender(env,process.env.NODE_ENV==='development'),offers:offersFor(env)});
}
