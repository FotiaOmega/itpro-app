import type {Quote} from '../app/model';
import {signedText} from '../app/quotes';
import {digest} from '../app/seal';

// L'heure, l'empreinte, l'appareil et l'adresse viennent du serveur : l'horloge ou la page du téléphone ne peuvent pas les inventer.
// « remote » : signé dans l'espace client, après un code. Seul le serveur l'écrit, l'artisan ne peut pas l'envoyer.
// Renvoie null quand un devis signé ne correspond pas à son empreinte.
// « link » : accepté avec un lien envoyé par l'entreprise.
export async function sealQuote(request:Request,q:Quote,at:string,remote?:{to:string;at:string}|'link'):Promise<Quote|null> {
  if(!q.accepted) return q;
  // Déjà signé : la base compare chaque champ, preuve comprise, avec ce qu'elle a gardé.
  if(q.rev && q.proof) return q;
  const hash=await digest(signedText(q));
  if(q.rev) return {...q,proof:{at,hash,device:header(request,'user-agent',300),ip:header(request,'cf-connecting-ip',45),restored:'',...(remote==='link'?{link:true as const}:remote&&{remote})}};
  // Une fiche neuve déjà signée ne peut venir que d'une sauvegarde. Elle le dit, et son contenu doit être intact.
  return q.proof?.hash===hash ? {...q,proof:{...q.proof,restored:at}} : null;
}
const header=(request:Request,name:string,max:number)=>(request.headers.get(name)??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max);
