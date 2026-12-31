import {env,waitUntil} from 'cloudflare:workers';
import {cashierFor} from '../../../../lib/cashier';
import {checkoutNews} from '../../../../lib/checkout-service';
import {letterSender} from '../../../../lib/mail';

export const dynamic='force-dynamic';

// Les messages du prestataire. Sans clé de test, cette adresse répond qu'elle n'existe pas.
export function POST(request:Request){return checkoutNews(request,env.DB,{cashier:cashierFor(env,request.url),post:letterSender(env,process.env.NODE_ENV==='development'),background:work=>waitUntil(work)})}
