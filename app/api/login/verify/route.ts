import {env} from 'cloudflare:workers';
import {checkCode} from '../../../../lib/login';

export const dynamic='force-dynamic';

export function POST(request:Request){
  return checkCode(request,{db:env.DB,allowed:env.COMPTES_AUTORISES,pace:env.LIMITE_ESSAIS,key:env.CLE_DOUBLE_VERIFICATION});
}
