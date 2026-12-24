import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../app/chatgpt-auth';
import {requireAdmin as gate} from './admin';

// Point d'entrée unique des routes : identité fournie par l'hébergeur, liste lue dans l'environnement serveur.
export function allowedAdminIds(){
  return env.ALLOWED_ADMIN_IDS??(typeof process!=='undefined'?process.env?.ALLOWED_ADMIN_IDS:undefined);
}

export function requireAdmin(){
  return gate(getChatGPTUser,allowedAdminIds());
}
