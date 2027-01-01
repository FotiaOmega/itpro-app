import type {DomainState} from '../app/domain';

// Les noms de domaine des entreprises, chez Cloudflare (« Cloudflare for SaaS »). L'annuaire public des noms dit vers quoi chacun pointe ;
// Cloudflare fait ensuite le certificat, puis envoie les visites ici. La table « sites » dit quel site répond à quel nom.
// « target » : la cible commune. Chaque entreprise a la sienne dessous, « code.target ».
export type Registry={by:string;target:string;points:(name:string,to:string)=>Promise<boolean>;add:(name:string)=>Promise<DomainState>;remove:(name:string)=>Promise<void>;all:()=>Promise<string[]>};
export type DomainEnv={DOMAINES?:string;DOMAINE_ZONE?:string;DOMAINE_JETON?:string;DOMAINE_CIBLE?:string};
type Call=(url:string,options?:RequestInit)=>Promise<Response>;
type Host={id:string;hostname:string;status?:string;ssl?:{status?:string}|null};
const perPage=50,mostPages=40,perNight=100;
// L'adresse de l'application, quand les noms de domaine sont ouverts. Sous tout autre nom, elle ne montre qu'un site. « localhost » : un ordinateur de développement.
export const homeOf=({DOMAINES:home=''}:DomainEnv)=>/^(https:\/\/[^/]+|http:\/\/localhost:\d+)$/.test(home)?home:undefined;

export function registryOf(env:DomainEnv,call:Call=fetch):Registry|null{
 const {DOMAINE_ZONE:zone,DOMAINE_JETON:token,DOMAINE_CIBLE:target}=env;
 if(!homeOf(env)||!zone||!token||!target)return null;
 const base='https://api.cloudflare.com/client/v4/zones/'+encodeURIComponent(zone)+'/custom_hostnames';
 async function ask<T>(path:string,method='GET',body?:object):Promise<T>{
  const response=await call(base+path,{method,headers:{Authorization:'Bearer '+token,...(body&&{'Content-Type':'application/json'})},...(body&&{body:JSON.stringify(body)}),signal:AbortSignal.timeout(10_000)}),data=await response.json().catch(()=>null) as {success?:boolean;result?:T}|null;
  if(!response.ok||!data?.success)throw Error('domaine_'+response.status);
  return data.result as T;
 }
 const find=async(name:string)=>(await ask<Host[]>('?hostname='+encodeURIComponent(name))).find(h=>h.hostname===name);
 const stateOf=({status,ssl}:Host):DomainState=>status==='active'&&ssl?.status==='active'?'actif':/blocked|deleted|moved/.test(status??'')?'erreur':'attente';
 return {by:'Cloudflare',target,
  async points(name,to){
   const response=await call('https://cloudflare-dns.com/dns-query?name='+encodeURIComponent(name)+'&type=CNAME',{headers:{accept:'application/dns-json'},signal:AbortSignal.timeout(10_000)});
   if(!response.ok)throw Error('annuaire_'+response.status);
   const {Answer=[]}=await response.json() as {Answer?:{type:number;data:string}[]};
   return Answer.some(a=>a.type===5&&a.data.toLowerCase().replace(/\.$/,'')===to.toLowerCase());
  },
  // Déjà connu de Cloudflare, il rend son état : vérifier deux fois ne le crée pas deux fois.
  async add(name){return stateOf(await find(name)??await ask<Host>('','POST',{hostname:name,ssl:{method:'http',type:'dv',settings:{min_tls_version:'1.2'}}}))},
  async remove(name){const host=await find(name);if(host)await ask('/'+encodeURIComponent(host.id),'DELETE')},
  async all(){
   const names:string[]=[];
   for(let page=1;page<=mostPages;page++){const list=await ask<Host[]>('?per_page='+perPage+'&page='+page);names.push(...list.map(h=>h.hostname));if(list.length<perPage)break}
   return names;
  }};
}
// Sur un ordinateur de développement : tout nom pointe au bon endroit, sauf celui qui contient « absent ».
export const paperRegistry:Registry={by:'simulation',target:'sites.essai.test',points:async name=>!name.includes('absent'),add:async name=>name.includes('attente')?'attente':'actif',remove:async()=>{},all:async()=>[]};

// La nuit : un nom qu'aucun site ne porte plus se retire. Un site fermé ou un compte effacé ne laisse donc rien derrière lui.
export async function sweepDomains(db:Pick<D1Database,'prepare'>,registry:Registry){
 const names=await registry.all();
 if(!names.length)return;
 const {results}=await db.prepare('SELECT domain FROM sites WHERE domain IS NOT NULL').all<{domain:string}>(),kept=new Set(results.map(r=>r.domain));
 for(const name of names.filter(n=>!kept.has(n)).slice(0,perNight))await registry.remove(name);
}
