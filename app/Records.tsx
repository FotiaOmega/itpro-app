'use client';
import {useState,type FormEvent,type ReactNode} from 'react';
import {Building2,CreditCard,Landmark,ArrowLeftRight,Check,ChevronRight,ClipboardList,ClipboardCheck,ClipboardPen,Handshake,LifeBuoy,MapPinned,MessageSquareText,Package,Plus,ShoppingCart,SquarePen,Store as Shop,Trash2,Truck,type LucideIcon,Drill,ShieldAlert,Car,Fuel,Timer,FileSignature,Repeat,CalendarOff,MessageSquare,MailQuestion,HardHat,MessageSquareQuote,UsersRound,ArrowRightLeft,FileText,Gavel,ListChecks,NotebookPen,Ruler,Scale} from 'lucide-react';
import {ClientField,useClient} from './ClientField';
import {centsText,nextField} from './forms';
import {erasable,isKind,kindOf,newRow,subOf,titleOf,type Extra,type KindId,type Row} from './kinds';
import {cards} from './cards';
import {cap,normalized,parseMoney,recordSchema,shortDate} from './model';
import type {Field,Item} from './shapes';
import {shown} from './values';
import {Avatar,Empty,Long,SearchBox,Sheet,useModules,useRole,useWork,useWords} from './ui';

// Les fiches simples des modules : une ligne, une liste, une fiche et un formulaire, dessinés d'après leur description (« kinds.ts »).
export const icons:Record<KindId,LucideIcon>={deal:Handshake,estate:Building2,filing:Landmark,exchange:MessageSquareText,supplier:Shop,spot:MapPinned,item:Package,move:ArrowLeftRight,order:ShoppingCart,kit:ClipboardList,load:Truck,tool:Drill,theft:ShieldAlert,vehicle:Car,drive:Fuel,stint:Timer,contract:FileSignature,charge:Repeat,leave:CalendarOff,post:MessageSquare,ask:MailQuestion,feed:HardHat,review:MessageSquareQuote,mate:UsersRound,relay:ArrowRightLeft,doc:FileText,counsel:Gavel,dispute:Scale,errand:ClipboardPen,intake:ClipboardCheck,ticket:LifeBuoy,online:CreditCard,template:NotebookPen,precheck:ListChecks,fixing:Ruler};
const loose=(row:Extra)=>row as unknown as Record<string,unknown>;

