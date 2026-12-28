import {env} from 'cloudflare:workers';
import {currentAccount} from '../../../lib/login';
import {letterSender} from '../../../lib/mail';
import {linkRequest} from '../../../lib/signing-service';

export const dynamic='force-dynamic';

export function POST(request:Request){
  return linkRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{mail:!!letterSender(env,process.env.NODE_ENV==='development')});
}
