import {env} from 'cloudflare:workers';
import {currentAccount} from '../../../lib/login';
import {securityRequest} from '../../../lib/security-service';

export const dynamic='force-dynamic';

export function POST(request:Request){
  return securityRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{key:env.CLE_DOUBLE_VERIFICATION});
}
