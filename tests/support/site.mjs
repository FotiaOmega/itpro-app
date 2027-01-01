import {createHash} from 'node:crypto';
import {openBase,asD1} from './base.mjs';
import {askCode,checkCode,currentAccount,signOut} from '../../lib/login.ts';
import {agreementRequest} from '../../lib/agreement-service.ts';
import {companyRequest} from '../../lib/company-service.ts';
import {closingRequest,eraseClosed} from '../../lib/closing-service.ts';
import {securityRequest} from '../../lib/security-service.ts';
import {recordsRequest} from '../../lib/records-service.ts';
import {photosRequest,sweepPhotos} from '../../lib/photo-service.ts';
import {filesRequest} from '../../lib/file-service.ts';
import {planNews,planRequest,renewPlans} from '../../lib/plan-service.ts';
import {teamRequest} from '../../lib/team-service.ts';
import {portalRequest} from '../../lib/portal-service.ts';
import {guestRequest} from '../../lib/guest-service.ts';
import {siteRequest} from '../../lib/site-service.ts';
import {leadRequest} from '../../lib/lead-service.ts';
import {reviewRequest} from '../../lib/review-service.ts';
import {checkoutNews,checkoutRequest} from '../../lib/checkout-service.ts';
import {arrivalRequest} from '../../lib/arrival-service.ts';
import {visioRequest} from '../../lib/visio-service.ts';
import {missionRequest} from '../../lib/mission-service.ts';
import {relayRequest} from '../../lib/relay-service.ts';
import {tagRequest} from '../../lib/tag-service.ts';
import {addonRequest} from '../../lib/addon-service.ts';
import {shareRequest} from '../../lib/share-service.ts';
import {outsideRequest} from '../../lib/outside-service.ts';
import {keysRequest} from '../../lib/key-service.ts';
import {feedRequest,openRequest} from '../../lib/open-data.ts';
import {publicPage} from '../../lib/public-page.ts';
import {current} from '../../app/agreement.ts';
import {bellRequest,ringing} from '../../lib/bell-service.ts';

