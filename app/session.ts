import type {Given} from './agreement';
import type {Ask,Call,Desk} from './booking';
import type {Company} from './company';
import {emptyBook,type Book} from './invoicing';
import type {Entry} from './model';
import type {Logos} from './logo';
import type {Payment} from './payments';
import {photoPath,type Photo} from './photos';
import type {Marks} from './retention';
import type {Invite} from './signing';

export type Step='email'|'code'|'company'|'reload';
// L'espace affiché n'est plus le bon. « step » désigne l'écran à ouvrir.
// « reload » : un autre compte est maintenant ouvert dans ce navigateur.
export class SessionChanged extends Error {
  step:Step;
  constructor(step:Step){super();this.step=step}
}

export async function readSpace(expected:string,sessionOnly:boolean) {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),12000);
  try {
    const r=await fetch(sessionOnly?'/api/records?session=1':'/api/records',{
      cache:'no-store',credentials:'same-origin',mode:'same-origin',redirect:'error',signal:controller.signal
    });
    if([401,403,409].includes(r.status)){
      const {code,setup}=await r.json().catch(()=>({})) as {code?:boolean,setup?:boolean};
      if(r.status!==409) throw new SessionChanged(code?'code':'email');
      if(setup) throw new SessionChanged('company');
    }
    if(!r.ok) throw Error();
    const data=await r.json() as {space:string,rows:Entry[],company:Company,book?:Book,payments?:Payment[],marks?:Marks,closed?:number|null,agreements?:Given[],invites?:Invite[],photos?:Photo[],desk?:Desk|null,asks?:Ask[],calls?:Call[],logos?:Logos};
    if(typeof data.space!=='string' || !/^[0-9a-f]{64}$/.test(data.space)) throw Error();
    if(expected && data.space!==expected) throw new SessionChanged('reload');
    if(!sessionOnly && (!Array.isArray(data.rows) || !data.company)) throw Error();
    return {space:data.space,company:data.company,rows:sessionOnly?[]:data.rows,book:sessionOnly?emptyBook():data.book??emptyBook(),payments:data.payments??[],marks:sessionOnly?undefined:data.marks,closed:data.closed??null,agreements:data.agreements??[],invites:data.invites??[],photos:data.photos??[],desk:data.desk??null,asks:data.asks??[],calls:data.calls??[],logos:data.logos??{}};
  } finally {clearTimeout(timer)}
}

// Pendant l'entraînement, aucun envoi ne part, même si une commande y était oubliée. Rend de quoi rouvrir la porte.
let held=0;
export function holdSending(){held++;return ()=>{held--}}
// Envoi commun à tous les formulaires : même origine, sans cache, seize secondes au plus.
export async function send<T extends object>(path:string,body:unknown,space='') {
  if(held)throw Error('Envoi fermé pendant l’entraînement.');
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),16000);
  try {
    const r=await fetch(path,{
      method:'POST',cache:'no-store',credentials:'same-origin',mode:'same-origin',redirect:'error',signal:controller.signal,
      headers:{'Content-Type':'application/json','X-App-Request':'manager',...(space?{'X-App-Space':space}:{})},
      body:JSON.stringify(body)
    });
    return {ok:r.ok,status:r.status,data:await r.json().catch(()=>({})) as Partial<T>&{message?:string}};
  } finally {clearTimeout(timer)}
}
// Une police livrée avec l'application, pour écrire un PDF. La demande ne porte ni fiche ni cookie.
export async function readFont(file:'dejavu-condensed.ttf'|'dejavu-condensed-bold.ttf'){
 const answer=await fetch('/polices/'+file,{credentials:'omit'});
 if(!answer.ok)throw Error('Police indisponible');
 return answer.arrayBuffer();
}
// L'image d'une photo, pour le dossier « Emporter mes fiches ». La session du navigateur suffit, comme pour l'afficher.
export async function readPhoto(id:string){
 const answer=await fetch(photoPath(id),{cache:'no-store',credentials:'same-origin',mode:'same-origin',redirect:'error'});
 if(!answer.ok)throw Error('Photo indisponible');
 return new Uint8Array(await answer.arrayBuffer());
}
