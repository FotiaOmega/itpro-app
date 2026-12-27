import {newCompany,suggestions,type Company} from './company';
import {recordSchema,type Entry,type Person} from './model';
import type {Seller} from './seller';
import type {Trade} from './trades';
import type {Page,Panel} from './ui';

// L'entraînement « Je fais mon premier devis » : une entreprise et une cliente inventées, en mémoire, avec les mêmes écrans que l'application.
// Rien n'en sort : ni envoi, ni numéro, ni fiche. Tout disparaît en quittant.
export function practice(trade:Trade):{company:Company;client:Person;issuer:Seller}{
 const company:Company={...newCompany(),rev:1,name:'Entreprise d’essai',contact:'Camille Essai',trade};
 return {
  company:{...company,services:suggestions(company)},
  client:{id:'00000000-0000-4000-8000-000000000001',rev:1,kind:'person',name:'Mme Muller',plan:'Particulier',email:'',phone:'',street:'3 rue de l’Exemple',city:'68000 Colmar',notes:''},
  // Un numéro SIREN n'est jamais fait de zéros : celui-ci ne peut pas passer pour un vrai.
  issuer:{kind:'issuer',rev:1,legal:'Camille Essai',form:'EI',companyType:'',capital:'',siren:'000000000',address:'1 rue de l’Exemple\n68000 Colmar',email:'',tax:'franchise',vatId:'',debits:false,instructions:'Virement',mentions:'',prefix:'F-',initial:1,delay:30}
 };
}
// Les seuls écrans de l'exercice. Le reste répond par une phrase, sans rien ouvrir.
export const opened:readonly (Page|Panel['type'])[]=['home','estimates','new','estimate','quote'];
export const quiet='Pendant l’entraînement, seul le devis fonctionne. Ce bouton n’a rien fait.';
// Un enregistrement d'exercice. Il passe les mêmes contrôles qu'un vrai, puis reste en mémoire. Un devis garde le numéro vide : seul le serveur en donne un.
export function keep(entries:Entry[],source:Entry,remove=false):{row:Entry;entries:Entry[]}|{issue:string}|null{
 const parsed=recordSchema.safeParse(source);
 if(!parsed.success){const [detail]=parsed.error.issues;return {issue:detail.code==='custom'?detail.message:'Vérifie les montants, les dates et les champs obligatoires.'}}
 const {data}=parsed;
 if(remove||data.kind!=='person'&&(data.kind!=='quote'||data.accepted||data.refused||data.seq))return null;
 const row:Entry={...data,rev:data.rev+1};
 return {row,entries:[...entries.filter(e=>e.id!==row.id),row]};
}
