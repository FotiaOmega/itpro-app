import type {Doc} from './papers';
import {readFile} from './session';

// Les papiers de l'entreprise, ajoutés à la fin d'un devis ou d'une facture : un seul PDF, donc rien à joindre à la main.
// Déjà lus, ils restent en mémoire le temps de la session : ouvrir dix devis ne les télécharge pas dix fois.
export type Piece=Pick<Doc,'id'|'label'|'type'>&{hash?:string};
const held=new Map<string,Uint8Array>();
export const dropPieces=()=>held.clear();
// « lost » : ceux qui manquent au PDF, faute de réseau ou parce qu'ils sont illisibles.
export async function enclose(main:Uint8Array,pieces:Piece[],read:(id:string)=>Promise<Uint8Array>=readFile){
 const ready:{label:string;type:'pdf'|'jpg';bytes:Uint8Array}[]=[],lost:string[]=[];
 for(const {id,label,type,hash=id} of pieces)if(type==='pdf'||type==='jpg')try{
  const bytes=held.get(hash)??await read(id);held.set(hash,bytes);ready.push({label,type,bytes});
 }catch{lost.push(label)}
 if(!ready.length)return {bytes:main,lost};
 const made=await (await import('./joinPdf')).joinPdf(main,ready);
 return {bytes:made.bytes,lost:[...lost,...made.lost]};
}
