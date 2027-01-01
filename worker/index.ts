import handler from 'vinext/server/fetch-handler';
import {offersFor} from '../app/plans';
import siteStyle from '../app/site.css?raw';
import tints from '../app/tints.css?raw';
import tokens from '../app/tokens.css?raw';
import {eraseClosed} from '../lib/closing-service';
import {homeOf,sweepDomains} from '../lib/domains';
import {letterSender} from '../lib/mail';
import {eraseSpots,sweepPhotos} from '../lib/photo-service';
import {renewPlans} from '../lib/plan-service';
import {refreshPrices} from '../lib/price-service';
import {indexed,servicesFor} from '../lib/services';
import {publicPage} from '../lib/public-page';
import {respond} from '../lib/private-response';

// Le numéro va sur les scripts écrits dans la page. Les fichiers de l'application n'en ont pas besoin : leur adresse suffit.
const mark=(page:Response,nonce:string)=>new HTMLRewriter().on('script:not([src])',{element(script){script.setAttribute('nonce',nonce)}}).transform(page);

// Une page publique porte ses couleurs et ses mesures avec elle : un seul aller-retour. Sa police a une adresse fixe, elle ne vient pas du paquet de l'application.
const style=(tokens.replace(/@font-face\{[^}]*\}/,"@font-face{font-family:Bricolage;src:url('/polices/bricolage-grotesque.woff2') format('woff2');font-weight:200 800;font-display:swap}")+tints+siteStyle).replace(/\/\*[^]*?\*\//g,'').replace(/\n\s*/g,'');

export default {
  async fetch(request,env,ctx){
    // Le site et la carte d'une entreprise sortent d'ici, sans passer par l'application.
    const open=await publicPage(request,env.DB,{style,index:env.REFERENCEMENT==='ouvert',pictures:!!env.PHOTOS,domains:homeOf(env),offers:offersFor(env)});
    if(open)return open;
    return respond(request,async asked=>handler.fetch(asked,env,ctx),mark,!!servicesFor(env,request.url).visio);
  },
  // Chaque nuit, à l'heure écrite dans wrangler.jsonc.
  async scheduled(_controller,env){
    await eraseClosed({db:env.DB,store:env.PHOTOS,post:letterSender(env,process.env.NODE_ENV==='development')});
    // Après les fiches : l'image d'une photo ou d'un travail effacé part la même nuit.
    await sweepPhotos({db:env.DB,store:env.PHOTOS});
    await eraseSpots(env.DB);
    await renewPlans(env.DB);
    // L'indice des prix d'achat, fermé aujourd'hui. Il passe en dernier : s'il échoue, le reste est fait.
    if(indexed(env))await refreshPrices(env.DB);
    // Les noms de domaine qu'aucun site ne porte plus. Aucune adresse ici : les prestataires simulés ne répondent qu'à « localhost ».
    const {domaine}=servicesFor(env,'https://nuit.invalid/');
    if(domaine)await sweepDomains(env.DB,domaine);
  }
} satisfies ExportedHandler<Cloudflare.Env>;
