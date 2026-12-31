import type {Given} from './agreement';
import type {Company} from './company';
import {emptyBook,type Book} from './invoicing';
import type {Entry} from './model';
import type {Logos} from './logo';
import type {Payment} from './payments';
import type {Marks} from './retention';

export type Step='email'|'code'|'company'|'reload';
// L'espace affiché n'est plus le bon. « step » désigne l'écran à ouvrir.
// « reload » : un autre compte est maintenant ouvert dans ce navigateur.
export class SessionChanged extends Error {
  step:Step;
  constructor(step:Step){super();this.step=step}
}

// « known » : le repère des fiches déjà affichées. S'il n'a pas changé, le serveur répond « same » et n'envoie rien.
export async function readSpace(expected:string,sessionOnly:boolean,known='') {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),12000);
  try {
    const r=await fetch(sessionOnly?'/api/records?session=1':'/api/records',{
      cache:'no-store',credentials:'same-origin',mode:'same-origin',redirect:'error',signal:controller.signal,
      headers:expected&&known?{'X-App-Version':known}:undefined
    });
    if([401,403,409].includes(r.status)){
      const {code,setup}=await r.json().catch(()=>({})) as {code?:boolean,setup?:boolean};
      if(r.status!==409) throw new SessionChanged(code?'code':'email');
      if(setup) throw new SessionChanged('company');
    }
    if(!r.ok) throw Error();
    const data=await r.json() as {space:string,same?:boolean,version?:string,rows:Entry[],company:Company,book?:Book,payments?:Payment[],marks?:Marks,closed?:number|null,agreements?:Given[],logos?:Logos};
    if(typeof data.space!=='string' || !/^[0-9a-f]{64}$/.test(data.space)) throw Error();
    if(expected && data.space!==expected) throw new SessionChanged('reload');
    const same=!!known&&data.same===true;
    if(!sessionOnly && !same && (!Array.isArray(data.rows) || !data.company)) throw Error();
    return {space:data.space,same,version:data.version??'',company:data.company,rows:sessionOnly?[]:data.rows,book:sessionOnly?emptyBook():data.book??emptyBook(),payments:data.payments??[],marks:sessionOnly?undefined:data.marks,closed:data.closed??null,agreements:data.agreements??[],logos:data.logos??{}};
  } finally {clearTimeout(timer)}
}

// Pendant l'entraînement, aucun envoi ne part, même si une commande y était oubliée. Rend de quoi rouvrir la porte.
let held=0;
export function holdSending(){held++;return ()=>{held--}}
// Envoi commun à tous les formulaires : même origine, sans cache, seize secondes au plus. « most » : moins longtemps, quand la saisie est déjà gardée.
export async function send<T extends object>(path:string,body:unknown,space='',most=16000) {
  if(held)throw Error('Envoi fermé pendant l’entraînement.');
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),most);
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
