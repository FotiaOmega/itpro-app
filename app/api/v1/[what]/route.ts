import {env,waitUntil} from 'cloudflare:workers';
import {offersFor} from '../../../plans';
import {newsSender} from '../../../../lib/news-sender';
import {openRequest} from '../../../../lib/open-data';
import {servicesFor} from '../../../../lib/services';

export const dynamic='force-dynamic';

// Ce qu'un autre logiciel lit ou dépose, avec un accès donné par l'artisan (« lib/open-data.ts »).
function handle(request:Request){
  return openRequest(request,env.DB,{services:servicesFor(env,request.url),offers:offersFor(env),pace:env.LIMITE_ACCES,post:newsSender(env,request.url),background:work=>waitUntil(work)});
}
export {handle as GET,handle as POST};
