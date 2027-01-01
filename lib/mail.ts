import type {Send} from './login';

type MailEnv={BREVO_API_KEY?:string;EMAIL_EXPEDITEUR?:string};
// « from » : le nom de l'entreprise, quand le message va à l'un de ses clients. « reply » : l'adresse où il répond.
// « bell » : ce que dit une notification, pour une nouvelle envoyée à l'artisan. Jamais un nom : elle s'affiche sur un téléphone verrouillé.
export type Letter={subject:string;text:string;from?:string;reply?:string;bell?:string};
export type Post=(to:string,letter:Letter)=>Promise<boolean>;

const text=(code:string)=>[
  'Ton code de connexion à Arwetowa : '+code,
  'Il est valable 10 minutes, dans le navigateur où tu l’as demandé.',
  'Ne le donne à personne, même par téléphone. Si tu n’as rien demandé, ignore cet e-mail.'
].join('\n\n');

// Tout e-mail part par Brevo. Sans service d'envoi : rien en production, et sur l'ordinateur de développement
// le message s'affiche dans le terminal, sans l'adresse.
export function letterSender({BREVO_API_KEY:key,EMAIL_EXPEDITEUR:from}:MailEnv,development:boolean):Post|null{
  if(!key||!from)return development?async(_,{subject,text}:Letter)=>{console.log('E-mail : '+subject+'\n\n'+text);return true}:null;
  return async(to,{subject,text,from:name='Arwetowa',reply})=>{
    try{
      const answer=await fetch('https://api.brevo.com/v3/smtp/email',{
        method:'POST',headers:{'api-key':key,'Content-Type':'application/json',Accept:'application/json'},
        body:JSON.stringify({sender:{name,email:from},to:[{email:to}],...(reply&&{replyTo:{email:reply}}),subject,textContent:text}),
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
  if(post)return(to,code)=>post(to,{subject:'Ton code de connexion Arwetowa',text:text(code)});
  return development?async(to,code)=>{console.log('Code de connexion pour '+to+' : '+code);return true}:null;
}
