import {DatabaseSync} from 'node:sqlite';
import type {Bill,Seller} from '../../app/invoicing';
import type {Quote} from '../../app/model';
import {brokenAt,type Payment} from '../../app/payments';
import {signedText} from '../../app/quotes';
import {digest} from '../../app/seal';

// Ce qui part dans une copie. Une table passe avant celles qui en dépendent.
export const tables=['accounts','companies','members','agreements','factors','events','subscriptions','usage','promos','alumni','changes','records','sites','links','flows'] as const;
// Ce qui n'y part jamais : une copie ne doit connecter personne. Après une restauration, chaque appareil demande un nouveau code.
// Une invitation non plus : elle ouvrirait l'entreprise à quelqu'un que l'administrateur a peut-être retiré depuis. Ni l'accès d'un client ou d'un autre logiciel : l'artisan en donne un nouveau.
export const left=['sessions','bells','login_codes','limits','invites','passes','guests','prices','keys'] as const;
// Refaite par la base elle-même quand les fiches reviennent : la comparer ne dirait rien.
export const remade=['versions'] as const;
// Celles que cette base a vraiment. Une copie faite avant l'ajout d'une table ne la connaît pas, et doit se relire quand même.
export const present=(plan:{name:string}[])=>tables.filter(table=>plan.some(({name})=>name===table));

// Un fichier SQL complet : il recrée la base dans n'importe quel outil SQLite, même sans ce projet.
export const compose=({at,bookmark,schema,data}:{at:string;bookmark:string;schema:string[];data:string})=>[
  `-- Copie de secours d’Arwetowa, faite le ${at}. Point de retour chez Cloudflare : ${bookmark||'aucun'}.`,
  '-- Les sessions et les codes de connexion n’y sont pas : chaque appareil devra se reconnecter.',
  ...schema,data,''
].join('\n');

// Tout entre, ou rien. Les liens entre les tables se vérifient à la fin, comme chez Cloudflare.
export function open(text:string){
  const db=new DatabaseSync(':memory:');
  db.exec('BEGIN;\n'+text+'\nCOMMIT;');
  return db;
}

// Chaque fiche en une ligne SQL, toujours dans le même ordre : deux bases identiques donnent le même texte.
function lines(db:DatabaseSync){
  return present(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as {name:string}[]).flatMap(table=>{
    const names=(db.prepare(`PRAGMA table_info(${table})`).all() as {name:string}[]).map(column=>`"${column.name}"`);
    return (db.prepare(`SELECT ${names.map(name=>`quote(${name})`).join("||','||")} AS line FROM ${table} ORDER BY 1`).all() as {line:string}[])
      .map(({line})=>`INSERT INTO "${table}" (${names.join()}) VALUES(${line});`);
  });
}
export const rows=(db:DatabaseSync)=>lines(db).join('\n');

// Cloudflare refuse une requête plus longue : la fiche ne pourrait pas revenir en ligne.
const longest=100_000;
// Compte la copie et relit ce qui ne doit jamais bouger. Un problème désigne une entreprise par son identifiant, jamais par son nom.
export async function inspect(db:DatabaseSync){
  const count=(from:string)=>Number(db.prepare('SELECT COUNT(*) AS n FROM '+from).get()?.n);
  const counts={companies:count('companies'),records:count('records'),bills:count("records WHERE kind IN ('invoice','credit')"),payments:count("records WHERE kind='payment'")};
  const problems:string[]=[];
  const long=lines(db).filter(line=>Buffer.byteLength(line)>longest).length;
  if(long)problems.push(`Fiches trop longues pour revenir chez Cloudflare : ${long}.`);
  const torn=count('companies WHERE NOT json_valid(payload)')+count('records WHERE NOT json_valid(payload)');
  if(torn)return {counts,problems:[...problems,`Fiches illisibles : ${torn}. Le reste n’a pas pu être vérifié.`]};
  for(const {id} of db.prepare('SELECT id FROM companies').all() as {id:string}[]){
    const read=<T>(kinds:string)=>(db.prepare(`SELECT payload FROM records WHERE owner=? AND kind IN (${kinds})`).all(id) as {payload:string}[]).map(row=>JSON.parse(row.payload) as T);
    const broken=await brokenAt(read<Payment>("'payment'").sort((a,b)=>a.seq-b.seq));
    if(broken)problems.push(`Entreprise ${id} : le journal des règlements ne se vérifie plus à la ligne ${broken}.`);
    const first=read<Seller>("'issuer'")[0]?.initial??1,numbers=read<Bill>("'invoice','credit'").map(bill=>bill.seq).sort((a,b)=>a-b);
    const gap=numbers.findIndex((number,i)=>number!==first+i);
    if(gap>=0)problems.push(`Entreprise ${id} : la suite des factures et des avoirs est rompue au numéro ${first+gap}.`);
    for(const quote of read<Quote>("'quote'"))
      if(quote.proof&&quote.proof.hash!==await digest(signedText(quote)))problems.push(`Entreprise ${id} : le devis signé n° ${quote.seq} ne correspond plus à son empreinte.`);
  }
  return {counts,problems};
}

// Le jour écrit en tête d'une copie. Celles d'avant le 30 décembre 2026 portent l'ancien nom, et se relisent toujours.
export const madeAt=(text:string)=>text.match(/^-- Copie de secours (?:d’Arwetowa|de Burodepoche), faite le (\S+)\. /)?.[1];
