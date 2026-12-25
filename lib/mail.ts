import type {Send} from './login';

type MailEnv={BREVO_API_KEY?:string;EMAIL_EXPEDITEUR?:string};

const text=(code:string)=>[
  'Ton code de connexion à Burodepoche : '+code,
  'Il est valable 10 minutes, dans le navigateur où tu l’as demandé.',
  'Ne le donne à personne, même par téléphone. Si tu n’as rien demandé, ignore cet e-mail.'
].join('\n\n');

// Sans service d'envoi, personne ne peut se connecter en production.
// Sur l'ordinateur de développement, le code s'affiche dans le terminal.
export function codeSender({BREVO_API_KEY:key,EMAIL_EXPEDITEUR:from}:MailEnv,development:boolean):Send|null{
  if(!key||!from)return development?async(to,code)=>{console.log('Code de connexion pour '+to+' : '+code);return true}:null;
  return async(to,code)=>{
    try{
      const answer=await fetch('https://api.brevo.com/v3/smtp/email',{
        method:'POST',headers:{'api-key':key,'Content-Type':'application/json',Accept:'application/json'},
        body:JSON.stringify({sender:{name:'Burodepoche',email:from},to:[{email:to}],subject:'Ton code de connexion Burodepoche',textContent:text(code)}),
        signal:AbortSignal.timeout(10_000)
      });
      return answer.ok;
    }catch{return false}
  };
}
