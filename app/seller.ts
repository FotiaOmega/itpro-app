import {z} from 'zod';
import {required,text} from './lines';

// L'identité légale de l'entreprise. Elle est écrite sur ses devis et ses factures, puis figée avec eux.
export function validSiren(value:string){
 if(!/^\d{9}$/.test(value)||/^0{9}$/.test(value))return false;
 return [...value].reduce((sum,d,i)=>{const n=Number(d)*(i%2?2:1);return sum+n-(n>9?9:0)},0)%10===0;
}
export const vat=/^FR[A-Z0-9]{2}\d{9}$/;
export const sellerSchema=z.object({
 kind:z.literal('issuer'),rev:z.number().int().min(0).max(2147483646),legal:required(130),form:z.enum(['EI','Société']),companyType:text(40),capital:text(40),
 address:required(320),siren:z.string().refine(validSiren),email:z.union([z.literal(''),z.string().email().max(254)]),
 tax:z.enum(['franchise','tva']),vatId:text(13),debits:z.boolean(),instructions:required(350),mentions:text(600),
 // Ajoutés après les premières factures : une identité déjà figée ne les a pas, et ses mentions ne changent pas.
 phone:z.string().max(35).regex(/^[0-9+ ().-]*$/).optional(),insurance:text(400).optional(),mediator:text(300).optional(),
 prefix:z.string().regex(/^[A-Z0-9][A-Z0-9-]{0,15}$/),initial:z.number().int().min(1).max(999999999),delay:z.number().int().min(0).max(60)
}).strict().superRefine((s,ctx)=>{
 const fail=(message:string)=>ctx.addIssue({code:'custom',message});
 if(s.form==='Société'&&(!s.companyType||!s.capital))fail('Précise la forme juridique et le capital.');
 if(s.tax==='tva'&&(!vat.test(s.vatId)||!s.vatId.endsWith(s.siren)))fail('Vérifie le numéro de TVA français et le SIREN.');
 if(s.tax==='franchise'&&(s.debits||s.vatId))fail('Vérifie le régime de TVA.');
});
export type Seller=z.infer<typeof sellerSchema>;
export function legalName(s:Seller){return s.legal+(s.form==='EI'?' EI':' · '+s.companyType+' au capital de '+s.capital)}
// Mention de la franchise en base, selon la date du document : une facture déjà émise garde la sienne.
// Quand les impôts auront confirmé la bascule, ajouter ici la nouvelle mention avec sa date de début.
export const franchise=[{from:'',text:'TVA non applicable, art. 293 B du CGI'}];
export const franchiseText=(day:string,list=franchise)=>list.reduce((kept,x)=>x.from<=day?x.text:kept,'');
