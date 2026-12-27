'use client';
import {useState} from 'react';
import {Check,ChevronDown,Download} from 'lucide-react';
import {useInstall,type Device,type Install} from './device';

const chrome='Avec Chrome : ouvre le menu ⋮ en haut à droite, puis « Caster, enregistrer et partager » et « Installer la page en tant qu’appli ».';
// Noms des menus relevés le 24 décembre 2026 dans les aides en français d'Apple, de Google et de Microsoft. Ils changent avec les versions.
const guides:Record<Device,{name:string;steps:string[];other?:string}>={
 ios:{name:'iPhone et iPad',steps:[
  'Ouvre Burodepoche dans Safari.',
  'Touche Partager. Il est parfois rangé dans le menu de la page.',
  'Fais défiler la liste, puis choisis « Sur l’écran d’accueil ». Touche « En voir plus » s’il n’apparaît pas.',
  'Active « Ouvrir comme app web » si ton appareil le propose, puis touche Ajouter.']},
 android:{name:'Android',steps:[
  'Ouvre Burodepoche dans Chrome.',
  'Touche le menu ⋮ à droite de l’adresse, puis « Installer et créer un raccourci ». Sur une version plus ancienne, c’est « Ajouter à l’écran d’accueil ».',
  'Touche « Installer ».']},
 mac:{name:'Mac',other:chrome,steps:[
  'Ouvre Burodepoche dans Safari. Il faut macOS Sonoma ou plus récent.',
  'Dans le menu Fichier, choisis « Ajouter au Dock ».',
  'Clique sur Ajouter.']},
 windows:{name:'Windows',other:chrome,steps:[
  'Ouvre Burodepoche dans Edge.',
  'Clique sur le menu … en haut à droite, puis sur « Autres outils » et « Apps ».',
  'Choisis d’installer ce site en tant qu’application, puis confirme.']}
};
const devices=Object.keys(guides) as Device[];
// Un guillemet ou deux-points ne se retrouve jamais seul au bout d'une ligne.
const tidy=(text:string)=>text.replace(/« | »| :/g,part=>part.replace(' ','\u00a0'));
export function InstallSteps({device,installed,ready,install}:Install&{install:()=>void}){
 const [chosen,choose]=useState<Device|null>(null),shown=chosen??device,{steps,other}=guides[shown],here=shown===device;
 return <div className="install">
  <div className="choices" data-help="install.device" role="group" aria-label="Appareil à équiper">{devices.map(id=><button type="button" key={id} className={id===shown?'selected':''} aria-pressed={id===shown} onClick={()=>choose(id)}>{guides[id].name}</button>)}</div>
  {here&&installed?<p className="info ok"><Check/>Burodepoche est installé sur cet appareil.</p>:<>
   {here&&ready?<button type="button" className="btn primary full" data-help="install.button" onClick={install}><Download/>Installer Burodepoche sur cet appareil</button>:<>
    <ol className="installation" data-help="install.steps">{steps.map(step=><li key={step}>{tidy(step)}</li>)}</ol>
    {other&&<p className="hint">{tidy(other)}</p>}
   </>}
   <p className="hint">Ouvre ensuite Burodepoche avec son icône. Il peut te demander un nouveau code par e-mail.</p>
  </>}
 </div>
}
export function InstallGuide(){return <InstallSteps {...useInstall()}/>}
// À la connexion, pour s'installer avant de demander un code : l'iPhone en redemande un dans l'application installée.
export function InstallFold(){
 if(useInstall().installed)return null;
 return <details className="family install-fold" data-help="install.open"><summary>Installer Burodepoche sur cet appareil<ChevronDown size={18}/></summary><InstallGuide/></details>
}
