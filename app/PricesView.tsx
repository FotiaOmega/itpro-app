'use client';
import {useEffect,useState} from 'react';
import {ChevronRight,Scale} from 'lucide-react';
import {euros} from './model';
import {crowd,dearer,notable,zoneName,type Seen} from './prices';
import {Sheet,useRole,useWork} from './ui';

// La comparaison des prix d'achat. Participer est un choix, qui se reprend : rien de ce que l'entreprise a donné ne reste derrière elle.
type Answer={joined:boolean;list:Seen[]};
export function CompareSheet({first}:{first?:Answer}){
 const {company,rows,day,act,saveCompany,show,busy}=useWork(),{may}=useRole(),[seen,see]=useState(first),[problem,warn]=useState('');
 useEffect(()=>{if(first||!company.compare)return;let here=true;void act<Answer>('/api/outside',{do:'prix'},'list').then(({data,problem})=>{if(!here)return;if(data)see(data);warn(problem)});return ()=>{here=false}},[act,first,company.compare]);
 const choose=async(compare:boolean)=>{const problem=await saveCompany({...company,compare},compare?'Ton entreprise participe':'Ton entreprise ne participe plus');warn(problem);if(!problem&&!compare)see(undefined)},high=seen?dearer(rows,seen.list,day):[];
 return <Sheet title="Comparer mes prix d’achat"><p className="hint">{'Une fois par mois, Arwetowa calcule le prix habituel de chaque article avec les entreprises qui participent. Un prix ne paraît qu’à partir de '+crowd+' entreprises, arrondi, et sans dire qui elles sont.'}</p>
  {!company.compare?<><p className="info">Pour voir ces prix, il faut participer. Les tiens entrent dans le calcul sans ton nom, puis sont oubliés. Tu peux arrêter quand tu veux.</p>{may('profile')?<button type="button" className="btn primary full" data-help="prices.join" disabled={busy} onClick={()=>void choose(true)}><Scale/>Participer</button>:<p className="muted">L’administrateur de ton entreprise peut l’accepter.</p>}</>
   :<>{seen&&(high.length?<section className="subsection" data-help="prices.list"><h3>{high.length>1?high.length+' articles payés plus cher que d’habitude':'Un article payé plus cher que d’habitude'}</h3>
      {high.map(({item,mine,usual,percent,zone})=><button type="button" className="customer clickable" data-help="record.line" key={item.id} onClick={()=>show({type:'card',kind:'item',id:item.id})}><div className="grow"><b>{item.label}</b><small>{'Tu le paies '+euros(mine)+'. D’habitude, autour de '+euros(usual)+' '+zoneName(zone)+'.'}</small></div><b className="alert-text">{'+'+percent+'\u00a0%'}</b><ChevronRight/></button>)}</section>
     :<p className="info" role="status">{seen.list.length?(seen.list.length>1?seen.list.length+' de tes articles ont un prix habituel, et aucun':'Un de tes articles a un prix habituel, et il')+' n’est payé au moins '+notable+'\u00a0% plus cher.':'Pas encore de prix à comparer. Il faut qu’au moins '+crowd+' entreprises achètent le même article, avec son code-barres ou sa référence.'}</p>)}
    {may('profile')&&<button type="button" className="link minor full" data-help="prices.leave" disabled={busy} onClick={()=>void choose(false)}>Ne plus participer</button>}</>}
  {problem&&<p className="errorblock" role="alert">{problem}</p>}</Sheet>
}
