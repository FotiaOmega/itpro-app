import type {ReactNode} from 'react';
import {euros,pretty} from './model';
import {askPath,awayOn,backOn,dayNames,headline,hostText,indexOf,openToday,sitePath,spanShort,structured,summaryOf,tariffs,titleOf,type Away,type Face} from './site';
import {tintClass} from './tints';
import {spaced} from './words';

// La page publique d'une entreprise. Aucun état, aucun effet : le serveur en fait du texte (« lib/html.ts »), et l'aperçu de l'artisan montre la même.
export type PublicReview={id:string;name:string;stars:number;text:string;date:string;published:string;edited:string;reply:string};
// Ce qui suit l'entreprise sans nouvelle publication : une absence, et les avis de ses clients. « removed » : ceux qu'elle a retirés, avec leur motif.
export type Live={day:string;away:Away|null;reviews:PublicReview[];removed:number};
type Why='devis'|'rdv'|'message';
export type SiteProps={face:Face;live:Live;
 // Absent dans l'aperçu : rien n'y est un lien. « photo » donne l'adresse d'une image.
 link?:(why:Why)=>string;photo?:(id:string)=>string;
 // Où signaler un contenu contraire à la loi.
 report?:string};
const full=(day:string)=>pretty(day,{day:'numeric',month:'long',year:'numeric'});
const Go=({to,className,children}:{to?:string;className?:string;children:ReactNode})=>to?<a href={to} className={className}>{children}</a>:<span className={className}>{children}</span>;
// Une page sans script n'a pas de chargeur d'images : la balise suffit.
// eslint-disable-next-line @next/next/no-img-element -- la même balise en ligne et en aperçu
export const Picture=({src,alt,lazy=false}:{src:string;alt:string;lazy?:boolean})=><img src={src} alt={alt} loading={lazy?'lazy':undefined}/>;
const telOf=(phone:string)=>'tel:'+phone.replace(/[^\d+]/g,'');

