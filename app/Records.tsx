'use client';
import {useState,type FormEvent,type ReactNode} from 'react';
import {Check,ChevronRight,Handshake,MessageSquareText,Plus,SquarePen,Trash2,type LucideIcon} from 'lucide-react';
import {ClientField,useClient} from './ClientField';
import {centsText,nextField} from './forms';
import {isKind,kindOf,titleOf,type Extra,type KindId,type Row} from './kinds';
import {cards} from './cards';
import {cap,normalized,parseMoney,recordSchema} from './model';
import type {Field} from './shapes';
import {shown} from './values';
import {Avatar,Empty,Long,SearchBox,Sheet,useWork} from './ui';

// Les fiches simples des modules : une ligne, une liste, une fiche et un formulaire, dessinés d'après leur description (« kinds.ts »).
export const icons:Record<KindId,LucideIcon>={deal:Handshake,exchange:MessageSquareText};
const loose=(row:Extra)=>row as unknown as Record<string,unknown>;
export const subOf=(row:Extra)=>kindOf(row.kind).sub?.(row as never)??'';

export function RecordLine({row,end,sub,client=false}:{row:Extra;end?:ReactNode;sub?:ReactNode;client?:boolean}){
 const {show,getPerson}=useWork(),Icon=icons[row.kind],person='clientId' in row&&row.clientId?getPerson(row.clientId)?.name??'Client':'';
 const below=[client&&person,sub??subOf(row)].filter(Boolean);
 return <button className="clientline" data-help="record.line" onClick={()=>show({type:'card',kind:row.kind,id:row.id})}>{client?<Avatar name={person}/>:<span className="tile"><Icon/></span>}
  <span className="grow"><b>{titleOf(row)}</b>{below.length>0&&<small className="clip">{below.map((part,i)=><span key={i}>{i>0&&<em>·</em>}{part}</span>)}</small>}</span>{end!==undefined&&<strong>{end}</strong>}<ChevronRight size={17}/></button>
}
export function NewButton({kind,row,compact=true}:{kind:KindId;row:()=>Extra;compact?:boolean}){
 const {show}=useWork();
 return <button className={'btn '+(compact?'primary compact':'outline full')} data-help={kind+'.new'} onClick={()=>show({type:'record',row:row()})}><Plus/>{cap(kindOf(kind).one)}</button>
}
// Une liste qui se cherche. « none » : ce qu'elle dit quand il n'y a encore rien.
export function RecordList<K extends KindId>({items,none,end,sub,client}:{items:Row<K>[];none:[string,string];end?:(row:Row<K>)=>ReactNode;sub?:(row:Row<K>)=>ReactNode;client?:boolean}){
 const {rows}=useWork(),[q,setQ]=useState('');
 const text=(row:Extra)=>normalized(Object.entries(kindOf(row.kind).fields).map(([name,field])=>shown(field,loose(row)[name],rows)).join(' ')),found=q.trim()?items.filter(row=>text(row as Extra).includes(normalized(q))):items;
 return <>{items.length>5&&<SearchBox value={q} set={setQ}/>}
  <Long items={found}>{row=><RecordLine key={row.id} row={row as Extra} end={end?.(row)} sub={sub?.(row)} client={client}/>}</Long>
  {!found.length&&<Empty title={items.length?'Rien ne correspond':none[0]}>{items.length?'Essaie un seul mot.':none[1]}</Empty>}</>
}
// Les valeurs d'une fiche, une par ligne. Ce qui est vide ne s'affiche pas, ni ce que le titre dit déjà.
export function Values({row,skip=[]}:{row:Extra;skip?:string[]}){
 const {rows}=useWork(),list=Object.entries(kindOf(row.kind).fields).filter(([name,f])=>!f.silent&&name!=='clientId'&&!skip.includes(name)).map(([name,f])=>[f.label.replace(/ \(€\)$/,''),shown(f,loose(row)[name],rows),f.is] as const).filter(([,text])=>text&&text!==titleOf(row));
 return list.length>0&&<dl className="values">{list.map(([label,text,is])=><div key={label} className={is==='long'?'wide':''}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>
}
export function RecordCard({kind,id}:{kind:KindId;id:string}){
 const {rows,show,busy,getPerson}=useWork(),row=(rows.more[kind] as Extra[]).find(r=>r.id===id),Section=cards[kind],{one,fixed}=kindOf(kind);
 if(!row)return <Sheet title="Fiche indisponible"><p>Cette fiche n’existe plus. Actualise les données.</p></Sheet>;
 const person='clientId' in row?getPerson(row.clientId):undefined;
 return <Sheet title={cap(one)}><h2>{titleOf(row)}</h2>
  {person&&<button className="customer clickable" data-help="client.line" onClick={()=>show({type:'contact',id:person.id})}><Avatar name={person.name}/><div className="grow"><b>{person.name}</b><small>{person.phone||person.city}</small></div><ChevronRight size={17}/></button>}
  <Values row={row}/>{Section&&<Section row={row as never}/>}
  <div className="tools split foot">{!fixed&&<button className="btn outline" data-help="record.edit" disabled={busy} onClick={()=>show({type:'record',row})}><SquarePen/>Modifier</button>}
   <button className="btn outline" data-help="entry.remove" disabled={busy} onClick={()=>show({type:'remove',row})}><Trash2/>Supprimer</button></div>
 </Sheet>
}

// Ce qui est tapé reste du texte jusqu'à l'enregistrement : « 12, » n'est pas encore un nombre.
type Typed=Record<string,string|boolean>;
const write=(field:Field,value:unknown)=>field.is==='check'?value===true:field.is==='money'?value?centsText(Number(value)):'':field.is==='number'?value||field.must?String(value).replace('.',','):'':String(value??'');
const read=(field:Field,text:string|boolean)=>typeof text==='boolean'?text:field.is==='money'?text.trim()?parseMoney(text):0:field.is==='number'?text.trim()?Number(text.replace(',','.').replace(/\s/g,'')):0:text;
export function FieldBox({kind,name,field,value,set}:{kind:KindId;name:string;field:Field;value:string|boolean;set:(value:string|boolean)=>void}){
 const {rows}=useWork(),help=kind+'.'+name,{is,label,must,max,min,hint,options,to,unit}=field;
 if(is==='check')return <label className="check" data-help={help}><input type="checkbox" checked={value===true} onChange={e=>set(e.target.checked)}/>{label}</label>;
 const text=String(value),change=(e:{target:{value:string}})=>set(e.target.value),common={required:must,value:text,onChange:change};
 const linked=to==='person'?rows.people.map(p=>[p.id,p.name]):to&&isKind(to)?(rows.more[to] as Extra[]).map(r=>[r.id,titleOf(r)]):[];
 return <label data-help={help}>{label+(unit?' ('+unit+')':'')}
  {options||to?<select {...common}>{to&&<option value="">{must?'Choisis dans la liste':'Aucun'}</option>}{(options?Object.entries(options):linked).map(([id,shownName])=><option key={id} value={id}>{shownName}</option>)}</select>
  :is==='long'?<textarea {...common} maxLength={max} placeholder={hint} rows={3}/>
  :<input {...common} maxLength={['date','time'].includes(is)?undefined:max??12} placeholder={hint} type={({date:'date',time:'time',phone:'tel',mail:'email'} as Record<string,string>)[is]??'text'}
    {...(is==='date'&&{lang:'fr',min:'2000-01-01',max:'2099-12-31'})} {...(['money','number'].includes(is)&&{inputMode:'decimal' as const,title:min!==undefined&&min>0?'Au moins '+min:undefined})}/>}
 </label>
}
export function RecordForm({row,children}:{row:Extra;children?:ReactNode}){
 const {show,save}=useWork(),def=kindOf(row.kind),fields=Object.entries(def.fields).filter(([name,f])=>!f.silent&&name!=='clientId'),owned='clientId' in row&&!!def.fields.clientId.must;
 const [typed,type]=useState<Typed>(()=>Object.fromEntries(fields.map(([name,f])=>[name,write(f,loose(row)[name])]))),[error,warn]=useState('');
 const [person,choose]=useState('clientId' in row?row.clientId:''),client=useClient(person,choose),card=()=>show({type:'card',kind:row.kind,id:row.id});
 async function submit(e:FormEvent){
  e.preventDefault();warn('');
  const next={...row,...('clientId' in row&&{clientId:person}),...Object.fromEntries(fields.map(([name,f])=>[name,read(f,typed[name])]))} as Extra;
  // Un client qui s'écrit sur place n'a pas encore d'identifiant : le reste se vérifie sans lui.
  const checked=recordSchema.safeParse(owned&&!person?{...next,clientId:client.draft.id}:next);
  if(!checked.success){
   const [{path,code,message}]=checked.error.issues,field=def.fields[String(path[0])];
   return warn(code==='custom'&&!path.length?message:field?'Vérifie «\u00a0'+field.label+'\u00a0».':'Vérifie les cases du formulaire.');
  }
  if(await (owned?client.store(next as Extra&{clientId:string}):save(next)))card();
 }
 const pairs:[string,Field][][]=[];
 for(const one of fields){const last=pairs.at(-1);if(one[1].half&&last?.length===1&&last[0][1].half)last.push(one);else pairs.push([one])}
 return <Sheet title={row.rev?'Modifier '+def.the:(def.e?'Nouvelle ':/^[aeéiouyh]/i.test(def.one)?'Nouvel ':'Nouveau ')+def.one} back={row.rev?card:undefined}>
  <form className="form" onSubmit={submit} onKeyDown={nextField}>
   {owned&&<ClientField client={client}/>}
   {pairs.map(pair=>{const boxes=pair.map(([name,field])=><FieldBox key={name} kind={row.kind} name={name} field={field} value={typed[name]} set={value=>{type(old=>({...old,[name]:value}));warn('')}}/>);return pair.length>1?<div className="pair" key={pair[0][0]}>{boxes}</div>:boxes})}
   {children}{error&&<p className="errorblock" role="alert">{error}</p>}<Save/>
  </form></Sheet>
}
function Save(){
 const {busy}=useWork();
 return <div className="tools footer"><button type="submit" className="btn primary grow" data-help="record.save" disabled={busy}><Check/>Enregistrer</button></div>
}
