import {env,waitUntil} from 'cloudflare:workers';
import {callRequest} from '../../../lib/call-service';
import {smsSender,type SmsEnv} from '../../../lib/sms';

export const dynamic='force-dynamic';

// Fermée tant que les réglages de Twilio ne sont pas posés. Ils sont facultatifs : le reste de l'application marche sans eux.
export function POST(request:Request){
  const sms=env as SmsEnv;
  return callRequest(request,{db:env.DB,key:sms.TWILIO_JETON,sms:smsSender(sms),background:work=>waitUntil(work)});
}
