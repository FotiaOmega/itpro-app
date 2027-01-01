import type {ReactNode} from 'react';
import {pretty} from './model';
import {askPath,awayOn,backOn,cardPath,headline,sitePath,titleOf,type Away,type Face} from './site';
import {Picture} from './SitePage';
import {tintClass} from './tints';

// La carte de visite d'une entreprise, ouverte par un QR code ou une puce. Aucun état : la même page pour le visiteur et pour l'aperçu de l'artisan.
type Props={face:Face;day:string;away:Away|null;
 // Absent dans l'aperçu : rien n'y est un lien. « site » : la page complète est aussi en ligne.
 links?:{ask:string;file:string;site:string}};
const Go=({to,className,children}:{to?:string;className?:string;children:ReactNode})=>to?<a href={to} className={className}>{children}</a>:<span className={className}>{children}</span>;
export function CardPage({face:f,day,away,links}:Props){
 const gone=awayOn(away,day)?away:null,live=!!links,Main=live?'main':'div';
 return <div className={'site site-card '+tintClass(f.tint)}>
  <header className="site-head"><div className="site-wrap">
   {f.logo&&<span className="paper site-logo"><Picture src={f.logo} alt=""/></span>}
   <h1>{f.name}</h1><p>{headline({...f,hook:''})}</p>{f.contact&&f.contact!==f.name&&<p>{f.contact}</p>}
   {f.phone&&<Go to={live?'tel:'+f.phone.replace(/[^\d+]/g,''):undefined} className="site-phone">{f.phone}</Go>}
  </div></header>
  {gone&&<div className="site-away" role="status"><div className="site-wrap"><p><strong>{'De retour le '+pretty(backOn(gone,f.week))+'.'}</strong>{gone.text&&' '+gone.text}</p></div></div>}
  <Main className="site-body site-wrap" id="contenu"><Go to={links?.ask} className="site-btn">Laisser mon besoin</Go><Go to={links?.file} className="site-btn quiet">Enregistrer le contact</Go>
   {f.email&&<p><Go to={live?'mailto:'+f.email:undefined}>{f.email}</Go></p>}{links?.site&&<p><a href={links.site}>Voir mes prestations</a></p>}</Main>
 </div>
}
export function CardDocument({face,day,away,origin,own='',style,site}:{face:Face;day:string;away:Away|null;origin:string;own?:string;style:string;site:boolean}){
 const title=titleOf({...face,hook:''});
 return <html lang="fr"><head><meta charSet="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><title>{title}</title><meta name="robots" content="noindex, nofollow"/><style dangerouslySetInnerHTML={{__html:style}}/></head>
  <body><CardPage face={face} day={day} away={away} links={{ask:origin+askPath+'?a='+face.slug+'&de=carte',file:origin+cardPath+face.slug+'.vcf',site:site?own||origin+sitePath+face.slug:''}}/></body></html>
}
// Le contact à enregistrer dans un téléphone (vCard 3.0, lue par iPhone et Android). Un retour à la ligne ou une virgule s'échappent.
const esc=(text:string)=>text.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,mark=>'\\'+mark);
export function contactFile(f:Face,url:string){
 const [first,...rest]=f.contact.split(' ');
 return ['BEGIN:VCARD','VERSION:3.0','N:'+esc(rest.join(' '))+';'+esc(first)+';;;','FN:'+esc(f.contact||f.name),'ORG:'+esc(f.name),'TITLE:'+esc(f.job),...(f.phone?['TEL;TYPE=WORK,VOICE:'+f.phone.replace(/[^\d+]/g,'')]:[]),...(f.email?['EMAIL;TYPE=WORK:'+esc(f.email)]:[]),...(f.city?['ADR;TYPE=WORK:;;;'+esc(f.city)+';;;France']:[]),'URL:'+url,'END:VCARD',''].join('\r\n');
}
