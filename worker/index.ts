import handler from 'vinext/server/fetch-handler';
import {eraseClosed} from '../lib/closing-service';
import {letterSender} from '../lib/mail';
import {respond} from '../lib/private-response';

const development=process.env.NODE_ENV==='development';

export default {
  fetch(request,env,ctx){
    return respond(request,async input=>handler.fetch(input,env,ctx),development);
  },
  // Chaque nuit, à l'heure écrite dans wrangler.jsonc.
  async scheduled(_controller,env){
    await eraseClosed({db:env.DB,post:letterSender(env,development)});
  }
} satisfies ExportedHandler<Cloudflare.Env>;
