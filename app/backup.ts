import {z} from './zod';
import {companySchema,type Company} from './company';
import {bookSchema,reversedBills,type Book} from './invoicing';
import {logosSchema,type Logos} from './logo';
import {isKind,kindIds,noMore,parentOf} from './kinds';
import {recordSchema,seqMost,type Entry,type Store} from './model';
import {paymentSchema,type Payment} from './payments';

// « erased » vient du registre du serveur et ne va jamais dans le fichier.
export type Snapshot={space:string;day:string;rows:Store;company?:Company;book?:Book;logos?:Logos;erased?:string[]};
export const fileLimit=32_000_000;
export const minPass=14;
export class BackupError extends Error {}

// Format 1. En-tête fixe, sel de 16 octets, IV de 12 octets, puis données et tag GCM.
// Les paramètres sont fixes pour chaque version, jamais choisis par le fichier.
const encoder=new TextEncoder();
const magic=encoder.encode('BURODEPOCHE\x01');
const headerSize=magic.length+16+12;
// Dans l'ordre de la restauration : un client avant ses fiches, un devis avant le travail qui en est issu.
const lists={people:'person',quotes:'quote',visits:'visit',expenses:'expense',devices:'device',tasks:'task'} as const;
const layout=z.object({
  space:z.string().regex(/^[a-f0-9]{64}$/),day:z.string().date(),
  company:companySchema.optional(),book:bookSchema.optional(),logos:logosSchema.optional(),
  rows:z.object({
    // Les fichiers faits avant les devis, ou avant le journal des règlements, n'ont pas ces listes.
    quotes:z.array(z.unknown()).default([]),payments:z.array(paymentSchema).default([]),
    people:z.array(z.unknown()),visits:z.array(z.unknown()),expenses:z.array(z.unknown()),
    devices:z.array(z.unknown()),tasks:z.array(z.unknown()),
    // Les fiches des modules, par genre. Un fichier d'avant n'en a pas.
    more:z.partialRecord(z.enum(kindIds),z.array(z.unknown())).default({})
  }).strict()
}).strict();

function checked(value:unknown):Snapshot {
  const {space,day,rows,company,book,logos={}}=layout.parse(value);
  const known=new Set<string>(), people=new Set<string>(), agreed=new Map<string,string>();
  const result:Store={people:[],quotes:[],visits:[],expenses:[],devices:[],tasks:[],payments:rows.payments,more:noMore()};
  for(const name of Object.keys(lists) as (keyof typeof lists)[]){
    const output:Entry[]=result[name];
    for(const input of rows[name]){
      const row=recordSchema.parse(input);
      if(row.kind!==lists[name] || known.has(row.id) || !row.rev ||
        ('clientId' in row && row.clientId && !people.has(row.clientId)) ||
        (row.kind==='visit' && row.quote && agreed.get(row.quote)!==row.clientId)) throw Error();
      known.add(row.id);
      if(row.kind==='person')people.add(row.id);
      if(row.kind==='quote'&&row.accepted)agreed.set(row.id,row.clientId);
      output.push(row);
    }
  }
  // Dans l'ordre de « kinds » : la fiche dont une autre dépend est déjà lue.
  for(const id of kindIds)for(const input of rows.more[id]??[]){
    const row=recordSchema.parse(input),parent=parentOf(row);
    if(row.kind!==id||known.has(row.id)||!row.rev||parent&&!known.has(parent.id))throw Error();
    known.add(row.id);(result.more[id] as Entry[]).push(row);
  }
  return {space,day,rows:result,...(company?{company}:{}),...(book?{book}:{}),...(Object.keys(logos).length?{logos}:{})};
}

