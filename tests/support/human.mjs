import {leadRequest} from '../../lib/lead-service.ts';
import {asD1} from './base.mjs';

// Le contrôle anti-robot a besoin de Cloudflare et de vraies clés : ici, le même service du projet répond sur la même base, et dit « ce n'est pas un robot ».
// Tout le reste (les pages, les photos, les autres demandes) passe par le vrai serveur.
export const human=(page,sqlite)=>page.route('**/api/public*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.searchParams.has('t')||url.searchParams.has('photo'))return route.fallback();
  const body=request.postData(),answer=await leadRequest(new Request(url,{method:request.method(),headers:{'Sec-Fetch-Site':'same-origin','Content-Type':'application/json',Origin:url.origin,'X-App-Request':'manager'},...(body&&{body})}),asD1(sqlite),{guard:{site:'',human:async()=>true},post:null,store:{},background:()=>{}});
  return route.fulfill({status:answer.status,contentType:'application/json',body:await answer.text()});
});
