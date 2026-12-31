import {env} from 'cloudflare:workers';
import {currentAccount} from '../../../lib/login';
import {filesRequest} from '../../../lib/file-service';
import {offersFor} from '../../plans';

export const dynamic='force-dynamic';

function handle(request:Request){
  return filesRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,env.PHOTOS,{pace:env.LIMITE_ECRITURES,offers:offersFor(env)});
}
export {handle as GET,handle as POST};