async function derive(password:string,salt:Uint8Array<ArrayBuffer>,usage:'encrypt'|'decrypt') {
  if(!globalThis.crypto?.subtle)throw new BackupError('Le chiffrement nécessite un navigateur compatible et une connexion HTTPS.');
  const normalized=password.normalize('NFC');
  if(normalized.length>256||Array.from(normalized.trim()).length<minPass)
    throw new BackupError('Choisis une phrase de 14 à 256 caractères, sans compter les espaces au début et à la fin.');
  const bytes=encoder.encode(normalized);
  try{
    const material=await crypto.subtle.importKey('raw',bytes,'PBKDF2',false,['deriveKey']);
    return await crypto.subtle.deriveKey(
      {name:'PBKDF2',salt,hash:'SHA-256',iterations:600_000},material,
      {name:'AES-GCM',length:256},false,[usage]
    );
  }finally{bytes.fill(0)}
}

export async function sealBackup({space,day,rows,company,book,logos}:Snapshot,password:string) {
  const header=crypto.getRandomValues(new Uint8Array(headerSize));
  header.set(magic);
  const key=await derive(password,header.subarray(magic.length,magic.length+16),'encrypt');
  const bytes=encoder.encode(JSON.stringify(checked({space,day,rows,company,book,logos})));
  try{
    if(bytes.length+headerSize+16>fileLimit)throw new BackupError('La sauvegarde dépasse la limite de 32 Mo.');
    const data=await crypto.subtle.encrypt({
      name:'AES-GCM',iv:header.subarray(headerSize-12),additionalData:header,tagLength:128
    },key,bytes);
    const file=new Uint8Array(headerSize+data.byteLength);
    file.set(header);
    file.set(new Uint8Array(data),headerSize);
    return file;
  }finally{bytes.fill(0)}
}

