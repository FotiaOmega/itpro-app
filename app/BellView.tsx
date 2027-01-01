'use client';
import {useEffect,useState} from 'react';
import {BellOff,BellRing,Download,Send} from 'lucide-react';
import {useInstall} from './device';
import {able,askBell,currentBell,hushBell,type Ears} from './ringing';
import {Notice,Sheet,useRole,useWork,type Message} from './ui';

// Prévenir cet appareil, et lui seul : chaque téléphone et chaque ordinateur se choisit.
const blocked='Ton navigateur bloque les notifications d’Arwetowa. Autorise-les dans ses réglages, puis reviens ici.',lost='Cet appareil n’a pas pu être inscrit. Ferme Arwetowa, rouvre-le, puis réessaie.';
export function BellSheet({first=null}:{first?:Ears|null}){
 const {act,show,me}=useWork(),{may,crew}=useRole(),{device,installed}=useInstall(),[ears,hear]=useState<Ears|null>(first),[key,keep]=useState(''),[info,tell]=useState<Message|null>(null),[working,wait]=useState(false);
 useEffect(()=>{
  if(first)return;
  let gone=false;
  // La clé se lit d'avance : la demande du navigateur doit suivre l'appui sans attendre le réseau.
  void (async()=>{
   const bell=await currentBell(),{data,problem}=await act<{key:string;on:boolean}>('/api/bells',{do:'voir',endpoint:bell?.endpoint??''},'key');
   if(gone)return;
   if(data)keep(data.key);else tell({text:problem,error:true});
   hear(!able()?device==='ios'&&!installed?'install':'absent':Notification.permission==='denied'?'refused':bell&&data?.on?'on':'off');
  })();
  return ()=>{gone=true};
  // À l'ouverture de la fenêtre seulement.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 const run=async(work:()=>Promise<void>)=>{wait(true);tell(null);try{await work()}catch{tell({text:lost,error:true})}wait(false)};
 const start=()=>run(async()=>{
  const bell=await askBell(key,me!.id);
  if(bell==='refused')return hear(Notification.permission==='denied'?'refused':'off');
  if(!bell)return tell({text:lost,error:true});
  const {data,problem}=await act<{on:boolean}>('/api/bells',{do:'on',bell},'on');
  if(!data){await hushBell();return tell({text:problem,error:true})}
  hear('on');
 });
 const stop=()=>run(async()=>{const bell=await currentBell();await hushBell();if(bell)await act('/api/bells',{do:'off',endpoint:bell.endpoint},'');hear('off')});
 const attempt=()=>run(async()=>{const {problem}=await act('/api/bells',{do:'essai'},'');tell(problem?{text:problem,error:true}:{text:'Essai envoyé. Il arrive dans quelques secondes.'})});
 const rings=[...(may('money')||!crew?['Une demande, une signature, un message ou un avis d’un client']:[]),...(crew?['Un travail qu’on te confie, qui change de jour ou qui s’annule','Un message de l’équipe',may('team')?'Une absence à accorder':'La réponse à ta demande d’absence']:[])];
 return <Sheet title="Notifications"><div className="form">
  <p className="hint">Cet appareil sonne quand quelque chose t’attend, même si Arwetowa est fermé. Chaque appareil se choisit à part.</p>
  {ears===null&&!info&&<p role="status">Lecture en cours…</p>}
  {ears==='install'&&<><p className="info">Sur iPhone et iPad, installe d’abord Arwetowa sur ton écran d’accueil. Ouvre-le ensuite avec son icône, et reviens ici.</p><button type="button" className="btn primary full" data-help="install.open" onClick={()=>show({type:'install'})}><Download/>Installer Arwetowa</button></>}
  {ears==='absent'&&<p className="info">Ce navigateur ne sait pas prévenir. Essaie avec Chrome, Edge, Firefox ou Safari, dans leur dernière version.</p>}
  {ears==='refused'&&<p className="info">{blocked}</p>}
  {ears==='off'&&<button type="button" className="btn primary full" data-help="bell.on" disabled={working||!key} onClick={()=>void start()}><BellRing/>Prévenir cet appareil</button>}
  {ears==='on'&&<><p className="info" role="status">Cet appareil te prévient.</p><button type="button" className="btn outline full" data-help="bell.test" disabled={working} onClick={()=>void attempt()}><Send/>Envoyer un essai</button><button type="button" className="btn outline full" data-help="bell.off" disabled={working} onClick={()=>void stop()}><BellOff/>Ne plus prévenir cet appareil</button></>}
  <Notice message={info}/>
  <section data-help="bell.list"><h3>Ce qui te prévient</h3><ul>{rings.map(line=><li key={line}>{line}</li>)}</ul></section>
  <small>Le nom d’un client n’est jamais écrit&nbsp;: quelqu’un d’autre peut voir ton écran.</small></div></Sheet>
}
