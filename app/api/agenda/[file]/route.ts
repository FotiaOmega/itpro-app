import {env} from 'cloudflare:workers';
import {offersFor} from '../../../plans';
import {feedRequest} from '../../../../lib/open-data';

export const dynamic='force-dynamic';

// Le planning, relu par l'agenda d'un téléphone (« lib/open-data.ts »).
export function GET(request:Request){
  return feedRequest(request,env.DB,{offers:offersFor(env),pace:env.LIMITE_ACCES});
}
