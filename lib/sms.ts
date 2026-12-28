// L'envoi d'un SMS par Twilio, seulement si Guillaume a ouvert un compte et posé les trois réglages. Sans eux, rien ne part.
export type SmsEnv={TWILIO_COMPTE?:string;TWILIO_JETON?:string;TWILIO_EXPEDITEUR?:string};
export type Sms=(to:string,text:string)=>Promise<boolean>;
// Un signe hors de l'alphabet des SMS divise par deux la place, et double le prix. Les plus courants ont un équivalent.
const swaps:Record<string,string>={'’':'\'','‘':'\'','«':'"','»':'"','“':'"','”':'"','\u00a0':' ','\u202f':' ','…':'...','–':'-','—':'-','œ':'oe','Œ':'OE'};
export const plainSms=(text:string)=>text.replace(/[’‘«»“”\u00a0\u202f…–—œŒ]/g,sign=>swaps[sign]);
// Adresse et champs : https://www.twilio.com/docs/messaging/api/message-resource
export function smsSender({TWILIO_COMPTE:account,TWILIO_JETON:token,TWILIO_EXPEDITEUR:from}:SmsEnv):Sms|null{
  if(!account||!token||!from)return null;
  return async(to,text)=>{
    try{
      const answer=await fetch('https://api.twilio.com/2010-04-01/Accounts/'+encodeURIComponent(account)+'/Messages.json',{
        method:'POST',headers:{Authorization:'Basic '+btoa(account+':'+token)},body:new URLSearchParams({To:to,From:from,Body:plainSms(text)}),signal:AbortSignal.timeout(10_000)
      });
      return answer.ok;
    }catch{return false}
  };
}
