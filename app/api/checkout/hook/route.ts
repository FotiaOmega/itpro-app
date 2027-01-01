import {env,waitUntil} from 'cloudflare:workers';
import {cashierFor} from '../../../../lib/cashier';
import {checkoutNews} from '../../../../lib/checkout-service';
import {newsSender} from '../../../../lib/news-sender';

export const dynamic='force-dynamic';

// Les messages du prestataire. Sans clé de test, cette adresse répond qu'elle n'existe pas.
export function POST(request:Request){return checkoutNews(request,env.DB,{cashier:cashierFor(env,request.url),post:newsSender(env,request.url),background:work=>waitUntil(work)})}
