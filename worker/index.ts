import handler from 'vinext/server/fetch-handler';
import {eraseClosed} from '../lib/closing-service';
import {letterSender} from '../lib/mail';
import {sweepPhotos} from '../lib/photo-service';
import {renewPlans} from '../lib/plan-service';
import {respond} from '../lib/private-response';

// Le numéro va sur les scripts écrits dans la page. Les fichiers de l'application n'en ont pas besoin : leur adresse suffit.
const mark=(page:Response,nonce:string)=>new HTMLRewriter().on('script:not([src])',{element(script){script.setAttribute('nonce',nonce)}}).transform(page);

export default {
  fetch(request,env,ctx){
    return respond(request,async asked=>handler.fetch(asked,env,ctx),mark);
  },
  // Chaque nuit, à l'heure écrite dans wrangler.jsonc.
  async scheduled(_controller,env){
    await eraseClosed({db:env.DB,store:env.PHOTOS,post:letterSender(env,process.env.NODE_ENV==='development')});
    // Après les fiches : l'image d'une photo ou d'un travail effacé part la même nuit.
    await sweepPhotos({db:env.DB,store:env.PHOTOS});
    await renewPlans(env.DB);
  }
} satisfies ExportedHandler<Cloudflare.Env>;
