import type {Send} from './login';

type MailEnv={BREVO_API_KEY?:string;EMAIL_EXPEDITEUR?:string};
export type Letter={subject:string;text:string};
export type Post=(to:string,letter:Letter)=>Promise<boolean>;

// Les deux modes sont fixés par le serveur de développement. Un réglage du Worker seul ne suffit pas.
export function localDevelopment(request:Request){
  const build=(import.meta as ImportMeta&{env?:{DEV?:boolean;MODE?:string}}).env;
  return build?.DEV===true && build.MODE==='development' && process.env.NODE_ENV==='development' &&
    ['localhost','127.0.0.1','[::1]'].includes(new URL(request.url).hostname);
}
const previewAllowed=(env:MailEnv,local:boolean)=>local===true && process.env.NODE_ENV==='development' &&
  !env.BREVO_API_KEY && !env.EMAIL_EXPEDITEUR;

const text=(code:string)=>[
  'Ton code de connexion à Burodepoche : '+code,
  'Il est valable 10 minutes, dans le navigateur où tu l’as demandé.',
  'Ne le donne à personne, même par téléphone. Si tu n’as rien demandé, ignore cet e-mail.'
].join('\n\n');

// Tout e-mail part par Brevo. Sans service d'envoi : rien en production, et sur l'ordinateur de développement
// le message s'affiche dans le terminal, sans l'adresse.
export function letterSender(env:MailEnv,development:boolean):Post|null{
  const key=env.BREVO_API_KEY?.trim(),from=env.EMAIL_EXPEDITEUR?.trim();
  if(!key||!from)return previewAllowed(env,development)?async(_,{subject,text})=>{console.log('E-mail : '+subject+'\n\n'+text);return true}:null;
  return async(to,{subject,text})=>{
    try{
      const answer=await fetch('https://api.brevo.com/v3/smtp/email',{
        method:'POST',headers:{'api-key':key,'Content-Type':'application/json',Accept:'application/json'},
        body:JSON.stringify({sender:{name:'Burodepoche',email:from},to:[{email:to}],subject,textContent:text}),
        signal:AbortSignal.timeout(10_000)
      });
      return answer.ok;
    }catch{return false}
  };
}

// Sans service d'envoi, personne ne peut se connecter en production.
// Sur l'ordinateur de développement, le code s'affiche dans le terminal.
export function codeSender(env:MailEnv,development:boolean):Send|null{
  const post=letterSender(env,false);
  if(post)return(to,code)=>post(to,{subject:'Ton code de connexion Burodepoche',text:text(code)});
  return previewAllowed(env,development)?async(to,code)=>{console.log('Code de connexion pour '+to+' : '+code);return true}:null;
}
