import {env} from 'cloudflare:workers';
import {currentAccount} from '../../../lib/login';
import {photosRequest} from '../../../lib/photo-service';

export const dynamic='force-dynamic';

const answer=(request:Request)=>photosRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,env.PHOTOS);
export const GET=answer;
export const POST=answer;
