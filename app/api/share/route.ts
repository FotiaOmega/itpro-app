import {env} from 'cloudflare:workers';
import {currentAccount} from '../../../lib/login';
import {shareRequest} from '../../../lib/share-service';
import {offersFor} from '../../plans';

export const dynamic='force-dynamic';

// Transmettre un document avec un lien secret : l'artisan le prépare, la personne l'ouvre sans compte (« lib/share-service.ts »).
export const POST=(request:Request)=>shareRequest(request,()=>currentAccount(request,{db:env.DB,allowed:env.COMPTES_AUTORISES}),env.DB,{store:env.PHOTOS,pace:env.LIMITE_ESSAIS,offers:offersFor(env)});
