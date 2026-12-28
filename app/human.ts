// Vérification contre les robots, sur l'écran de connexion et sur la page de rendez-vous. Voir lib/turnstile.ts pour le serveur.
// Le script de Cloudflare ne se charge que si le serveur donne une clé. Rien ne s'affiche, sauf s'il faut une action.
type Widget={render(place:HTMLElement,options:Record<string,unknown>):string;reset(id:string):void;remove(id:string):void};
declare global{interface Window{turnstile?:Widget}}
export type Check={token():Promise<string>;renew():void;close():void};
export class CheckFailed extends Error{}

const patience=60_000;
// Un seul chargement à la fois. Un script bloqué est redemandé à l'essai suivant.
let loading:Promise<Widget>|undefined;
const loadScript=()=>window.turnstile?Promise.resolve(window.turnstile):loading??=new Promise<Widget>((ready,fail)=>{
  const tag=document.createElement('script'),failed=()=>{tag.remove();fail(new CheckFailed())};
  tag.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  tag.async=true;
  tag.onload=()=>window.turnstile?ready(window.turnstile):failed();
  tag.onerror=failed;
  document.head.appendChild(tag);
}).finally(()=>{loading=undefined});

// « ask » dit à l'écran quand il faut cocher la case.
export async function openCheck(place:HTMLElement,ask?:(needed:boolean)=>void,screen:'connexion'|'rendez-vous'='connexion'):Promise<Check|null>{
  const answer=await fetch('/api/login/code',{cache:'no-store',credentials:'same-origin',mode:'same-origin',redirect:'error'});
  if(!answer.ok)throw Error();
  const {site}=await answer.json() as {site?:string};
  if(!site)return null;
  const widget=await loadScript();
  let token='',settle:(failed:boolean)=>void=()=>{};
  const id=widget.render(place,{
    sitekey:site,action:screen,language:'fr',theme:'light',appearance:'interaction-only',
    // Le format large demande au moins 300 pixels.
    size:place.clientWidth<300?'compact':'flexible',
    'before-interactive-callback':()=>ask?.(true),
    'after-interactive-callback':()=>ask?.(false),
    callback:(value:string)=>{token=value;settle(false)},
    'expired-callback':()=>{token=''},
    'error-callback':()=>{settle(true);return true}
  });
  return {
    token:()=>token?Promise.resolve(token):new Promise((ready,fail)=>{
      const timer=setTimeout(()=>settle(true),patience);
      settle=failed=>{clearTimeout(timer);settle=()=>{};if(failed)fail(new CheckFailed());else ready(token)};
    }),
    // Un jeton ne sert qu'une fois.
    renew(){token='';widget.reset(id)},
    close(){widget.remove(id)}
  };
}