// Le vrai code du serveur, sans réseau. Chaque navigateur garde ses propres cookies.
// « sqlite » : une base déjà remplie, à la place d'une base neuve.
export function openSite(allowed,sqlite=openBase()){
  const db=asD1(sqlite),mail=new Map(),letters=[],waits=[];
  // Les e-mails qui ne sont pas un code. « site.post » à null : aucun service d'envoi.
  const site={sqlite,db,browser,mail,letters,enter,post:async(to,letter)=>{letters.push({to,...letter});return true},
    count:table=>sqlite.prepare('SELECT COUNT(*) AS n FROM '+table).get().n,
    // Le rangement des photos : aucun, comme en ligne aujourd'hui. « Object.assign(site,bucket()) » en ouvre un.
    store:null,
    // La tâche de nuit, telle que Cloudflare la lance.
    night:now=>eraseClosed({db,store:site.store,post:site.post,now}),nightPhotos:now=>sweepPhotos({db,store:site.store,now}),
    // Les abonnements : fermés, comme en ligne aujourd'hui. « site.offers » les ouvre, « site.till » dit qui encaisse.
    offers:undefined,till:null,
    // La caisse des artisans : aucune, comme en ligne aujourd'hui.
    cashier:null,renew:()=>renewPlans(db,site.now?.()),
    // Une page publique, telle que « worker/index.ts » la rend. « index » : cette adresse est ouverte aux moteurs de recherche.
    page:(path,{index=false,origin='https://arwetowa.test',domains,method='GET'}={})=>publicPage(new Request(origin+path,{method}),db,{style:'',index,domains,pictures:!!site.store,offers:site.offers,now:site.now?.()})};
  const identity=request=>()=>currentAccount(request,{db,allowed,now:site.now?.()});
  // Une nouvelle pour l'artisan : par e-mail, et sur ses appareils quand les notifications sont ouvertes.
  const news=()=>ringing(site.post,db,site.services?.alerte,()=>site.now?.()??Date.now());
  const routes={
    '/api/login/code':request=>askCode(request,{db,allowed,now:site.now?.(),guard:{site:'',human:async()=>true},send:async(to,code)=>{mail.set(to,code);return true},background:()=>{}}),
    '/api/login/verify':request=>checkCode(request,{db,allowed,key:site.key,now:site.now?.()}),
    '/api/bells':request=>bellRequest(request,identity(request),db,{bell:site.services?.alerte,pace:site.pace,now:site.now?.()}),
    '/api/security':request=>securityRequest(request,identity(request),db,{key:site.key,now:site.now?.()}),
    '/api/plan':request=>planRequest(request,identity(request),db,{till:site.till,offers:site.offers,now:site.now?.()}),
    '/api/team':request=>teamRequest(request,identity(request),db,{offers:site.offers,now:site.now?.()}),
    '/api/portal':request=>portalRequest(request,identity(request),db,{post:site.post,offers:site.offers,now:site.now?.()}),
    // L'espace d'un client : aucun compte, et les e-mails partent par le même service que les autres.
    '/api/client':request=>guestRequest(request,db,{cashier:site.cashier,post:news(),store:site.store,pace:site.pace,offers:site.offers,now:site.now?.(),background:()=>{}}),
    // Le site publié et ce qui en vient. « site.human » dit si le contrôle anti-robot passe.
    '/api/site':request=>siteRequest(request,identity(request),db,{offers:site.offers,now:site.now?.()}),
    // « site.robot » à null : aucune clé de contrôle, comme avant leur réglage en ligne.
    '/api/public':request=>leadRequest(request,db,{guard:site.robot===null?null:{site:'',human:site.human??(async()=>true)},pace:site.pace,post:news(),store:site.store,offers:site.offers,now:site.now?.(),background:work=>waits.push(work)}),
    '/api/review':request=>reviewRequest(request,db,{post:news(),pace:site.pace,offers:site.offers,now:site.now?.(),background:work=>waits.push(work)}),
    '/api/relay':request=>relayRequest(request,identity(request),db,{post:news(),store:site.store,pace:site.pace,offers:site.offers,now:site.now?.(),background:work=>waits.push(work)}),
    '/api/mission':request=>missionRequest(request,identity(request),db,{post:news(),store:site.store,pace:site.pace,offers:site.offers,now:site.now?.(),background:work=>waits.push(work)}),
    '/api/checkout':request=>checkoutRequest(request,identity(request),db,{cashier:site.cashier,post:news(),pace:site.pace,offers:site.offers,now:site.now?.(),background:work=>waits.push(work)}),
    '/api/checkout/hook':request=>checkoutNews(request,db,{cashier:site.cashier,post:news(),now:site.now?.(),background:work=>waits.push(work)}),
    '/api/visio':request=>visioRequest(request,identity(request),db,{services:site.services,pace:site.pace,offers:site.offers,now:site.now?.()}),
    '/api/arrival':request=>arrivalRequest(request,identity(request),db,{pace:site.pace,offers:site.offers,now:site.now?.()}),
    '/api/tag':request=>tagRequest(request,identity(request),db,{pace:site.pace,offers:site.offers,now:site.now?.()}),
    '/api/share':request=>shareRequest(request,identity(request),db,{store:site.store,pace:site.pace,offers:site.offers,now:site.now?.()}),
    '/api/addon':request=>addonRequest(request,identity(request),db,{cashier:site.cashier,post:news(),store:site.store,pace:site.pace,offers:site.offers,now:site.now?.(),background:work=>waits.push(work)}),
    // Les services extérieurs : aucun, comme en ligne aujourd'hui. « site.services » en donne de faux.
    '/api/outside':request=>outsideRequest(request,identity(request),db,{services:site.services,offers:site.offers,now:site.now?.(),pace:site.pace}),
    // Les accès donnés à un autre logiciel, puis ce qu'il lit ou dépose avec eux, sans session.
    '/api/keys':request=>keysRequest(request,identity(request),db,{services:site.services,offers:site.offers,now:site.now?.()}),
    '/api/v1/':request=>openRequest(request,db,{services:site.services,pace:site.pace,post:news(),offers:site.offers,now:site.now?.(),background:work=>waits.push(work)}),
    '/api/agenda/':request=>feedRequest(request,db,{pace:site.pace,offers:site.offers,now:site.now?.()}),
    '/api/plan/hook':request=>planNews(request,db,{till:site.till,now:site.now?.()}),
    '/api/logout':request=>signOut(request,{db}),
    '/api/company':request=>companyRequest(request,identity(request),db,{offers:site.offers,now:site.now?.()}),
    '/api/agreement':request=>agreementRequest(request,identity(request),db),
    '/api/closing':request=>closingRequest(request,identity(request),db,{post:site.post,background:()=>{}}),
    '/api/records':request=>recordsRequest(request,identity(request),db,{cashier:site.cashier,services:site.services,pace:site.pace,album:!!site.store,offers:site.offers,now:site.now?.(),background:work=>waits.push(work)}),
    '/api/photos':request=>photosRequest(request,identity(request),db,site.store,{pace:site.pace,offers:site.offers,now:site.now?.()}),
    '/api/files':request=>filesRequest(request,identity(request),db,site.store,{pace:site.pace,offers:site.offers,now:site.now?.()})
  };
  // Même usage que « fetch » : le navigateur ajoute l'origine et les cookies, puis garde ceux de la réponse.
  function browser(){
    const cookies=new Map();
    return async(path,{headers,...options}={})=>{
      const url=new URL(path,'https://arwetowa.test');
      const response=await (routes[url.pathname]??routes[url.pathname.replace(/[^/]+$/,'')])(new Request(url,{...options,headers:{'Sec-Fetch-Site':'same-origin',
        Cookie:[...cookies].map(pair=>pair.join('=')).join('; '),...headers}}));
      // Ce qui part après la réponse, comme un e-mail : le test lit l'état une fois tout fini.
      await Promise.all(waits.splice(0));
      for(const line of response.headers.getSetCookie()){
        const [,name,value]=line.match(/^([^=]+)=([^;]*)/);
        if(/Max-Age=0(;|$)/.test(line))cookies.delete(name);else cookies.set(name,value);
      }
      return response;
    };
  }
  // Parcours réel : code reçu par e-mail, cookie de session, puis les routes de l'application.
  async function enter(email){
    const call=browser();
    await call('/api/login/code',post({email}));
    await call('/api/login/verify',post({code:mail.get(email)}));
    const inSpace=space=>space?{'X-App-Space':space}:{};
    return {
      call,
      security:async body=>{const r=await call('/api/security',post(body));return {status:r.status,...await r.json()}},
      records:()=>call('/api/records'),
      read:async()=>(await call('/api/records')).json(),
      // Une entreprise neuve part avec l'accord de l'artisan, comme la case cochée à l'écran.
      company:(company,space)=>call('/api/company',post(company.rev?{company}:{company,agreed:current.version},inSpace(space))),
      agree:(space,version=current.version)=>call('/api/agreement',post({version},inSpace(space))),
      write:(row,space,remove=false,headers={})=>call('/api/records',post({row,remove},{...inSpace(space),...headers})),
      // Une facture, un règlement ou un acompte : { billing: … }, { payment: … } ou { deposit: … }.
      send:(body,space)=>call('/api/records',post(body,inSpace(space))),
      closing:(close,space)=>call('/api/closing',post({close},inSpace(space)))
    };
  }
  return site;
}
export const post=(body,headers)=>({method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json','X-App-Request':'manager',...headers}});
// Ce que l'application demande à R2, avec ses limites : mille clés au plus par page et par effacement. « photos » montre ce qui y est rangé.
export function bucket(){
  const photos=new Map();
  const store={
    puts:0,
    async put(key,value,{sha256}={}){
      const body=new Uint8Array(await new Response(value).arrayBuffer());
      if(sha256&&createHash('sha256').update(body).digest('hex')!==sha256)throw Error('put: The SHA-256 checksum you specified did not match what we received. (10037)');
      store.puts++;photos.set(key,{body,uploaded:new Date()});
    },
    async get(key,{range}={}){
      const found=photos.get(key);if(!found)return null;
      const {offset=0,length=found.body.length}=range??{};if(offset>=found.body.length)throw Error('get: The requested range is not satisfiable (10039)');
      return {body:new Blob([found.body.subarray(offset,offset+length)]).stream(),size:found.body.length};
    },
    async delete(keys){const list=[keys].flat();if(list.length>1000)throw Error('Trop de clés');for(const key of list)photos.delete(key)},
    async list({cursor,prefix=''}={}){
      const keys=[...photos.keys()].filter(key=>key.startsWith(prefix)).sort(),from=cursor?keys.findIndex(key=>key>cursor):0,page=from<0?[]:keys.slice(from,from+1000),truncated=from>=0&&from+1000<keys.length;
      return {objects:page.map(key=>({key,uploaded:photos.get(key).uploaded})),truncated,...(truncated&&{cursor:page.at(-1)})};
    }
  };
  return {photos,store};
}
