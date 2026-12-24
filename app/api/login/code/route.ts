import {env,waitUntil} from 'cloudflare:workers';
import {askCode} from '../../../../lib/login';
import {codeSender} from '../../../../lib/mail';

export const dynamic='force-dynamic';

export function POST(request:Request){
  return askCode(request,{
    db:env.DB,allowed:env.COMPTES_AUTORISES,
    send:codeSender(env,process.env.NODE_ENV==='development'),
    background:work=>waitUntil(work)
  });
}
