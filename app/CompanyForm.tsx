'use client';
import {useState,type FormEvent,type ReactNode} from 'react';
import {Check} from 'lucide-react';
import {companySchema,type Company} from './company';

// Sert à créer l'entreprise puis à modifier son profil. « submit » renvoie le problème à afficher, ou un texte vide.
export function CompanyForm({company,label,submit,children}:{company:Company;label:string;submit:(next:Company)=>Promise<string>;children?:ReactNode}){
 const [busy,wait]=useState(false),[error,warn]=useState('');
 async function check(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(busy)return;
  const f=new FormData(e.currentTarget),get=(k:string)=>String(f.get(k)??'').trim();
  const next=companySchema.safeParse({...company,name:get('name'),contact:get('contact'),phone:get('phone'),email:get('email'),address:get('address')});
  if(!next.success){warn('Vérifie les noms, le téléphone et l’adresse e-mail.');return}
  wait(true);warn('');
  try{warn(await submit(next.data))}finally{wait(false)}
 }
 return <form className="form" onSubmit={check}>
  <label data-help="company.name">Nom de l’entreprise<input name="name" required maxLength={120} autoComplete="organization" defaultValue={company.name}/><small>Écrit en haut de tes devis, factures et rapports.</small></label>
  <label data-help="company.contact">Ton prénom et ton nom<input name="contact" required maxLength={120} autoComplete="name" defaultValue={company.contact}/></label>
  <div className="pair contactfields"><label data-help="company.phone">Téléphone<input name="phone" type="tel" maxLength={35} pattern="[0-9+ .\(\)\-]*" autoComplete="tel" defaultValue={company.phone}/></label>
  <label data-help="company.mail">E-mail<input name="email" type="email" maxLength={254} autoComplete="email" defaultValue={company.email}/></label></div>
  <label data-help="company.address">Adresse<textarea name="address" rows={2} maxLength={320} autoComplete="street-address" defaultValue={company.address}/></label>
  <small>Le téléphone, l’e-mail et l’adresse sont facultatifs. Ils sont écrits sur tes rapports. Ceux de tes devis sont dans tes informations légales.</small>
  {children}
  {error&&<p className="errorblock" role="alert">{error}</p>}
  <button className="btn primary full" data-help={company.rev?'company.save':'welcome.open'} disabled={busy}><Check/>{label}</button>
 </form>
}
