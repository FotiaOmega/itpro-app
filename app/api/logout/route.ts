import {env} from 'cloudflare:workers';
import {signOut} from '../../../lib/login';

export const dynamic='force-dynamic';

export function POST(request:Request){
  return signOut(request,{db:env.DB});
}
