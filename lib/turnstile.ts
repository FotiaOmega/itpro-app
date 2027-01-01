// Turnstile, la protection de Cloudflare contre les robots. La page obtient un jeton, le serveur le fait vérifier.
type Keys={TURNSTILE_CLE_SITE?:string;TURNSTILE_CLE_SECRETE?:string};
export type Guard={site:string;human:(token:unknown,request:Request)=>Promise<boolean>};

// Les clés d'essai publiées par Cloudflare laissent passer tout le monde.
const trial=(key:string)=>/^[123]x0{10}/.test(key);
// En ligne, il faut deux vraies clés : sans elles, la connexion reste fermée.
// Sur l'ordinateur de développement, rien n'est demandé tant qu'aucune clé n'est posée.
// « wanted » : l'écran d'où vient le jeton. Celui d'une demande ne sert pas à se connecter.
export function robotGuard({TURNSTILE_CLE_SITE:site,TURNSTILE_CLE_SECRETE:secret}:Keys,development:boolean,wanted:'connexion'|'demande'='connexion'):Guard|null{
  if(!site||!secret)return development?{site:'',human:async()=>true}:null;
  if(!development&&(trial(site)||trial(secret)))return null;
  return {site,async human(token,request){
    if(typeof token!=='string'||!token||token.length>2048)return false;
    const answer=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret,response:token}),signal:AbortSignal.timeout(8_000)
    });
    const {success,action,hostname}=await answer.json() as {success?:unknown;action?:string;hostname?:string};
    // Le jeton doit venir de cet écran et de cette adresse. Les clés d'essai ne donnent ni l'un ni l'autre.
    return success===true&&(trial(secret)||(action===wanted&&hostname===new URL(request.url).hostname));
  }};
}
