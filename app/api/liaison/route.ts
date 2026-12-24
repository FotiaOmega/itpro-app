import {env} from 'cloudflare:workers';
import {privacyHeaders} from '../../../lib/private-response';
import {checkPortal} from '../../../lib/client-portal';
import {requireAdmin} from '../../../lib/admin-env';

export const dynamic='force-dynamic';

// Sonde ouverte dans le navigateur par le propriétaire connecté : aucun appel de serveur à serveur.
// Sans compte autorisé, aucune signature n'est produite. Aucune information de configuration en réponse.
export async function GET(){
  const admin=await requireAdmin();
  if(admin instanceof Response)return admin;
  const result=await checkPortal({key:env.PORTAL_SIGNING_KEY});
  return Response.json(result,{status:result.ok?200:503,headers:privacyHeaders(true)});
}