export function SitePage({face:f,live,link,photo,report}:SiteProps){
 const away=awayOn(live.away,live.day)?live.away:null,open=openToday(f.week,live.day,away),today=indexOf(live.day),real=!!link;
 // En aperçu, la page est dans une fenêtre de l'application : elle a déjà sa zone principale.
 const Main=real?'main':'div';
 const acts=(f.quote||f.booking||!f.phone)&&<p className="site-acts">{(f.quote||!f.booking)&&<Go to={link?.('devis')} className="site-btn">Demander un devis</Go>}{f.booking&&<Go to={link?.('rdv')} className={'site-btn'+(f.quote?' quiet':'')}>Réserver un créneau</Go>}</p>;
 const phone=f.phone&&<Go to={real?telOf(f.phone):undefined} className="site-phone">{f.phone}</Go>;
 const hours=f.week&&<table className="site-week"><tbody>{f.week.map((list,i)=><tr key={dayNames[i]} className={i===today&&!away?'today':undefined}><th scope="row">{dayNames[i]}</th><td>{list.length?spanShort(list):'fermé'}</td></tr>)}</tbody></table>;
 const parts:Record<string,ReactNode>={
  about:f.about&&<section key="about" className="site-about"><h2>{f.contact&&f.contact!==f.name?f.contact:'Présentation'}</h2><p>{spaced(f.about)}</p></section>,
  services:f.services.length>0&&<section key="services"><h2>{f.services.some(s=>s.price!==null)?'Prestations et prix':'Prestations'}</h2>
   <table className="site-prices"><tbody>{f.services.map(s=><tr key={s.label}><th scope="row">{s.label}</th><td>{s.price===null?'Sur devis':euros(s.price)}</td></tr>)}</tbody></table>
   {f.services.some(s=>s.price!==null)&&<p className="site-small">Prix toutes taxes comprises.</p>}</section>,
  rates:tariffs(f).length>0&&<section key="rates"><h2>Tarifs</h2><dl className="site-rates">{tariffs(f).map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl></section>,
  gallery:photo&&f.gallery.length>0&&<section key="gallery"><h2>Avant et après</h2><ul className="site-gallery">{f.gallery.map(g=><li key={g.photo}><figure><Picture src={photo(g.photo)} alt={'Avant et après'+(g.label&&'\u00a0: '+g.label)} lazy/>{g.label&&<figcaption>{g.label}</figcaption>}</figure></li>)}</ul></section>,
  reviews:f.reviews&&(live.reviews.length>0||live.removed>0)&&<Reviews key="reviews" live={live}/>,
  zone:f.zone.length>0&&<section key="zone"><h2>Communes desservies</h2><p>{f.zone.join(', ')}.</p></section>,
  hours:f.look!=='devanture'&&hours&&<section key="hours"><h2>Horaires</h2>{hours}</section>,
  contact:<section key="contact" className="site-contact"><h2>Contact</h2>{phone}{f.email&&<p><Go to={real?'mailto:'+f.email:undefined}>{f.email}</Go></p>}{f.address&&<address>{f.address}</address>}{acts}</section>
 };
 const order={enseigne:['services','rates','gallery','reviews','about','zone','hours','contact'],devanture:['services','rates','about','gallery','reviews','zone','contact'],carnet:['about','services','rates','gallery','reviews','zone','hours','contact']}[f.look];
 return <div className={'site look-'+f.look+' '+tintClass(f.tint)}>
  <header className="site-head"><div className="site-wrap"><div className="site-front">
    <p className="site-name">{f.logo&&<span className="paper site-logo"><Picture src={f.logo} alt=""/></span>}{f.name}</p>
    <h1>{headline(f)}</h1>
    {f.look!=='carnet'&&phone}{open&&<p className="site-open">{open}</p>}{acts}
   </div>{f.look==='devanture'&&hours&&<div className="site-door"><h2>Horaires</h2>{hours}</div>}</div></header>
  {away&&<div className="site-away" role="status"><div className="site-wrap"><p><strong>{'De retour le '+full(backOn(away,f.week))+'.'}</strong>{away.text&&' '+spaced(away.text)}</p><p>Laissez votre demande dès maintenant{'\u00a0'}: elle sera traitée en priorité au retour.</p></div></div>}
  <Main className="site-body site-wrap" id="contenu">{order.map(id=>parts[id])}</Main>
  <footer className="site-foot"><div className="site-wrap">{f.legal&&<Legal f={f} report={report}/>}</div></footer>
 </div>
}
function Reviews({live}:{live:Live}){
 const count=live.reviews.length;
 return <section className="site-reviews"><h2>{count>1?count+' avis de clients':'Avis de clients'}</h2>
  <p className="site-small">Avis vérifiés{'\u00a0'}: chacun vient d’un client dont le travail est terminé. Du plus récent au plus ancien.</p>
  <ul>{live.reviews.map(r=><li key={r.id}><p className="site-stars"><span aria-hidden="true">{'★'.repeat(r.stars)+'☆'.repeat(5-r.stars)}</span> {r.stars} sur 5</p>{r.text&&<blockquote>{spaced(r.text)}</blockquote>}
   <p className="site-small">{r.name+', travail du '+full(r.date)+'. Avis publié le '+full(r.published)+(r.edited?', modifié le '+full(r.edited):'')+'.'}</p>{r.reply&&<p className="site-reply"><strong>Réponse</strong> {spaced(r.reply)}</p>}</li>)}</ul>
  <details><summary>Comment ces avis sont recueillis</summary><p>L’entreprise invite chaque client par un lien personnel, une fois le travail terminé. Un avis paraît tout de suite, bon ou mauvais. Aucune contrepartie n’est donnée en échange.</p>
   <p>Un avis ne se retire que s’il est injurieux, s’il montre des données personnelles, s’il ne parle pas du travail, si son auteur n’est pas le client ou s’il le demande. Il en reçoit le motif. {live.removed===1?'1 avis retiré.':live.removed?live.removed+' avis retirés.':''} Un avis reste en ligne trois ans au plus.</p></details></section>
}
function Legal({f,report}:{f:Face;report?:string}){
 const l=f.legal!;
 return <section id="mentions"><h2>Mentions légales</h2>
  <p>{'Ce site est édité par '+l.name+', '+l.address.replace(/\s*\n\s*/g,', ')+'. SIREN '+l.siren+(l.vat?', TVA '+l.vat:'')+'.'}{l.phone&&' Téléphone\u00a0: '+l.phone+'.'}{l.email&&' E-mail\u00a0: '+l.email+'.'}{f.contact&&' Responsable de la publication\u00a0: '+f.contact+'.'}</p>
  <p>{'Hébergement\u00a0: '+hostText+' '}{report&&<a href={report}>Signaler un contenu</a>}</p>
  {l.mediator&&<p>{'Médiateur de la consommation\u00a0: '+l.mediator}</p>}
  <p>Ce site ne dépose aucun cookie et ne mesure pas ses visites. Une demande envoyée d’ici sert à vous répondre{'\u00a0'}: elle est gardée trois ans au plus sans travaux. Pour la lire, la corriger ou l’effacer, écrivez à l’entreprise. Vous pouvez aussi saisir la CNIL.</p></section>
}
// Le document entier. Les données pour les moteurs de recherche sont écrites en toutes lettres : ce n'est pas un script.
// « own » : le nom de domaine de l'entreprise, la seule adresse que retiennent les moteurs de recherche. « from » : d'où vient cette page, pour ses photos.
export function SiteDocument({face,live,origin,own='',from=origin,style,index,photo=true}:{face:Face;live:Live;origin:string;own?:string;from?:string;style:string;index:boolean;photo?:boolean}){
 const url=own?own+'/':origin+sitePath+face.slug,title=titleOf(face),summary=summaryOf(face);
 return <html lang="fr"><head><meta charSet="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><title>{title}</title><meta name="description" content={summary}/>{!index&&<meta name="robots" content="noindex, nofollow"/>}
  <link rel="canonical" href={url}/><meta property="og:title" content={title}/><meta property="og:description" content={summary}/><meta property="og:type" content="website"/><meta property="og:url" content={url}/><meta property="og:locale" content="fr_FR"/>
  <style dangerouslySetInnerHTML={{__html:style}}/><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structured(face,url)).replace(/</g,'\\u003c')}}/></head>
  <body><a className="site-skip" href="#contenu">Aller au contenu</a><SitePage face={face} live={live} link={why=>origin+askPath+'?a='+face.slug+'&pour='+why} photo={photo?id=>from+'/api/public?a='+face.slug+'&photo='+id:undefined} report={origin+'/mentions-legales'}/></body></html>
}
