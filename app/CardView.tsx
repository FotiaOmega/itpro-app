'use client';
import {useEffect,useState} from 'react';
import {Download,ExternalLink,Eye,Globe,Nfc,Printer,Share2} from 'lucide-react';
import {CardPage} from './CardPage';
import {cardPath,type Published} from './site';
import {AwayRow,NeedLine,addressOf,useChanged,useFace,useNeeds,usePublished} from './SiteView';
import {LogoImage,Notice,Sheet,useLock,useRole,useWork,type Message} from './ui';

// La carte de visite : un QR code à montrer, à imprimer ou à poser sur une puce. Il ouvre une page qui donne le contact et prend une demande.
const blank='data:image/gif;base64,R0lGODlhAQABAAAAACw=';
export function useCode(text:string){
 const [image,draw]=useState('');
 // Un QR code se redessine sur l'appareil : son contenu ne part nulle part.
 useEffect(()=>{let here=true;void import('uqr').then(({renderSVG})=>{if(here)draw('data:image/svg+xml;utf8,'+encodeURIComponent(renderSVG(text,{border:2,ecc:'M'})))});return ()=>{here=false}},[text]);
 return image||blank;
}
type Writer={write:(message:{records:{recordType:'url';data:string}[]},options?:{signal:AbortSignal})=>Promise<void>};
const nfc=()=>typeof window!=='undefined'?(window as unknown as {NDEFReader?:new()=>Writer}).NDEFReader:undefined;

export function CardPanel({known=null}:{known?:Published|null}){
 const {company,show}=useWork(),{may}=useRole(),lock=useLock('card'),{at,problem,publish,working}=usePublished(known),face=useFace(),changed=useChanged(face,at?.mark),must=useNeeds().filter(n=>n.must&&n.id!=='legal'),[info,tell]=useState<Message|null>(null),[near,wait]=useState(false),mine=may('profile');
 const online=!!at?.card,url=addressOf(cardPath,at?.slug||company.site.slug),code=useCode(url);
 async function put(on:boolean){const failed=await publish(!!at?.site,on);tell(failed?{text:failed,error:true}:{text:on?'Ta carte est en ligne. Essaie de la scanner avec ton téléphone.':'Ta carte n’est plus en ligne\u00a0: le QR code ne mène plus à rien.'})}
 async function share(){
  if(!navigator.share)try{await navigator.clipboard.writeText(url);tell({text:'Adresse copiée.'})}catch{tell({text:url})}
  else try{await navigator.share({title:company.name,url})}catch{/* Partage annulé. */}
 }
 async function writeTag(){
  const Reader=nfc();if(!Reader)return;
  wait(true);tell({text:'Approche la puce du dos du téléphone…'});const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),20_000);
  try{await new Reader().write({records:[{recordType:'url',data:url}]},{signal:stop.signal});tell({text:'C’est écrit. Un téléphone posé dessus ouvre ta carte.'})}
  catch{tell({text:'La puce n’a pas été écrite. Autorise le NFC, garde la puce immobile et recommence.',error:true})}finally{clearTimeout(timer);wait(false)}
 }
 return <div className="board"><section className="card pad"><div className="section-title"><h2>Ma carte</h2>{at&&<span className={'badge '+(online?changed?'actif':'fini':'annule')}>{online?changed?'À mettre à jour':'En ligne':'Pas en ligne'}</span>}</div>
   <p>Un client scanne ce code avec l’appareil photo de son téléphone. Il enregistre ton contact, t’appelle, ou te laisse son besoin.</p>
   {at===null&&<p className="hint" role="status">{problem||'Lecture…'}</p>}{lock&&<><p className="info">{lock}</p><button className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button></>}
   {must.map(n=><NeedLine key={n.id} need={n}/>)}
   {online&&<div className="card-code paper" data-help="card.code"><LogoImage image={code} alt={'QR code de '+company.name}/><small>{url.replace(/^https?:\/\//,'')}</small></div>}
   <Notice message={info}/>
   <div className="stack">{online&&<><button className="btn primary" data-help="card.share" onClick={()=>void share()}><Share2/>Partager ma carte</button><button className="btn outline" data-help="card.print" onClick={()=>show({type:'cardprint'})}><Printer/>Imprimer des cartes</button>
     {nfc()&&<button className="btn outline" data-help="card.tag" disabled={near} onClick={()=>void writeTag()}><Nfc/>Écrire sur une puce NFC</button>}<a className="btn outline" data-help="card.open" href={url} target="_blank" rel="noopener"><ExternalLink/>Ouvrir ma carte</a></>}
    <button className="btn outline" data-help="card.preview" onClick={()=>show({type:'cardpreview'})}><Eye/>Voir l’aperçu</button>
    {mine&&!lock&&at&&(!online||changed)&&<button className="btn primary" data-help="card.publish" disabled={working||must.length>0} onClick={()=>void put(true)}><Globe/>{online?'Publier les changements':'Mettre ma carte en ligne'}</button>}
    {mine&&online&&<button className="link minor" data-help="card.close" disabled={working} onClick={()=>void put(false)}>Retirer ma carte</button>}</div>
   <AwayRow/></section></div>
}
export function CardPreview(){
 const {company,day,show}=useWork(),face=useFace();
 return <Sheet title="Aperçu de ta carte" back={()=>show(null)}><div className="site-preview" data-help="card.preview"><CardPage face={face} day={day} away={company.away}/></div></Sheet>
}
// Dix cartes par feuille A4, au format d'une carte de visite (85 × 55 mm).
export function CardPrint(){
 const face=useFace(),{logos={},company}=useWork(),code=useCode(addressOf(cardPath,company.site.slug)),logo=logos[company.logo]??'';
 return <Sheet title="Imprimer des cartes" wide><p className="hint not-paper">Dix cartes par feuille A4, au format habituel. Imprime sur un papier épais, à 100&nbsp;%, puis découpe en suivant les traits.</p>
  <div className="document paper card-sheet">{Array.from({length:10},(_,i)=><div key={i} className="card-paper" aria-hidden={i>0||undefined}><div>{logo?<LogoImage image={logo} alt=""/>:null}<b>{face.name}</b><span>{face.job}</span>{face.contact&&face.contact!==face.name&&<span>{face.contact}</span>}<strong>{face.phone}</strong><small>{face.email}</small></div><LogoImage image={code} alt={i?'':'QR code'}/></div>)}</div>
  <button className="btn primary full" data-help="card.printout" onClick={()=>window.print()}><Download/>Imprimer ou enregistrer en PDF</button></Sheet>
}
