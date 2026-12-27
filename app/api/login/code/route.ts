import {env,waitUntil} from 'cloudflare:workers';
import {askCode,loginScreen} from '../../../../lib/login';
import {codeSender,localDevelopment} from '../../../../lib/mail';
import {robotGuard} from '../../../../lib/turnstile';

export const dynamic='force-dynamic';

export const GET=(request:Request)=>loginScreen(robotGuard(env,localDevelopment(request)));
export function POST(request:Request){
  const development=localDevelopment(request);
  return askCode(request,{
    db:env.DB,allowed:env.COMPTES_AUTORISES,pace:env.LIMITE_DEMANDES,
    guard:robotGuard(env,development),send:codeSender(env,development),
    background:work=>waitUntil(work)
  });
}