export async function openBackup(file:Uint8Array<ArrayBuffer>,password:string):Promise<Snapshot>{
  if(file.length>fileLimit || file.length<=headerSize+16 || !magic.every((b,i)=>b===file[i]))
    throw new BackupError('Sélectionne un fichier .arwetowa valide de 32 Mo maximum.');
  const header=file.slice(0,headerSize);
  const key=await derive(password,header.subarray(magic.length,magic.length+16),'decrypt');
  try{
    const bytes=new Uint8Array(await crypto.subtle.decrypt({
      name:'AES-GCM',iv:header.subarray(headerSize-12),additionalData:header,tagLength:128
    },key,file.subarray(headerSize)));
    try {
      return checked(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
    }finally{bytes.fill(0)}
  }catch{throw new BackupError('Phrase incorrecte ou sauvegarde endommagée. Aucune fiche importée.')}
}

// Les factures et les avoirs se lisent dans le fichier, mais ne reviennent pas au registre.
export const lostText=(numbers:string[])=>numbers.length>1
  ?'Les avoirs partiels '+numbers.join(', ')+' ne reviennent pas avec les fiches. Ces travaux redemanderont leur prix entier\u00a0: vérifie avant de relancer un client.'
  :'L’avoir partiel '+numbers+' ne revient pas avec les fiches. Ce travail redemandera son prix entier\u00a0: vérifie avant de relancer le client.';
// Un ajout vient après le travail auquel il se rapporte, et un travail après son devis.
const entries=(s:Store):Entry[]=>[...s.people,...s.quotes.filter(q=>!q.job),...s.visits,...s.quotes.filter(q=>q.job),...s.expenses,...s.devices,...s.tasks,...kindIds.flatMap(id=>s.more[id] as Entry[])];
export function restorePlan(backup:Snapshot,current:Snapshot) {
  const incoming=entries(backup.rows);
  const existing=new Map(entries(current.rows).map(row=>[row.id,row]));
  // Une entreprise recréée après la perte de la base a un nouvel espace : sa sauvegarde y est acceptée tant
  // qu'il ne contient rien d'autre. Les fiches de deux entreprises ne se mélangent jamais.
  const known=new Set(incoming.map(row=>row.id));
  if(backup.space!==current.space&&[...existing.keys()].some(id=>!known.has(id)))
    throw new BackupError('Cette sauvegarde appartient à un autre espace, et celui-ci contient déjà d’autres fiches.');
  const blocked=new Set<string>();
  // La date de restauration d'un devis signé n'en change pas le contenu.
  const withoutRev=(r:Entry)=>JSON.stringify({...recordSchema.parse(r),rev:0,...(r.kind==='quote'&&r.proof?{proof:{...r.proof,restored:''}}:{})});
  // Un devis n'a qu'un travail en cours, et un devis signé garde son numéro. S'ils sont déjà pris, ou si ce numéro est démesuré, le serveur refuserait
  // la fiche et la restauration s'arrêterait au milieu.
  const running=(row:Entry)=>row.kind==='visit'&&row.state!=='annule'?row.quote:undefined;
  const planned=new Set([...existing.values()].map(running).filter(Boolean));
  const numbers=new Set(current.rows.quotes.map(q=>q.seq));
  const refused=(row:Entry)=>isKind(row.kind)?blocked.has(parentOf(row)?.id??''):'clientId' in row&&(blocked.has(row.clientId)||
    (row.kind==='quote'&&(!!row.accepted&&(numbers.has(row.seq)||row.seq>seqMost)||!!row.job&&blocked.has(row.job)))||
    (row.kind==='visit'&&!!row.quote&&(blocked.has(row.quote)||planned.has(running(row)))));
  const erased=new Set(current.erased);
  const pending:(Entry|Payment)[]=[],conflicts:(Entry|Payment)[]=[];
  let identical=0,excluded=0;
  // Les clients passent avant les fiches liées. Les créations utilisent toujours
  // la révision zéro pour interdire tout remplacement, même après l'aperçu.
  for(const row of incoming){
    // Un client supprimé volontairement ne revient pas, ni ses dossiers. Le serveur les refuserait aussi.
    if(erased.has('clientId' in row?row.clientId:row.id)){excluded++;continue}
    const previous=existing.get(row.id);
    if(previous&&withoutRev(previous)===withoutRev(row))identical++;
    // La fiche actuelle est gardée, et ce qui dépend de l'ancienne version est laissé de côté.
    else if(previous||refused(row)){
      conflicts.push(row);
      if(row.kind==='person'||row.kind==='quote'||row.kind==='visit'||isKind(row.kind))blocked.add(row.id);
    }else pending.push({...row,rev:0});
  }
  // Le journal des règlements se reprend après les fiches, dans l'ordre, à la suite exacte de celui qui existe déjà.
  // Si les deux journaux ont pris des chemins différents, celui d'aujourd'hui reste seul.
  const journal=backup.rows.payments,own=current.rows.payments;
  const fork=journal.findIndex((p,i)=>p.hash!==own[i]?.hash),same=fork<0?journal.length:fork;
  identical+=same;
  (own.length>same?conflicts:pending).push(...journal.slice(same));
  // Profil, métier, modules et catalogue : proposés s'ils diffèrent, avec la révision actuelle pour pouvoir être enregistrés.
  // Une sauvegarde sans logo n'enlève pas celui d'aujourd'hui.
  const kept=backup.company&&current.company?{...backup.company,logo:backup.company.logo||current.company.logo,rev:current.company.rev}:undefined;
  const profile=JSON.stringify(kept)===JSON.stringify(current.company)?undefined:kept;
  // Les avoirs partiels encore utiles qui manquent ici : sans eux, une remise accordée serait réclamée de nouveau.
  const docs=backup.book?.docs??[],gone=reversedBills(docs),here=new Set(current.book?.docs.map(b=>b.id));
  const lost=docs.filter(b=>b.left&&!gone.has(b.original)&&!here.has(b.id)).map(b=>b.number).reverse();
  // « logos » : à ranger avant tout le reste, car le profil et les devis signés ne gardent que leur empreinte.
  return {logos:backup.logos??{},day:backup.day,total:incoming.length+journal.length,pending,conflicts,identical,excluded,profile,archive:backup.book,lost};
}
