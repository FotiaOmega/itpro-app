import type {ComponentProps} from 'react';
import type {Metadata} from 'next';
import {draft,legalTexts,type Block,type LegalText} from './legal';
import {LegalLinks,legalPages,type LegalPath} from './legal-links';
import {pretty} from './model';
import {PrintButton} from './PrintButton';
import {Brand} from './ui';

// eslint-disable-next-line @next/next/no-html-link-for-pages -- rechargement complet voulu : l'application vérifie la connexion avant d'afficher une fiche
const Home=(props:ComponentProps<'a'>)=><a href="/" {...props}/>;
const titleOf=(path:LegalPath)=>legalPages.find(([known])=>known===path)![1];
export const legalMetadata=(path:LegalPath):Metadata=>({title:titleOf(path)+' · Burodepoche'});

// Les textes sont tapés avec des espaces ordinaires. Ici, un signe ne passe jamais seul à la ligne.
const spaced=(text:string)=>text.replace(/ (?=[:;?!»%€])/g,'\u00a0').replace(/« /g,'«\u00a0');
// « [texte](adresse) » donne un lien.
function Line({text}:{text:string}){
  return text.split(/(\[[^\]]+\]\([^)\s]+\))/).map((part,i)=>{
    const [,label,href]=part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/)??[];
    // Un fichier seul n'a pas de bouton pour revenir : il s'ouvre à part, même dans l'application installée.
    return href?<a key={i} href={href} {...(href.endsWith('.txt')?{target:'_blank',rel:'noopener'}:{})}>{spaced(label)}</a>:spaced(part);
  })
}
const Text=({body}:{body:readonly Block[]})=>body.map((block,i)=>typeof block==='string'
  ?<p key={i}><Line text={block}/></p>
  :<ul key={i}>{block.map((item,n)=><li key={n}><Line text={item}/></li>)}</ul>);

// Une nouvelle version ne vaut pas tout de suite pour un compte déjà ouvert.
export const versionOf=({updated,from=updated}:Pick<LegalText,'updated'|'from'>)=>'Version du '+pretty(updated)+(from>updated?', valable à partir du '+pretty(from)+' pour un compte déjà ouvert':'');

export function LegalPage({path}:{path:LegalPath}){
  const {intro,sections}=legalTexts[path];
  return <main className="legal-page">
    <Home className="legal-home" aria-label="Burodepoche, accueil"><Brand/></Home>
    <h1>{titleOf(path)}</h1>
    <p className="hint">{versionOf(legalTexts[path])}</p>
    {draft&&<p className="warning">Brouillon&nbsp;: ce texte n’a pas encore été relu par un avocat. Ce qui est entre crochets reste à faire.</p>}
    <Text body={intro}/>
    {sections.map(({title,level,body})=>{
      const Heading=`h${level}` as const;
      return <section key={title}><Heading>{spaced(title)}</Heading><Text body={body}/></section>;
    })}
    <LegalLinks except={path}/>
    <div className="legal-actions"><Home className="btn outline">Revenir à Burodepoche</Home><PrintButton/></div>
  </main>
}
