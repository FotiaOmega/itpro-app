import {env} from 'cloudflare:workers';
import {currentAccount} from '../../../lib/login';
import {tagRequest} from '../../../lib/tag-service';
import {offersFor} from '../../plans';

export const dynamic='force-dynamic';

export const POST=(request:Request)=>tagRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{pace:env.LIMITE_ECRITURES,offers:offersFor(env)});
