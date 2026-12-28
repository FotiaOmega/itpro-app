import {env,waitUntil} from 'cloudflare:workers';
import {bookingRequest} from '../../../lib/booking-service';
import {letterSender} from '../../../lib/mail';
import {robotGuard} from '../../../lib/turnstile';

export const dynamic='force-dynamic';
const development=process.env.NODE_ENV==='development';

// Une page publique, sans session : son adresse désigne l'entreprise, et n'en montre que les heures libres.
export function POST(request:Request){
  return bookingRequest(request,{db:env.DB,allowed:env.COMPTES_AUTORISES,post:letterSender(env,development),guard:robotGuard(env,development,'rendez-vous'),pace:env.LIMITE_ESSAIS,background:work=>waitUntil(work)});
}
