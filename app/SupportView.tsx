'use client';
import {useState} from 'react';
import {Copy,Mail} from 'lucide-react';
import {useInstall} from './device';
import {supportMail,urgentFor} from './support';
import {Notice,Sheet,useWork,type Message} from './ui';

// Écrire à l'éditeur, depuis sa propre messagerie. « about » : l'écran où l'artisan était quand il a demandé de l'aide.
export function SupportSheet({about='',start=''}:{about?:string;start?:string}){
 const {company,plan:{sub,open},rights}=useWork(),{device,installed}=useInstall(),[text,write]=useState(start),[info,tell]=useState<Message|null>(null);
 const first=urgentFor({open,rights}),{to,subject,body,facts}=supportMail({text,first,firm:company.name,plan:open&&sub?sub.plan:null,screen:about,device,installed}),empty=!text.trim();
 async function copy(){try{await navigator.clipboard.writeText(subject+'\n\n'+body);tell({text:'Message copié. Colle-le dans un e-mail à '+to+'.'})}catch{tell({text:'Copie indisponible. Sélectionne le texte pour le copier.',error:true})}}
 return <Sheet title="Écrire à l’assistance"><div className="form" data-draft="">
  <p className="hint">{'Dis ce que tu voulais faire, et ce qui s’affiche. N’écris ni le nom d’un client, ni un code, ni un mot de passe.'+(first?' Avec ta formule, ton message passe avant les autres.':'')}</p>
  <label data-help="reach.text">Ta question ou ton problème<textarea rows={6} maxLength={2000} value={text} placeholder="Ex. Le PDF de mon devis reste blanc" onChange={e=>{write(e.target.value);tell(null)}}/></label>
  <section data-help="reach.facts"><h3>Ajouté à ton message</h3><dl className="values">{facts.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl></section>
  {empty?<button type="button" className="btn primary full" data-help="reach.mail" disabled><Mail/>Ouvrir ma messagerie</button>
   :<a className="btn primary full" data-help="reach.mail" href={'mailto:'+to+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body)}><Mail/>Ouvrir ma messagerie</a>}
  <button type="button" className="btn outline full" data-help="reach.copy" disabled={empty} onClick={()=>void copy()}><Copy/>Copier le message</button>
  <Notice message={info}/>
  <small>{'Le message part de ta messagerie, vers '+to+'. La réponse arrive dans ta boîte.'}</small></div></Sheet>
}
