import handler from 'vinext/server/fetch-handler';
import {eraseClosed} from '../lib/closing-service';
import {letterSender,localDevelopment} from '../lib/mail';
import {respond} from '../lib/private-response';

export default {
  fetch(request,env,ctx){
    return respond(request,async input=>handler.fetch(input,env,ctx),localDevelopment(request));
  },
  // Chaque nuit, à l'heure écrite dans wrangler.jsonc.
  async scheduled(_controller,env){
    await eraseClosed({db:env.DB,post:letterSender(env,false)});
  }
} satisfies ExportedHandler<Cloudflare.Env>;
