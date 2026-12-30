import type {Account} from './login';
import {failed} from './journal';
import {error,fromApp,readBody,spaceFor} from './requests';

// Ce que chaque route connectée contrôle, dans le même ordre : qui demande, depuis quelle page, avec quel contenu et pour quelle entreprise.
// Une route de plus passe par ici : elle ne peut pas oublier un contrôle.
export type Identity<T>=()=>Promise<T|null>;
export type Admitted<T>={user:T;value:unknown};
export const moved=()=>error('Espace modifié. Rouvre l’application.',412);

export async function admit<T extends Partial<Account>>(request:Request,identity:Identity<T>,{most=2_000,tooLong='Demande trop longue.'}={}):Promise<Admitted<T>|Response>{
  const user=await identity();
  if(!user)return error('Connexion requise.',401);
  if(!fromApp(request))return error('Requête refusée.',403);
  const data=await readBody(request,most,tooLong);
  return data instanceof Response?data:{user,value:data.value};
}
// L'entreprise de la session, si l'onglet montre bien la même. Le repère envoyé par le navigateur ne donne aucun droit.
export async function sameSpace(request:Request,company:string|null){
  return !!company&&request.headers.get('x-app-space')===await spaceFor(company);
}
// Une panne se note, puis l'écran reçoit une phrase claire. Elle ne se tait jamais.
export async function guarded(event:string,sorry:string,run:()=>Promise<Response>){
  try{return await run()}catch(cause){failed(event,cause);return error(sorry,503)}
}
