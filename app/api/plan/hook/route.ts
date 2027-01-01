import {env} from 'cloudflare:workers';
import {planNews} from '../../../../lib/plan-service';
import {tillFor} from '../../../../lib/till';

export const dynamic='force-dynamic';

// Les messages de Stripe. Sans clé de test, cette adresse répond qu'elle n'existe pas.
export function POST(request:Request){return planNews(request,env.DB,{till:tillFor(env,request.url)})}
