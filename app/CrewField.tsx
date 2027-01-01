'use client';
import {awayOn,mateName} from './crew';
import {useRole,useWork} from './ui';

// À qui un travail ou un rappel est confié. Rien ne s'affiche pour un artisan seul, ni pour qui n'a que ses propres travaux.
export function CrewField({who,set,date='',help}:{who:string[];set:(who:string[])=>void;date?:string;help:'job.who'|'task.who'}){
 const {rows,team=[],former=[]}=useWork(),{crew,may}=useRole();
 if(!crew||!may('everything'))return null;
 const away=who.filter(id=>date&&awayOn(rows,id,date)),left=who.filter(id=>!team.some(m=>m.id===id));
 return <fieldset className="crew-field" data-help={help}><legend>Confié à</legend>
  <div className="choices">{[...team,...left.map(id=>({id,name:mateName(id,team,former)}))].map(({id,name})=>{const on=who.includes(id);return <button key={id} type="button" className={on?'selected':''} aria-pressed={on} onClick={()=>set(on?who.filter(w=>w!==id):[...who,id])}>{name||'Sans nom'}</button>})}</div>
  {away.length>0&&<p className="warning">{'Absence ce jour-là\u00a0: '+away.map(id=>mateName(id,team,former)).join(', ')+'.'}</p>}</fieldset>
}
