'use client';
import {useCallback,useState} from 'react';
import {FolderDown} from 'lucide-react';
import {siteOf} from './activity';
import {newRow} from './kinds';
import type {Person,Visit} from './model';
import {PDFButtons} from './paper';
import {useFiling} from './PapersView';
import {albumOf} from './photos';
import {ownerOf} from './seller';
import {readPhoto} from './session';
import {Notice,useIssuer,useLock,useLogo,useModules,useRole,useWork,type Message} from './ui';
import {coverUntil} from './warranty';
import {jobFor,placeName} from './words';

// Le compte rendu en PDF : il se fait tout seul d'après la fiche, avec ou sans les photos, puis se range avec les documents du client.
export function ReportFile({v,p,pictures}:{v:Visit;p:Person;pictures:boolean}){
 const {company,photos,rows,busy,msg,show}=useWork(),has=useModules(),lock=useLock('papers'),{can,on}=useRole(),issuer=useIssuer(),logo=useLogo(company.logo),filing=useFiling(),[lost,tell]=useState<string[]>([]),[info,say]=useState<Message|null>(null),[working,wait]=useState(false);
 const job=jobFor(company.trade),list=pictures?albumOf(photos?.list??[],v.id).flatMap(a=>a.list):[],name=job.report.replace(/[’ ]/g,'-')+'-'+v.date,label=(job.report+', '+v.label).slice(0,120);
 // Chez un syndic ou une mairie, celui qui signe sur place n'est pas le client, et le lieu n'est pas son adresse.
 const home=[p.street,p.city].filter(Boolean),site=siteOf(v,rows.quotes,p),place=v.place==='workshop'?job.onPaper:site.length&&site.join()!==home.join()?site.join(', '):placeName(v.place,company.trade);
 // Le PDF n'est refait que si son contenu change, pas à chaque actualisation des fiches.
 const content=JSON.stringify([v,{...ownerOf(company,issuer),logo},{name:p.plan==='Professionnel'?p.name:v.signer||p.name,lines:v.place==='remote'?[]:home},place,coverUntil(v,company.cover),list,company.trade]);
 const build=useCallback(async()=>{
  const [v,owner,client,place,cover,list,trade]=JSON.parse(content),shots=[],away:string[]=[];
  for(const one of list)try{shots.push({...one,bytes:await readPhoto(one.id)})}catch{away.push('une photo')}
  const made=await (await import('./reportPdf')).makeReportPDF({v,owner:{...owner,logo:owner.logo||undefined},client,job:jobFor(trade),place,cover,shots});
  tell([...away,...made.lost]);return made.bytes;
 },[content]);
 const kept=rows.more.doc.some(d=>d.visitId===v.id&&d.cat==='rapport');
 async function keep(){
  wait(true);say(null);
  try{
   const file=new File([new Uint8Array(await build())],name+'.pdf',{type:'application/pdf'}),{row,problem}=await filing(newRow('doc',{label,cat:'rapport',clientId:v.clientId,visitId:v.id,shown:on('portal')}),file);
   if(problem)say({text:problem,error:true});else if(row){msg('Rapport rangé avec ses documents');show({type:'card',kind:'doc',id:row.id})}
  }catch{say({text:'Le PDF n’a pas pu être fait. Vérifie ta connexion, puis recommence.',error:true})}
  wait(false);
 }
 return <><PDFButtons name={name} title={label} build={build} print={false}/>
  {lost.length>0&&<p className="warning not-paper" role="status">{'Il manque au PDF\u00a0: '+lost.join(', ')+'.'}</p>}
  {photos&&has('papers')&&!lock&&can('doc')&&<button type="button" className="btn outline full not-paper" data-help="report.keep" disabled={working||busy} onClick={()=>void keep()}><FolderDown/>{working?'Rangement…':kept?'Ranger la nouvelle version':'Ranger dans ses documents'}</button>}
  {on('portal')&&photos&&has('papers')&&<p className="hint not-paper">Une fois rangé, ton client le lit dans son espace.</p>}<Notice message={info}/></>
}