export function RecordLine({row,end,sub,client=false}:{row:Extra;end?:ReactNode;sub?:ReactNode;client?:boolean}){
 const {show,getPerson}=useWork(),Icon=icons[row.kind],person='clientId' in row&&row.clientId?getPerson(row.clientId)?.name??'Client':'';
 const below=[client&&person,sub??subOf(row)].filter(Boolean);
 return <button className="clientline" data-help="record.line" onClick={()=>show({type:'card',kind:row.kind,id:row.id})}>{client?<Avatar name={person}/>:<span className="tile"><Icon/></span>}
  <span className="grow"><b>{titleOf(row)}</b>{below.length>0&&<small className="clip">{below.map((part,i)=><span key={i}>{i>0&&<em>·</em>}{part}</span>)}</small>}</span>{end!==undefined&&<strong>{end}</strong>}<ChevronRight size={17}/></button>
}
// « second » : la page a déjà son bouton principal.
export function NewButton({kind,row,compact=true,second=false}:{kind:KindId;row:()=>Extra;compact?:boolean;second?:boolean}){
 const {show}=useWork(),{can}=useRole();
 return can(kind)&&<button className={'btn '+(!compact?'outline full':second?'outline compact':'primary compact')} data-help={kind+'.new'} onClick={()=>show({type:'record',row:row()})}><Plus/>{cap(kindOf(kind).one)}</button>
}
// Une liste qui se cherche. « none » : ce qu'elle dit quand il n'y a encore rien.
export function RecordList<K extends KindId>({items,none,end,sub,client}:{items:Row<K>[];none:[string,string];end?:(row:Row<K>)=>ReactNode;sub?:(row:Row<K>)=>ReactNode;client?:boolean}){
 const {rows}=useWork(),[q,setQ]=useState('');
 const text=(row:Extra)=>normalized(Object.entries(kindOf(row.kind).fields).map(([name,field])=>shown(field,loose(row)[name],rows)).join(' ')),found=q.trim()?items.filter(row=>text(row as Extra).includes(normalized(q))):items;
 return <>{items.length>5&&<SearchBox value={q} set={setQ}/>}
  <Long items={found}>{row=><RecordLine key={row.id} row={row as Extra} end={end?.(row)} sub={sub?.(row)} client={client}/>}</Long>
  {!found.length&&<Empty title={items.length?'Rien ne correspond':none[0]}>{items.length?'Essaie un seul mot.':none[1]}</Empty>}</>
}
// Les valeurs d'une fiche, une par ligne. Ce qui est vide ne s'affiche pas, comme un choix resté à « Pas demandé », ni ce que le titre dit déjà. Une fiche suivie a sa propre ligne, plus bas.
export function Values({row,skip=[]}:{row:Extra;skip?:string[]}){
 const {rows}=useWork(),list=Object.entries(kindOf(row.kind).fields).filter(([name,f])=>!f.silent&&!f.drawn&&name!=='clientId'&&f.to!=='device'&&loose(row)[name]!==''&&!skip.includes(name)).map(([name,f])=>[f.label.replace(/ \(€\)$/,''),shown(f,loose(row)[name],rows),f.is] as const).filter(([,text])=>text&&text!==titleOf(row));
 return list.length>0&&<dl className="values">{list.map(([label,text,is])=><div key={label} className={is==='long'||is==='lines'?'wide':''}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>
}
// Toutes les fiches d'un genre : les fournisseurs, les lieux, les véhicules.
export function KindSheet({kind}:{kind:KindId}){
 // Ce qui vient d'un client ne s'ajoute pas ici, et sa ligne porte son nom.
 const {rows}=useWork(),{many,one,e,settles}=kindOf(kind);
 return <Sheet title={cap(many)}><div className="section-title"><h2>{(rows.more[kind] as Extra[]).length+' '+(rows.more[kind].length>1?many:one)}</h2>{!settles&&<NewButton kind={kind} row={()=>newRow(kind) as Extra}/>}</div>
  <RecordList items={rows.more[kind] as Row<KindId>[]} client={!!settles} sub={settles?row=>titleOf(row as Extra):undefined} none={[(e?'Aucune ':'Aucun ')+one,settles?'Rien n’est arrivé pour l’instant.':'Ajoute la première fiche avec le bouton du haut.']}/></Sheet>
}
export function RecordCard({kind,id}:{kind:KindId;id:string}){
 const {rows,show,busy,getPerson}=useWork(),{can,may}=useRole(),row=(rows.more[kind] as Extra[]).find(r=>r.id===id),Section=cards[kind],{one,fixed,settles}=kindOf(kind);
 if(!row)return <Sheet title="Fiche indisponible"><p>Cette fiche n’existe plus. Actualise les données.</p></Sheet>;
 const person='clientId' in row?getPerson(row.clientId):undefined;
 return <Sheet title={cap(one)}><h2>{titleOf(row)}</h2>
  {person&&<button className="customer clickable" data-help="client.line" onClick={()=>show({type:'contact',id:person.id})}><Avatar name={person.name}/><div className="grow"><b>{person.name}</b><small>{person.phone||person.city}</small></div><ChevronRight size={17}/></button>}
  <Values row={row}/>{Section&&<Section row={row as never}/>}
  <div className="tools split foot">{!fixed&&!settles&&can(kind)&&!locked(row,may('everything'))&&<button className="btn outline" data-help="record.edit" disabled={busy} onClick={()=>show({type:'record',row})}><SquarePen/>Modifier</button>}
   {can(kind,true)&&erasable(row)&&<button className="btn outline" data-help="entry.remove" disabled={busy} onClick={()=>show({type:'remove',row})}><Trash2/>Supprimer</button>}</div>
 </Sheet>
}
// Une absence déjà accordée ne se rallonge pas toute seule : le bureau la corrige.
const locked=(row:Extra,office:boolean)=>row.kind==='leave'&&!office&&row.state!=='demande';

// Ce qui est tapé reste du texte jusqu'à l'enregistrement : « 12, » n'est pas encore un nombre.
type TypedLine={item:string;label:string;qty:string;price:string};
type Value=string|boolean|TypedLine[];
type Typed=Record<string,Value>;
const decimal=(n:number)=>String(n).replace('.',',');
const blank=():TypedLine=>({item:'',label:'',qty:'1',price:''});
const writeLines=(list:Item[]):TypedLine[]=>list.length?list.map(l=>({item:l.item,label:l.label,qty:decimal(l.qty),price:l.price?centsText(l.price):''})):[blank()];
// Une ligne vide ne compte pas. « got » suit sa ligne : une commande déjà reçue en partie ne l'oublie pas.
const readLines=(list:TypedLine[],old:Item[])=>list.filter(l=>l.label.trim()).map(l=>{const got=old.find(o=>o.item===l.item&&o.label===l.label)?.got;return {item:l.item,label:l.label.trim(),qty:toNumber(l.qty),price:l.price.trim()?parseMoney(l.price):0,...(got!==undefined&&{got})}});
const toNumber=(text:string)=>text.trim()?Number(text.replace(',','.').replace(/\s/g,'')):0;
const write=(field:Field,value:unknown):Value=>field.is==='lines'?writeLines(value as Item[]):field.is==='check'?value===true:field.is==='money'?value?centsText(Number(value)):'':field.is==='number'?value||field.must?String(value).replace('.',','):'':String(value??'');
const read=(field:Field,text:Value,old:unknown)=>Array.isArray(text)?readLines(text,old as Item[]):typeof text==='boolean'?text:field.is==='money'?text.trim()?parseMoney(text):0:field.is==='number'?toNumber(text):text;
// « client » : une fiche suivie se choisit parmi celles de ce client, avec le mot du métier.
export function FieldBox({kind,name,field,value,set,client}:{kind:KindId;name:string;field:Field;value:Value;set:(value:Value)=>void;client?:string}){
 const {rows}=useWork(),words=useWords(),help=kind+'.'+name,{is,label,must,max,min,hint,options,to,unit}=field;
 if(is==='check')return <label className="check" data-help={help}><input type="checkbox" checked={value===true} onChange={e=>set(e.target.checked)}/>{label}</label>;
 if(Array.isArray(value))return <LinesBox help={help} label={label} priced={!!field.priced} list={value} set={set}/>;
 const text=String(value),change=(e:{target:{value:string}})=>set(e.target.value),common={required:must,value:text,onChange:change};
 const linked=to==='person'?rows.people.map(p=>[p.id,p.name]):to==='visit'?rows.visits.filter(v=>v.state!=='annule'&&v.state!=='devis').slice(-60).reverse().map(v=>[v.id,shortDate(v.date)+' · '+v.label]):to==='device'?rows.devices.filter(d=>d.clientId===client).map(d=>[d.id,[d.label,d.serial].filter(Boolean).join(' · ')]):to&&isKind(to)?(rows.more[to] as Extra[]).map(r=>[r.id,titleOf(r)]):[];
 return <label data-help={help}>{to==='device'?words.name:label+(unit?' ('+unit+')':'')}
  {options||to?<select {...common}>{to&&<option value="">{must?'Choisis dans la liste':'Aucun'}</option>}{(options?Object.entries(options):linked).map(([id,shownName])=><option key={id} value={id}>{shownName}</option>)}</select>
  :is==='long'?<textarea {...common} maxLength={max} placeholder={hint} rows={3}/>
  :<input {...common} maxLength={['date','time'].includes(is)?undefined:max??12} placeholder={hint} type={({date:'date',time:'time',phone:'tel',mail:'email'} as Record<string,string>)[is]??'text'}
    {...(is==='date'&&{lang:'fr',min:'2000-01-01',max:'2099-12-31'})} {...(['money','number'].includes(is)&&{inputMode:'decimal' as const,title:min!==undefined&&min>0?'Au moins '+min:undefined})}/>}
 </label>
}
// Les lignes d'une commande ou d'une liste de matériel : un article du stock, ou un nom écrit à la main.
function LinesBox({help,label,priced,list,set}:{help:string;label:string;priced:boolean;list:TypedLine[];set:(list:TypedLine[])=>void}){
 const {rows}=useWork(),stock=rows.more.item,edit=(i:number,patch:Partial<TypedLine>)=>set(list.map((l,n)=>n===i?{...l,...patch}:l));
 return <fieldset className="lines" data-help={help}><legend>{label}</legend>{list.map((l,i)=><div className="line" key={i}>
  {stock.length>0&&<label>Article<select value={l.item} onChange={e=>{const one=stock.find(s=>s.id===e.target.value);edit(i,one?{item:one.id,label:one.label,...(priced&&{price:one.buy?centsText(one.buy):''})}:{item:'',label:''})}}><option value="">Autre, à écrire</option>{stock.map(s=><option key={s.id} value={s.id}>{s.label+(s.ref?' · '+s.ref:'')}</option>)}</select></label>}
  {!l.item&&<label>Nom<input value={l.label} maxLength={160} onChange={e=>edit(i,{label:e.target.value})}/></label>}
  <div className="line-end"><label>Quantité<input inputMode="decimal" maxLength={9} value={l.qty} onChange={e=>edit(i,{qty:e.target.value})}/></label>
   {priced&&<label>Prix unitaire (€)<input inputMode="decimal" maxLength={12} value={l.price} onChange={e=>edit(i,{price:e.target.value})}/></label>}
   {list.length>1&&<button type="button" className="iconbtn danger" data-help="record.drop" aria-label={'Enlever la ligne '+(i+1)} onClick={()=>set(list.filter((_,n)=>n!==i))}><Trash2/></button>}</div></div>)}
  {list.length<60&&<button type="button" className="btn outline" data-help="record.more" onClick={()=>set([...list,blank()])}><Plus/>Ajouter une ligne</button>}</fieldset>
}
export function RecordForm({row,children}:{row:Extra;children?:ReactNode}){
 // Un prix d'achat ne se demande pas à qui ne le voit pas : le serveur garde celui qui y est.
 const {show,save,rows}=useWork(),{may}=useRole(),has=useModules(),def=kindOf(row.kind),fields=Object.entries(def.fields).filter(([name,f])=>!f.silent&&name!=='clientId'&&(!f.secret||may('books'))&&(!f.later||row.rev>0)),owned='clientId' in row&&!!def.fields.clientId.must&&!def.fields.clientId.silent;
 const [typed,type]=useState<Typed>(()=>Object.fromEntries(fields.map(([name,f])=>[name,write(f,loose(row)[name])]))),[error,warn]=useState('');
 const [person,choose]=useState('clientId' in row?row.clientId:''),client=useClient(person,choose),card=()=>show({type:'card',kind:row.kind,id:row.id}),things=has('devices')?rows.devices.filter(d=>d.clientId===person):[];
 async function submit(e:FormEvent){
  e.preventDefault();warn('');
  // Le client a changé : la fiche choisie est restée chez l'autre, elle s'enlève.
  const next={...row,...('clientId' in row&&{clientId:person}),...Object.fromEntries(fields.map(([name,f])=>[name,f.to==='device'&&!things.some(d=>d.id===typed[name])?'':read(f,typed[name],loose(row)[name])]))} as Extra;
  // Un client qui s'écrit sur place n'a pas encore d'identifiant : le reste se vérifie sans lui.
  const checked=recordSchema.safeParse(owned&&!person?{...next,clientId:client.draft.id}:next);
  if(!checked.success){
   const [{path,code,message}]=checked.error.issues,field=def.fields[String(path[0])];
   return warn(code==='custom'&&!path.length?message:field?'Vérifie «\u00a0'+field.label+'\u00a0».':'Vérifie les cases du formulaire.');
  }
  if(await (owned?client.store(next as Extra&{clientId:string}):save(next)))card();
 }
 const pairs:[string,Field][][]=[];
 for(const one of fields.filter(([,f])=>f.to!=='device'||things.length)){const last=pairs.at(-1);if(one[1].half&&last?.length===1&&last[0][1].half)last.push(one);else pairs.push([one])}
 return <Sheet title={row.rev?'Modifier '+def.the:(def.e?'Nouvelle ':/^[aeéiouyh]/i.test(def.one)?'Nouvel ':'Nouveau ')+def.one} back={row.rev?card:undefined}>
  <form className="form" onSubmit={submit} onKeyDown={nextField}>
   {owned&&<ClientField client={client}/>}
   {pairs.map(pair=>{const boxes=pair.map(([name,field])=><FieldBox key={name} kind={row.kind} name={name} field={field} client={person} value={typed[name]} set={value=>{type(old=>({...old,[name]:value}));warn('')}}/>);return pair.length>1?<div className="pair" key={pair[0][0]}>{boxes}</div>:boxes})}
   {children}{error&&<p className="errorblock" role="alert">{error}</p>}<Save/>
  </form></Sheet>
}
function Save(){
 const {busy}=useWork();
 return <div className="tools footer"><button type="submit" className="btn primary grow" data-help="record.save" disabled={busy}><Check/>Enregistrer</button></div>
}
