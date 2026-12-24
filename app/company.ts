import {z} from 'zod';
import {required,text} from './invoicing';

// Profil d'une entreprise. Il signe les messages et les documents remis aux clients.
export const companySchema=z.object({
 rev:z.number().int().min(0).max(2147483646),
 name:required(120),contact:required(120),
 phone:z.string().max(35).regex(/^[0-9+ ().-]*$/),
 email:z.union([z.literal(''),z.string().email().max(254)]),
 address:text(320)
}).strict();
export type Company=z.infer<typeof companySchema>;
export const newCompany=():Company=>({rev:0,name:'',contact:'',phone:'',email:'',address:''});
// « Ton prénom et ton nom » : le premier mot sert à saluer.
export const firstName=(company:Company)=>company.contact.split(' ')[0];
// Un indépendant travaille souvent sous son propre nom : il n'est pas répété.
export const signature=(company:Company)=>[...new Set([company.contact,company.name])].join(' · ');
