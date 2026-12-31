'use client';
import {useCallback,useState} from 'react';
import {attached,left,type Doc} from './papers';
import {PDFButtons} from './paper';
import {enclose,type Piece} from './pieces';
import {useModules,useWork} from './ui';

const listed=(names:string[])=>names.map(n=>'«\u00a0'+n+'\u00a0»').join(', ');
// Les boutons d'un PDF, avec ses pièces jointes. « content » : ce dont le document est fait. Tant qu'il ne change pas, le PDF n'est pas refait.
type Drawn={name:string;title:string;content:string;draw:(content:string)=>Promise<Uint8Array>;print?:boolean};
export function EnclosedPDF({only=()=>true,...drawn}:Drawn&{only?:(d:Doc)=>boolean}){
 const {rows,day,photos,show}=useWork(),has=useModules(),open=!!photos&&has('papers'),[lost,tell]=useState<string[]>([]);
 const docs=open?attached(rows,day).filter(only):[],missing=open?left(rows,day).filter(only):[],joined=docs.filter(d=>!lost.includes(d.label));
 return <><Made {...drawn} pieces={JSON.stringify(docs.map(({id,label,type,hash}):Piece=>({id,label,type,hash})))} tell={tell}/>
  {joined.length>0&&<p className="hint not-paper" data-help="papers.joined">{'Joint à ce PDF\u00a0: '+listed(joined.map(d=>d.label))+'.'+(drawn.print===false?'':' Pour les imprimer aussi, imprime le PDF.')}</p>}
  {lost.length>0&&<p className="warning not-paper" role="status">{'Pas joint, faute de réseau ou parce que le fichier est illisible\u00a0: '+listed(lost)+'.'}</p>}
  {missing.length>0&&<p className="warning not-paper" data-help="papers.left">{'Pas joint\u00a0: '+missing.map(d=>'«\u00a0'+d.label+'\u00a0», '+(d.hash?'périmé':'sans fichier')).join(', ')+'. '}<button type="button" className="link" onClick={()=>show({type:'card',kind:'doc',id:missing[0].id})}>Le mettre à jour</button></p>}</>
}
function Made({name,title,content,draw,print,pieces,tell}:Drawn&{pieces:string;tell:(lost:string[])=>void}){
 const build=useCallback(async()=>{const {bytes,lost}=await enclose(await draw(content),JSON.parse(pieces) as Piece[]);tell(lost);return bytes},[content,pieces,draw,tell]);
 return <PDFButtons name={name} title={title} build={build} print={print}/>
}
