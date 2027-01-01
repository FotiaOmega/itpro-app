import {env} from 'cloudflare:workers';
import {currentAccount} from '../../../lib/login';
import {photosRequest} from '../../../lib/photo-service';
import {offersFor} from '../../plans';

export const dynamic='force-dynamic';

function handle(request:Request){
  return photosRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,env.PHOTOS,{pace:env.LIMITE_ECRITURES,offers:offersFor(env)});
}
export {handle as GET,handle as POST};
