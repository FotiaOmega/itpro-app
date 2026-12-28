import {recordSchema,type Quote} from '../app/model';
import {signedText} from '../app/quotes';
import {digest} from '../app/seal';

// L'heure, l'empreinte, l'appareil et l'adresse viennent du serveur : l'horloge ou la page du téléphone ne peuvent pas les inventer.
// Renvoie null quand un devis signé ne correspond pas à son empreinte.
export async function sealQuote(request:Request,q:Quote,at:string):Promise<Quote|null> {
  if(!q.accepted) return q;
  // Un accord à distance et une rétractation ne viennent que de la page du client (lib/signing-service.ts).
  if(q.rev && !q.proof && (q.online||q.withdrawn)) return null;
  // Déjà signé : la base compare chaque champ, preuve comprise, avec ce qu'elle a gardé.
  if(q.rev && q.proof) return q;
  const hash=await digest(signedText(q));
  if(q.rev) return prove(request,q,at,hash);
  // Une fiche neuve déjà signée ne peut venir que d'une sauvegarde. Elle le dit, et son contenu doit être intact.
  // Le serveur n'a pas vu cet accord : le devis ne parle alors plus du code envoyé au client (agreementText).
  return q.proof?.hash===hash ? {...q,proof:{...q.proof,restored:at}} : null;
}
const header=(request:Request,name:string,max:number)=>(request.headers.get(name)??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max);
// Toujours dans l'ordre du modèle : la base compare ensuite un devis signé mot pour mot, et un champ déplacé ne se reconnaîtrait plus.
export const prove=(request:Request,q:Quote,at:string,hash:string,mail?:string)=>recordSchema.parse({...q,
  proof:{at,hash,device:header(request,'user-agent',300),ip:header(request,'cf-connecting-ip',45),restored:'',...(mail&&{mail})}}) as Quote;
