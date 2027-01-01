import {createElement} from 'react';
import {CardDocument,contactFile} from '../app/CardPage';
import {newCompany,type Company} from '../app/company';
import {today} from '../app/model';
import type {Tongue} from '../app/tongues';
import {lockOf,offers as usual,rightsOf,type Offers} from '../app/plans';
import {cardPath,reviewYears,sitePath,type Away,type Face} from '../app/site';
import {SiteDocument,type Live,type PublicReview} from '../app/SitePage';
import {toHtml} from './html';
import {failed} from './journal';
import {planColumns,planOf,type PlanRow} from './plan-service';
import {publicHeaders} from './private-response';

// Les pages que tout le monde peut lire : le site d'une entreprise, sa carte, et ce que les moteurs de recherche demandent.
// Elles sortent de la table « sites », où n'entre que ce que l'artisan a publié. Aucune session, aucun script, aucun cookie.
type Db=Pick<D1Database,'prepare'|'batch'>;
// « tongues » : les langues que la page de demande peut prendre, en plus du français.
// « domain » : son propre nom, s'il en a un.
export type Shown={company:string;domain:string;face:Face;site:boolean;card:boolean;away:Away;firm:Company;tongues:Tongue[]};
// Une entreprise publiée, si son compte est ouvert, si le module est allumé et si sa formule contient encore cette page.
export async function shownAt(db:Db,where:{slug:string}|{domain:string},{offers=usual,now=Date.now()}:{offers?:Offers;now?:number}={}):Promise<Shown|null>{
  const [column,value]=Object.entries(where)[0];
  const row=await db.prepare('SELECT s.company AS company,s.domain AS domain,s.payload AS face,s.site AS site,s.card AS card,c.payload AS firm,'+planColumns.map(name=>'p.'+name+' AS '+name).join()+' FROM sites s JOIN companies c ON c.id=s.company LEFT JOIN subscriptions p ON p.company=s.company WHERE s.'+(column==='slug'?'slug':'domain')+'=? AND c.closed IS NULL')
    .bind(value).first<{company:string;domain:string|null;face:string;site:number;card:number;firm:string}&PlanRow>();
  if(!row)return null;
  const rights=rightsOf(planOf(row),now,offers),firm:Company={...newCompany(),...JSON.parse(row.firm)};
  return {company:row.company,domain:row.domain??'',face:JSON.parse(row.face),site:!!row.site&&firm.modules.includes('site')&&!lockOf(rights,'site'),card:!!row.card&&firm.modules.includes('card')&&!lockOf(rights,'card'),away:firm.away,firm,tongues:lockOf(rights,'languages')?[]:firm.tongues};
}
// Les avis en ligne, les plus récents d'abord, et combien ont été retirés. Un avis repris d'une sauvegarde n'est plus vérifié : il ne paraît pas.
async function reviewsOf(db:Db,company:string,now:number):Promise<{reviews:PublicReview[];removed:number}>{
  const {results}=await db.prepare("SELECT payload FROM records WHERE owner=? AND kind='review' AND json_extract(payload,'$.restored')='' AND json_extract(payload,'$.at')>? ORDER BY json_extract(payload,'$.at') DESC LIMIT 200").bind(company,new Date(now-reviewYears*365*86_400_000).toISOString()).all<{payload:string}>();
  const all=results.map(r=>JSON.parse(r.payload) as PublicReview&{at:string;motive:string});
  return {removed:all.filter(r=>r.motive).length,reviews:all.filter(r=>!r.motive).slice(0,30).map(({id,name,stars,text,date,at,edited,reply})=>({id,name,stars,text,date,published:today(new Date(at)),edited,reply}))};
}

