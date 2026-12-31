import {total,type Store,type Visit} from './model';
import type {Bill} from './invoicing';
import type {Row} from './kinds';

// Un syndic, une agence ou une mairie : le client qui paie n'habite pas là où l'on travaille. Le lieu se choisit, l'adresse suit sur chaque document,
// et la facture attend son bon de commande. Une mairie reçoit ses factures par Chorus Pro, où l'artisan les dépose lui-même.
export type Estate=Row<'estate'>;
export const chorusSite='https://chorus-pro.gouv.fr';
export const estateText=(e:Pick<Estate,'label'|'lot'|'street'|'city'>)=>[e.label,e.lot,e.street,e.city].filter(Boolean).join('\n');
export const estatesOf=(rows:Pick<Store,'more'>,client:string)=>rows.more.estate.filter(e=>e.clientId===client);
// La personne à prévenir sur place, quand ce n'est pas le client.
export function onSpot(rows:Pick<Store,'more'>,v:Pick<Visit,'estate'>){
 const e=v.estate?rows.more.estate.find(x=>x.id===v.estate):undefined;
 return e&&(e.contact||e.phone)?e:undefined;
}
type Docs={docs:Bill[]};
// Les travaux d'un client à bon de commande qui n'en ont pas encore, tant qu'ils ne sont pas facturés.
export function missingOrders(rows:Pick<Store,'people'|'visits'>,{docs}:Docs):Visit[]{
 const strict=new Set(rows.people.filter(p=>p.ordered&&p.plan==='Professionnel').map(p=>p.id)),billed=new Set(docs.filter(b=>b.kind==='invoice'&&!b.deposit).map(b=>b.draft.visitId));
 return rows.visits.filter(v=>strict.has(v.clientId)&&!v.po&&v.state!=='annule'&&v.state!=='devis'&&!billed.has(v.id)&&(v.state!=='fini'||total(v)>0));
}
// Les factures et les avoirs d'un client public que l'artisan n'a pas encore notés comme déposés.
export function toFile(rows:Pick<Store,'people'|'more'>,{docs}:Docs):Bill[]{
 const official=new Set(rows.people.filter(p=>p.sector==='public'&&p.plan==='Professionnel').map(p=>p.id)),filed=new Set(rows.more.filing.map(f=>f.bill));
 return docs.filter(b=>official.has(b.draft.clientId)&&!filed.has(b.number));
}
