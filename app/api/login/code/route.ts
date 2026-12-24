import {env,waitUntil} from 'cloudflare:workers';
import {askCode,loginScreen} from '../../../../lib/login';
import {codeSender} from '../../../../lib/mail';
import {robotGuard} from '../../../../lib/turnstile';

export const dynamic='force-dynamic';
const development=process.env.NODE_ENV==='development';

export const GET=()=>loginScreen(robotGuard(env,development));
export function POST(request:Request){
  return askCode(request,{
    db:env.DB,allowed:env.COMPTES_AUTORISES,pace:env.LIMITE_DEMANDES,
    guard:robotGuard(env,development),send:codeSender(env,development),
    background:work=>waitUntil(work)
  });
}
