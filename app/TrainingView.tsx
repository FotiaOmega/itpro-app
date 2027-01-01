'use client';
import {useEffect,useMemo,useState} from 'react';
import {Assist} from './assist';
import {visible} from './company';
import {Dialogs} from './dialogs';
import {emptyBook} from './invoicing';
import {emptySources} from './agenda';
import {arrange,type Entry} from './model';
import {holdSending} from './session';
import {rightsOf} from './plans';
import {alone} from './scope';
import {Shell} from './Shell';
import {keep,opened,practice,quiet} from './training';
import type {Trade} from './trades';
import {useNewQuote} from './QuotesView';
import {Workspace,useModules,useWork,type Page,type Panel,type View,type Work} from './ui';

// Les vrais écrans, avec un espace inventé. Chaque commande qui aurait un effet réel est remplacée ici, et « holdSending » ferme la porte du réseau.
export function Training({quit}:{quit:()=>void}){
 const {company:{trade},day}=useWork(),has=useModules(),fresh=useNewQuote(),[turn,restart]=useState(0);
 const own=has('estimates')?()=>{quit();fresh()}:undefined;
 return <Exercise key={turn} {...{trade,day,quit,own}} again={()=>restart(n=>n+1)}/>
}
function Exercise({trade,day,quit,own,again}:{trade:Trade;day:string;quit:()=>void;own?:()=>void;again:()=>void}){
 const [{company,client,issuer}]=useState(()=>practice(trade));
 const [entries,setEntries]=useState<Entry[]>([client]),[page,setPage]=useState<Page>('home'),[view,setView]=useState<View|undefined>();
 const [panel,setPanel]=useState<Panel|null>(null),[issue,setIssue]=useState(''),[note,say]=useState(''),[date,selectDate]=useState(day);
 useEffect(()=>holdSending(),[]);
 // L'exercice et le retour à l'espace commencent en haut de la page.
 useEffect(()=>{window.scrollTo(0,0);return ()=>window.scrollTo(0,0)},[]);
 const rows=useMemo(()=>visible(arrange(entries),company),[entries,company]);
 const refuse=()=>say(quiet),nothing=async()=>{refuse();return null};
 function show(next:Panel|null){
  if(next&&!opened.includes(next.type))return refuse();
  say('');setIssue('');setPanel(next);
 }
 const work:Work={
  space:'',company,logos:{},rows,day,date,selectDate,page,view,busy:false,online:true,issue,doubt:'',confirmed:null,
  training:{quit,note},book:{...emptyBook(),issuer},sources:emptySources(),marks:null,closed:null,agreements:[],
  show,getPerson:id=>rows.people.find(p=>p.id===id),msg:()=>{},reload:refuse,replaceSource:refuse,
  go(next,tab){if(!opened.includes(next))return refuse();show(null);setView(tab);setPage(next);window.scrollTo(0,0)},
  async save(row,remove){
   const kept=keep(entries,row,remove);
   if(!kept)refuse();else if('issue' in kept)setIssue(kept.issue);else{setIssue('');setEntries(kept.entries);return kept.row}
   return null;
  },
  saveAll:nothing,keepLogo:nothing,billAction:nothing,payAction:nothing,depositAction:nothing,signOut:async()=>refuse(),
  me:alone,team:[],former:[],keepPrefs:async()=>quiet,rights:rightsOf(null,0),plan:{sub:null,open:false},act:async()=>{refuse();return {problem:quiet}},
  saveCompany:async()=>quiet,closeAccount:async()=>quiet,agree:async()=>quiet,recordBackup:async()=>false,snapshot:()=>Promise.reject(Error())
 };
 return <Workspace.Provider value={work}><Assist scene={{access:'ready',panel,asked:false}} guide="training" own={own} again={again}>
  <Shell/>{panel&&<Dialogs key={panel.type} panel={panel}/>}
 </Assist></Workspace.Provider>
}
