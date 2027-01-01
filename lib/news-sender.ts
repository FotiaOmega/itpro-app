import {ringing} from './bell-service';
import {letterSender} from './mail';
import {servicesFor} from './services';

// L'envoi d'une route qui prévient l'artisan : la nouvelle part par e-mail, et sonne aussi sur ses appareils quand les notifications sont ouvertes.
export const newsSender=(env:Cloudflare.Env,url:string)=>ringing(letterSender(env,process.env.NODE_ENV==='development'),env.DB,servicesFor(env,url).alerte);
