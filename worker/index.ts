import handler from 'vinext/server/fetch-handler';
import {respond} from '../lib/private-response';

export default {
  fetch(request,env,ctx){
    return respond(request,async()=>handler.fetch(request,env,ctx));
  }
} satisfies ExportedHandler<Cloudflare.Env>;
