import {env} from 'cloudflare:workers';
import {deskRequest} from '../../../lib/booking-service';
import {currentAccount} from '../../../lib/login';

export const dynamic='force-dynamic';

export const POST=(request:Request)=>deskRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB);
