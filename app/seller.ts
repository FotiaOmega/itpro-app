import {z} from './zod';
import {required,text} from './lines';
import {hashSchema} from './logo';

// L'identité légale de l'entreprise. Elle est écrite sur ses devis et ses factures, puis figée avec eux.
export function validSiren(value:string){
 if(!/^\d{9}$/.test(value)||/^0{9}$/.test(value))return false;
 return [...value].reduce((sum,d,i)=>{const n=Number(d)*(i%2?2:1);return sum+n-(n>9?9:0)},0)%10===0;
}
// Un SIRET : le SIREN, puis cinq chiffres pour l'établissement. Les bureaux de La Poste ont leur propre clé.
export function validSiret(value:string){
 if(!/^\d{14}$/.test(value)||!validSiren(value.slice(0,9)))return false;
 const digits=[...value].map(Number),sum=digits.reduce((n,d,i)=>{const x=d*(i%2?1:2);return n+x-(x>9?9:0)},0);
 return sum%10===0||value.startsWith('356000000')&&digits.reduce((n,d)=>n+d,0)%5===0;
}
export const vat=/^FR[A-Z0-9]{2}\d{9}$/;
export const sellerSchema=z.object({
 kind:z.literal('issuer'),rev:z.number().int().min(0).max(2147483646),legal:required(130),form:z.enum(['EI','Société']),companyType:text(40),capital:text(40),
 address:required(320),siren:z.string().refine(validSiren),email:z.union([z.literal(''),z.string().email().max(254)]),
 tax:z.enum(['franchise','tva']),vatId:text(13),debits:z.boolean(),instructions:required(350),mentions:text(600),
 // Ajoutés après les premières factures : une identité déjà figée ne les a pas, et ses mentions ne changent pas.
 phone:z.string().max(35).regex(/^[0-9+ ().-]*$/).optional(),insurance:text(400).optional(),mediator:text(300).optional(),
 // Le SIRET entier : une facture électronique le demande.
 siret:text(14).refine(v=>!v||validSiret(v)).optional(),
 // Le nom de l'entreprise et son logo, repris du profil au moment de figer un document. L'identité rangée dans la base ne les a pas.
 brand:text(120).optional(),logo:hashSchema.optional(),
 prefix:z.string().regex(/^[A-Z0-9][A-Z0-9-]{0,15}$/),initial:z.number().int().min(1).max(999999999),delay:z.number().int().min(0).max(60)
}).strict().superRefine((s,ctx)=>{
 const fail=(message:string)=>ctx.addIssue({code:'custom',message});
 if(s.form==='Société'&&(!s.companyType||!s.capital))fail('Précise la forme juridique et le capital.');
 if(s.tax==='tva'&&(!vat.test(s.vatId)||!s.vatId.endsWith(s.siren)))fail('Vérifie le numéro de TVA français et le SIREN.');
 if(s.tax==='franchise'&&(s.debits||s.vatId))fail('Vérifie le régime de TVA.');
 if(s.siret&&!s.siret.startsWith(s.siren))fail('Le SIRET doit commencer par ton SIREN.');
});
export type Seller=z.infer<typeof sellerSchema>;
export function legalName(s:Seller){return s.legal+(s.form==='EI'?' EI':' · '+s.companyType+' au capital de '+s.capital)}
// Le nom écrit en haut des documents : celui que les clients connaissent. Un document d'avant n'a que le nom légal.
export const headName=(s:Seller)=>s.brand||s.legal;
// L'entreprise en tête d'un dossier qui n'est ni un devis ni une facture : son identité légale, ou son profil tant qu'elle n'est pas écrite.
export const ownerOf=(company:{name:string;address:string;phone:string;email:string},s:Seller|null|undefined)=>s?{name:headName(s),lines:[...(headName(s)===legalName(s)?[]:[legalName(s)]),s.address,'SIREN '+s.siren,s.phone??'',s.email].filter(Boolean)}
 :{name:company.name,lines:[company.address,company.phone,company.email].filter(Boolean)};
// L'identité légale avec le nom et le logo du profil, telle qu'un document la montre puis la fige.
export function branded(s:Seller,{name,logo}:{name?:string|null;logo?:string|null}):Seller{
 const next={...s,...(name&&{brand:name}),...(logo&&{logo})};
 if(!name)delete next.brand;
 if(!logo)delete next.logo;
 return next;
}
// Mention de la franchise en base, selon la date du document : une facture déjà émise garde la sienne.
// La franchise passe du code général des impôts au code des impositions sur les biens et services le 1er janvier 2027. Les deux mentions sont
// admises jusqu'au 30 juin 2028 (BOI-RES-TVA-000253 du 7 octobre 2026, D-090) : un devis de 2026 facturé en 2027 reste donc juste.
const franchise=[{from:'',text:'TVA non applicable, art. 293 B du CGI'},{from:'2027-01-01',text:'TVA non applicable, art. L. 233-3 du CIBS'}];
export const franchiseText=(day:string,list=franchise)=>list.reduce((kept,x)=>x.from<=day?x.text:kept,'');
// L'autoliquidation : un sous-traitant du bâtiment facture hors taxes, et son client, à la TVA lui aussi, la déclare à sa place (CGI, 283, 2 nonies, repris au CIBS le
// 1er janvier 2027 ; BOI-TVA-DECLA-10-10-20 et BOI-RES-TVA-000269, 9 septembre 2026). Le document le dit, sans devoir citer l'article (BOI-TVA-DECLA-30-20-20-10).
// « reverse » le note sur le devis et sur la facture. Une entreprise en franchise n'est pas concernée : sa mention est celle de la franchise.
export type Reversed={reverse?:true};
export const reverseText='Autoliquidation\u00a0: la TVA est due par le client.';
export const untaxed=(s:Pick<Seller,'tax'>,doc:Reversed)=>s.tax==='franchise'||!!doc.reverse;
// Les taux des lignes vont avec le régime : tous à zéro sans TVA, aucun à zéro avec.
export const misrated=(s:Pick<Seller,'tax'>,doc:Reversed&{lines:{rate:number}[]})=>!!doc.reverse&&s.tax==='franchise'||doc.lines.some(l=>untaxed(s,doc)!==(l.rate===0));
