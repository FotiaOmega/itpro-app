import type {Cashing} from './checkout';
import type {Opened} from './services';
import type {Given} from './agreement';
import type {Company} from './company';
import {emptyBook,type Book} from './invoicing';
import type {Entry} from './model';
import type {Logos} from './logo';
import {filePath} from './papers';
import type {Payment} from './payments';
import type {Subscription} from './plans';
import {photoPath,type Photo} from './photos';
import type {Marks} from './retention';
import {alone,type Former,type Mate,type Me} from './scope';

export type Step='email'|'code'|'company'|'reload';
export type Offer={id:string;company:string;role:string};
// L'espace affiché n'est plus le bon. « step » désigne l'écran à ouvrir.
// « reload » : un autre compte est maintenant ouvert dans ce navigateur.
export class SessionChanged extends Error {
  step:Step;
  // Les entreprises qui invitent cette personne, quand elle n'en a pas encore.
  invites:Offer[];
  constructor(step:Step,invites:Offer[]=[]){super();this.step=step;this.invites=invites}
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
      const {code,setup,invites}=await r.json().catch(()=>({})) as {code?:boolean,setup?:boolean,invites?:Offer[]};
      if(r.status!==409) throw new SessionChanged(code?'code':'email');
      if(setup) throw new SessionChanged('company',invites);
    }
    if(!r.ok) throw Error();
    const data=await r.json() as {space:string,same?:boolean,version?:string,rows:Entry[],company:Company,book?:Book,payments?:Payment[],marks?:Marks,closed?:number|null,agreements?:Given[],logos?:Logos,photos?:Photo[],stored?:number,plan?:Subscription|null,open?:boolean,me?:Me,team?:Mate[],former?:Former[],cashier?:Cashing,services?:Opened};
    if(typeof data.space!=='string' || !/^[0-9a-f]{64}$/.test(data.space)) throw Error();
    if(expected && data.space!==expected) throw new SessionChanged('reload');
    const same=!!known&&data.same===true;
    if(!sessionOnly && !same && (!Array.isArray(data.rows) || !data.company)) throw Error();
    return {space:data.space,same,version:data.version??'',company:data.company,rows:sessionOnly?[]:data.rows,book:sessionOnly?emptyBook():data.book??emptyBook(),payments:data.payments??[],marks:sessionOnly?undefined:data.marks,closed:data.closed??null,plan:data.plan??null,open:data.open===true,agreements:data.agreements??[],logos:data.logos??{},photos:data.photos,stored:data.stored??0,me:data.me??alone,team:data.team??[],former:data.former??[],cashier:data.cashier,services:data.services};
  } finally {clearTimeout(timer)}
}

// Pendant l'entraînement, aucun envoi ne part, même si une commande y était oubliée. Rend de quoi rouvrir la porte.
let held=0;
export function holdSending(){held++;return ()=>{held--}}
// Envoi commun à tous les formulaires : même origine, sans cache, seize secondes au plus. « most » : moins longtemps, quand la saisie est déjà gardée, ou plus pour une photo.
// Un « Blob » part tel quel, avec son type : c'est une image. Le reste est du JSON.
// « name » : le nom d'un fichier déposé par un client. Il part dans l'en-tête, jamais dans l'adresse.
// « name » : le nom d'un fichier. « spot » : le lieu d'une photo. Ils partent dans des en-têtes, jamais dans une adresse.
export async function send<T extends object>(path:string,body:unknown,space='',most=16000,{name='',spot=''}:{name?:string;spot?:string}={}) {
  if(held)throw Error('Envoi fermé pendant l’entraînement.');
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),most);
  try {
    const r=await fetch(path,{
      method:'POST',cache:'no-store',credentials:'same-origin',mode:'same-origin',redirect:'error',signal:controller.signal,
      headers:{'Content-Type':body instanceof Blob?body.type:'application/json','X-App-Request':'manager',...(space?{'X-App-Space':space}:{}),...(name?{'X-File-Name':encodeURIComponent(name)}:{}),...(spot?{'X-Photo-Spot':spot}:{})},
      body:body instanceof Blob?body:JSON.stringify(body)
    });
    return {ok:r.ok,status:r.status,data:await r.json().catch(()=>({})) as Partial<T>&{message?:string}};
  } finally {clearTimeout(timer)}
}
// La page publique d'une entreprise : ni session, ni cookie. Rend le statut avec la réponse.
export async function readPublic<T extends object>(facts:Record<string,string>):Promise<{status:number;data:T|null}>{
 const answer=await fetch('/api/public?'+new URLSearchParams(facts),{cache:'no-store',credentials:'omit',mode:'same-origin',redirect:'error'});
 return {status:answer.status,data:answer.ok?await answer.json() as T:null};
}
// Une image qui se demande avec un secret : il part dans la demande, jamais dans l'adresse. Rend une adresse à libérer, ou rien.
export async function readImage(path:string,body:object){
 const answer=await askFile(path,body);
 return answer.ok?URL.createObjectURL(await answer.blob()):'';
}
// Un fichier entier, demandé de la même façon.
export async function readPiece(path:string,body:object){
 const answer=await askFile(path,body);
 if(!answer.ok)throw Error('Document indisponible');
 return new Uint8Array(await answer.arrayBuffer());
}
const askFile=(path:string,body:object)=>fetch(path,{method:'POST',cache:'no-store',credentials:'same-origin',mode:'same-origin',redirect:'error',headers:{'Content-Type':'application/json','X-App-Request':'manager'},body:JSON.stringify(body)});
// L'image d'une photo, pour le dossier « Emporter mes fiches ». La session du navigateur suffit, comme pour l'afficher.
export async function readPhoto(id:string){
 const answer=await fetch(photoPath(id),{cache:'no-store',credentials:'same-origin',mode:'same-origin',redirect:'error'});
 if(!answer.ok)throw Error('Photo indisponible');
 return new Uint8Array(await answer.arrayBuffer());
}
// Le fichier d'un document, pour le partager, le joindre à un devis ou l'emporter.
export async function readFile(id:string,path=filePath(id)){
 const answer=await fetch(path,{cache:'no-store',credentials:'same-origin',mode:'same-origin',redirect:'error'});
 if(!answer.ok)throw Error('Fichier indisponible');
 return new Uint8Array(await answer.arrayBuffer());
}
// Une police livrée avec l'application, pour écrire un PDF. La demande ne porte ni fiche ni cookie.
export async function readFont(file:'dejavu-condensed.ttf'|'dejavu-condensed-bold.ttf'){
 const answer=await fetch('/polices/'+file,{credentials:'omit'});
 if(!answer.ok)throw Error('Police indisponible');
 return answer.arrayBuffer();
}
