import {openBase,asD1} from './base.mjs';
import {askCode,checkCode,currentAccount,signOut} from '../../lib/login.ts';
import {agreementRequest} from '../../lib/agreement-service.ts';
import {companyRequest} from '../../lib/company-service.ts';
import {closingRequest,eraseClosed} from '../../lib/closing-service.ts';
import {recordsRequest} from '../../lib/records-service.ts';
import {bookingRequest,deskRequest} from '../../lib/booking-service.ts';
import {callRequest} from '../../lib/call-service.ts';
import {photosRequest,sweepPhotos} from '../../lib/photo-service.ts';
import {linkRequest,signRequest} from '../../lib/signing-service.ts';
import {current} from '../../app/agreement.ts';

// Le vrai code du serveur, sans réseau. Chaque navigateur garde ses propres cookies.
export function openSite(allowed){
  const waits=[],sms=[],sqlite=openBase(),db=asD1(sqlite),mail=new Map(),letters=[];
  // Les e-mails qui ne sont pas un code. « site.post » à null : aucun service d'envoi.
  const site={sqlite,db,browser,mail,letters,enter,sms,sendSms:async(to,text)=>{sms.push({to,text});return true},post:async(to,letter)=>{letters.push({to,...letter});return true},
    count:table=>sqlite.prepare('SELECT COUNT(*) AS n FROM '+table).get().n,
    // La tâche de nuit, telle que Cloudflare la lance.
    night:now=>eraseClosed({db,post:site.post,now})};
  // Le rangement des photos, avec les mêmes appels que R2. « site.photos » montre ce qu'il contient.
  Object.assign(site,bucket(),{nightPhotos:now=>sweepPhotos({db,store:site.store,now})});
  const identity=request=>()=>currentAccount(request,{db,allowed});
  const routes={
    '/api/login/code':request=>askCode(request,{db,allowed,guard:{site:'',human:async()=>true},send:async(to,code)=>{mail.set(to,code);return true},background:()=>{}}),
    '/api/login/verify':request=>checkCode(request,{db,allowed}),
    '/api/logout':request=>signOut(request,{db}),
    '/api/company':request=>companyRequest(request,identity(request),db),
    '/api/agreement':request=>agreementRequest(request,identity(request),db),
    '/api/closing':request=>closingRequest(request,identity(request),db,{post:site.post,background:()=>{}}),
    '/api/signing':request=>linkRequest(request,identity(request),db,{mail:!!site.post}),
    '/api/sign':request=>signRequest(request,{db,post:site.post,background:()=>{},now:site.now}),
    '/api/desk':request=>deskRequest(request,identity(request),db,site.now),
    // « site.human » à faux : la vérification contre les robots échoue.
    '/api/booking':request=>bookingRequest(request,{db,allowed,post:site.post,guard:{site:'cle-publique',human:async()=>site.human!==false},background:()=>{},now:site.now}),
    '/api/calls':request=>callRequest(request,{db,key:site.twilio===undefined?'jeton-d-essai':site.twilio,sms:site.sendSms,background:work=>waits.push(work),now:site.now}),
    '/api/photos':request=>photosRequest(request,identity(request),db,site.store),
    '/api/records':request=>recordsRequest(request,identity(request),db)
  };
  // Même usage que « fetch » : le navigateur ajoute l'origine et les cookies, puis garde ceux de la réponse.
  function browser(){
    const cookies=new Map();
    return async(path,{headers,...options}={})=>{
      const url=new URL(path,'https://burodepoche.test');
      const response=await (async request=>{const answer=await routes[url.pathname](request);await Promise.all(waits.splice(0));return answer})(new Request(url,{...options,headers:{'Sec-Fetch-Site':'same-origin',
        Cookie:[...cookies].map(pair=>pair.join('=')).join('; '),...headers}}));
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
// Le contrat de R2 dont l'application se sert : mille clés au plus par page et par effacement.
export function bucket(){
  const photos=new Map();
  return {photos,store:{
    async put(key,value){photos.set(key,{body:new Uint8Array(value),uploaded:new Date()})},
    async get(key){const found=photos.get(key);return found?{body:new Blob([found.body]).stream(),size:found.body.length}:null},
    async delete(keys){const list=[keys].flat();if(list.length>1000)throw Error('Trop de clés');for(const key of list)photos.delete(key)},
    async list({cursor}={}){
      const keys=[...photos.keys()].sort(),from=cursor?keys.findIndex(key=>key>cursor):0,page=from<0?[]:keys.slice(from,from+1000),truncated=from>=0&&from+1000<keys.length;
      return {objects:page.map(key=>({key,uploaded:photos.get(key).uploaded})),truncated,...(truncated&&{cursor:page.at(-1)})};
    }
  }};
}
export const post=(body,headers)=>({method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json','X-App-Request':'manager',...headers}});