const lost=(style:string)=>'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page introuvable</title><style>'+style+'</style></head><body><div class="site site-lost"><div class="site-wrap"><h1>Cette page n’est pas en ligne</h1><p>L’adresse a peut-être changé. Demandez la bonne à l’entreprise.</p></div></div></body></html>';
// « domains » : l'adresse de l'application, quand les entreprises peuvent avoir leur propre nom (« lib/domains.ts »).
type Options={style:string;index:boolean;pictures:boolean;domains?:string;offers?:Offers;now?:number};
// Rend « null » quand l'adresse n'est pas une page publique : l'application s'en charge alors.
export async function publicPage(request:Request,db:Db,{style,index,pictures,domains,offers=usual,now=Date.now()}:Options):Promise<Response|null>{
  const {pathname,origin,hostname,search,searchParams}=new URL(request.url),home=domains??origin;
  // Sous le nom d'une entreprise, il n'y a que son site. L'application ne s'y ouvre jamais : tout le reste est renvoyé à sa vraie adresse.
  const abroad=!!domains&&hostname!==new URL(domains).hostname,leave=()=>new Response(null,{status:302,headers:{Location:home+pathname+search,'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
  if(abroad&&!['/','/robots.txt'].includes(pathname))return pathname==='/api/public'&&searchParams.has('photo')&&request.method==='GET'||pathname.startsWith('/polices/')?null:leave();
  if(request.method!=='GET'&&request.method!=='HEAD')return abroad?leave():null;
  const send=(body:string,type='text/html; charset=utf-8',{status=200,hidden=!index}={})=>new Response(request.method==='HEAD'?null:body,{status,headers:publicHeaders(type,hidden)});
  try{
    if(pathname==='/robots.txt')return send(index?'User-agent: *\nDisallow: /api/\n'+(abroad?'':'Sitemap: '+origin+'/sitemap.xml\n'):'User-agent: *\nDisallow: /\n','text/plain; charset=utf-8');
    // Un site qui a son propre nom se trouve à ce nom : son ancienne adresse n'est pas dans la liste.
    if(pathname==='/sitemap.xml'){
      if(!index)return send(lost(style),undefined,{status:404});
      const {results}=await db.prepare('SELECT s.slug AS slug,s.published AS published FROM sites s JOIN companies c ON c.id=s.company WHERE s.site=1 AND c.closed IS NULL'+(domains?' AND s.domain IS NULL':'')+' ORDER BY s.published DESC LIMIT 5000').all<{slug:string;published:number}>();
      return send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+results.map(r=>'<url><loc>'+origin+sitePath+r.slug+'</loc><lastmod>'+new Date(r.published).toISOString().slice(0,10)+'</lastmod></url>').join('')+'</urlset>\n','application/xml; charset=utf-8');
    }
    const [,path,slug='',file='']=pathname.match(/^(\/s\/|\/c\/)([a-z0-9-]{1,40})(\.vcf)?$/)??[],onDomain=abroad;
    if(!path&&!onDomain)return pathname.startsWith(sitePath)||pathname.startsWith(cardPath)?send(lost(style),undefined,{status:404}):null;
    const at=await shownAt(db,onDomain?{domain:hostname}:{slug},{offers,now}),day=today(new Date(now));
    if(!at||!(path===cardPath?at.card:at.site))return send(lost(style),undefined,{status:404,hidden:true});
    if(path===cardPath)return file?send(contactFile(at.face,origin+cardPath+slug),'text/vcard; charset=utf-8',{hidden:true}):send('<!DOCTYPE html>'+toHtml(createElement(CardDocument,{face:at.face,day,away:at.away,origin,own:domains&&at.domain?'https://'+at.domain:'',style,site:at.site})),undefined,{hidden:true});
    const live:Live={day,away:at.away,...(at.face.reviews?await reviewsOf(db,at.company,now):{reviews:[],removed:0})};
    return send('<!DOCTYPE html>'+toHtml(createElement(SiteDocument,{face:at.face,live,origin:home,own:domains&&at.domain?'https://'+at.domain:'',from:origin,style,index,photo:pictures})));
  }catch(cause){
    failed('page_failed',cause);
    return send(lost(style),undefined,{status:503,hidden:true});
  }
}
