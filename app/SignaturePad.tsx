'use client';
import {useRef,type Dispatch,type PointerEvent,type SetStateAction} from 'react';
import {PenLine,Undo2} from 'lucide-react';

// La case où l'on signe du doigt, dans l'application comme dans l'espace client. « words » : ses mots, quand c'est le client qui les lit dans une autre langue.
export function SignaturePad({label,ink,draw,help='agree.sign',words=['Effacer','Signer au doigt','Zone de signature']}:{label:string;ink:string;draw:Dispatch<SetStateAction<string>>;help?:string;words?:[string,string,string]}){
 const writing=useRef<number|null>(null);
 const point=(e:PointerEvent<SVGSVGElement>)=>{
  const rect=e.currentTarget.getBoundingClientRect();
  const x=Math.max(0,Math.min(500,Math.round(500*(e.clientX-rect.x)/rect.width)));
  const y=Math.max(0,Math.min(170,Math.round(170*(e.clientY-rect.y)/rect.height)));
  return x+','+y
 };
 const stop=(e:PointerEvent<SVGSVGElement>)=>{if(e.pointerId===writing.current)writing.current=null};
 return <><div className="siglabel">{label}<button className="link" type="button" data-help="agree.clear" onClick={()=>draw('')}><Undo2 size={16}/>{words[0]}</button></div>
 <div className="pad-sign paper" data-help={help}>{!ink&&<span><PenLine size={19}/>{words[1]}</span>}
 <svg viewBox="0 0 500 170" preserveAspectRatio="none" aria-label={words[2]}
 onPointerDown={e=>{
  if(writing.current!==null||ink.length>=21900)return;
  e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
  writing.current=e.pointerId;const xy=point(e);draw(s=>s+'M'+xy)
 }}
 onPointerMove={e=>{
  if(writing.current!==e.pointerId)return;
  const xy=point(e);
  draw(s=>s.length>=21900||s.endsWith('L'+xy)||s.endsWith('M'+xy)?s:s+'L'+xy)
 }}
 onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>
 <path d={ink||undefined} fill="none" stroke="#132551" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/></svg></div></>
}
