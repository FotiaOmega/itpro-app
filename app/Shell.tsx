'use client';
import {CloudCheck,CloudOff,LockKeyhole,Menu,Plus,RefreshCw,Search} from 'lucide-react';
import {HelpButton} from './assist';
import {firstName} from './company';
import {initials} from './model';
import {NetworkState} from './OfflineView';
import {Screens} from './screens';
import {SharingBar} from './SharingBar';
import {Explorable,HomeButton,Practice,menuFor,useRole,useWork} from './ui';

// Le cadre de l'application : le menu, le titre et la page. L'entraînement montre le même, avec un espace inventé.
export function Shell({refreshing=false}:{refreshing?:boolean}){
 const {company,rows,day,page,go,show,online,reload}=useWork(),{me,can,crew}=useRole(),entries=menuFor(company,me.role),adds=(['visit','person','quote','task','device','expense'] as const).some(k=>can(k)),own=crew&&me.name||company.contact;
 const late=rows.tasks.filter(t=>!t.completed&&t.date<=day).length;
 // Un module désactivé sur un autre appareil ramène à l'accueil.
 const current=entries.find(m=>m.id===page)??entries[0],onHome=current.id==='home';
 return <Explorable className="shell" at="page">
  <aside className="side">
   <HomeButton className="wordmark"/>
   <div className="navgroup">{entries.slice(0,-1).map(({id,icon:Icon,name})=><button key={id} data-help={'page.'+id} aria-label={id==='tasks'&&late>0?name+' '+late+' à faire':name} title={name} className={'navbtn '+(id===current.id?'active':'')} aria-current={id===current.id?'page':undefined} onClick={()=>go(id)}><Icon/>{name}{id==='tasks'&&late>0&&<>{' '}<b className="nav-count">{late}</b></>}</button>)}</div>
   <div className="navbottom">
    <HelpButton className="navbtn"/>
    <button className="navbtn sync" data-help="nav.sync" aria-label={(online?'Synchronisé':'Hors connexion')+', actualiser les données'} title="Actualiser les données" onClick={reload} disabled={refreshing}>{online?<CloudCheck/>:<CloudOff/>}{online?'Synchronisé':'Hors connexion'}<RefreshCw size={15} className={refreshing?'spin':''}/></button>
    {entries.slice(-1).map(({id,icon:Icon,name})=><button key={id} data-help={'page.'+id} aria-label={name} title={name} className={'navbtn '+(id===current.id?'active':'')} onClick={()=>go(id)}><Icon/>{name}</button>)}
    <button className="profile" data-help="nav.profile" onClick={()=>go('settings')}><span className="avatar">{initials(own)}</span><span>{own}<small>{company.name}</small></span></button>
   </div>
  </aside>
  <main><Practice/><SharingBar/><div className="wrap">
    <div className="mobile-top"><HomeButton/>
     <span className={'mode'+(online?'':' off')} data-help="nav.private">{online?<><LockKeyhole size={15}/>Privé</>:<><CloudOff size={16}/>Hors ligne</>}</span>
     <button className="iconbtn" data-help="nav.search" aria-label="Rechercher" onClick={()=>show({type:'search'})}><Search/></button>
     <button className="avatar menu-toggle" data-help="nav.more" aria-label="Plus d’options" onClick={()=>show({type:'more'})}><Menu size={19}/>{late>0&&<i/>}</button>
    </div>
    <div className="headline">
     <div className="grow"><h1>{onHome?'Bonjour '+firstName({contact:own}):current.name}</h1>
     <div className="date">{new Date(day+'T12:00Z').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}</div></div>
     <div className="desktop-actions">
      <button className="iconbtn outline" data-help="nav.search" aria-label="Rechercher" title="Rechercher (Ctrl + K)" onClick={()=>show({type:'search'})}><Search/></button>
      {adds&&<button className="btn primary" data-help="nav.add" onClick={()=>show({type:'new'})}><Plus/>Ajouter</button>}
     </div>
    </div>
    <NetworkState/>
    <Screens key={current.id}/>
  </div></main>
  <nav className="mobile-nav" aria-label="Navigation principale">{entries.slice(0,4).map(({id,icon:Icon,name},i)=><div key={id} className={'slot s'+i}><button data-help={'page.'+id} className={id===current.id?'active':''} onClick={()=>go(id)}><Icon/>{name}</button></div>)}
  {adds&&<button className="float" data-help="nav.add" aria-label="Ajouter" onClick={()=>show({type:'new'})}><Plus size={27}/></button>}
  </nav>
 </Explorable>
}
