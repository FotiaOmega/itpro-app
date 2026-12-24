import {privacyHeaders} from './private-response';

export type Account={userId:string};
type Identity<T extends Account>=()=>Promise<T|null>;

const reply=(body:object,status:number)=>Response.json(body,{status,headers:privacyHeaders(true)});

// Liste d'identifiants stables (oai-authenticated-user-id), séparés par des virgules.
// L'e-mail n'est pas accepté : il peut changer et n'est pas une clé durable.
export function adminIds(csv:string|undefined|null){
  return new Set((csv??'').split(',').map(id=>id.trim()).filter(Boolean));
}

export function isAdmin(userId:string,csv:string|undefined|null){
  return !!userId&&adminIds(csv).has(userId);
}

// Refus par défaut : sans ALLOWED_ADMIN_IDS, personne n'entre, même connecté.
// Le 403 rappelle au visiteur son propre identifiant pour qu'il puisse être ajouté à la liste. Rien d'autre.
export async function requireAdmin<T extends Account>(identity:Identity<T>,csv:string|undefined|null):Promise<T|Response>{
  const account=await identity();
  if(!account?.userId)return reply({message:'Connexion requise.'},401);
  if(!adminIds(csv).size){
    console.error(JSON.stringify({event:'admin_gate',code:'LISTE_ABSENTE'}));
    return reply({message:'Accès fermé : ALLOWED_ADMIN_IDS n’est pas renseigné.',account:account.userId},403);
  }
  if(!isAdmin(account.userId,csv))return reply({message:'Compte non autorisé.',account:account.userId},403);
  return account;
}
