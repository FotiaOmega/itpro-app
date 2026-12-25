import {env,waitUntil} from 'cloudflare:workers';
import {closingRequest} from '../../../lib/closing-service';
import {currentAccount} from '../../../lib/login';
import {letterSender} from '../../../lib/mail';

export const dynamic='force-dynamic';

export function POST(request:Request){
  return closingRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{
    post:letterSender(env,process.env.NODE_ENV==='development'),background:work=>waitUntil(work)
  });
}
