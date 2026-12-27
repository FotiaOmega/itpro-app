import {env} from 'cloudflare:workers';
import {currentAccount} from '../../../lib/login';
import {exportRequest} from '../../../lib/export-service';

export const dynamic='force-dynamic';

export function POST(request:Request){
  return exportRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB);
}
