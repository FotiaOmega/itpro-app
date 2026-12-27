'use client';
import {useState} from 'react';
import {ClipboardList,ListChecks,Pin,Plus,Ruler,ShieldCheck,Sparkles,Settings2,X} from 'lucide-react';
import {PlaceOptions,Sheet,useJob,useWork} from './ui';
import {type Visit,pretty,readable} from './model';
import {visitFor} from './company';
import {placeName} from './words';
import {PrintButton} from './PrintButton';
import {MenuIdeas,PinnedAction} from './AddActions';
import {LocalPhoto,SpacingView} from './SpacingView';
import {applies,asText,defineRule,emptyKit,fieldsFrom,ideas,kitSchema,review,ruleSchema,toolSchema,
 type Field,type Kit,type Rule,type Tool} from './toolkit';

type Mode={page:'list'|'ideas'|'spacing'}|{page:'run',tool:Tool}|{page:'edit',tool?:Tool,index?:number}|{page:'rule',rule?:Rule,index?:number};
export type SaveKit=(next:Kit)=>Promise<boolean>;
const titles={list:'Mes outils',ideas:'Mes habitudes',edit:'Créer mon outil',run:'Utiliser mon outil',rule:'Éviter un oubli',spacing:'Pièce à retrouver'};

export function KitBar(){
 const {company,show}=useWork();
 return <div className="kitbar">
  <button className="btn outline" onClick={()=>show({type:'kit'})}><ClipboardList/>Mes outils</button>
  {company.kit?.tools.slice(0,2).map((tool,i)=><button className="btn outline" key={i} onClick={()=>show({type:'kit',run:i})}>{tool.title}</button>)}
  <PinnedAction/>
 </div>
}

export function Checks({visit}:{visit:Visit}){
 const {company}=useWork();
 const checks=company.kit?.rules.filter(r=>applies(r,visit));
 if(!checks?.length||!['plan','actif'].includes(visit.state))return null;
 return <div className="kit-checks" role="status"><b>À vérifier</b>{checks.map((r,i)=><div key={i}>{r.message}</div>)}</div>
}

export function Workshop({run}:{run?:number}){
 const {company,busy,saveCompany}=useWork(),kit=company.kit??emptyKit();
 const start=run===undefined?undefined:kit.tools[run];
 const [mode,set]=useState<Mode>(start?{page:'run',tool:start}:{page:'list'});
 const [error,warn]=useState(''),[remove,ask]=useState('');
 function go(to:Mode){warn('');ask('');set(to)}
 const home=()=>go({page:'list'});
 const store:SaveKit=async next=>{
  const checked=kitSchema.safeParse(next);
  if(!checked.success){warn('Vérifie les champs et le nombre de modèles, de règles et de pièces.');return false}
  const message=await saveCompany({...company,kit:checked.data},'Mes outils enregistrés');
  warn(message);
  return !message;
 };
 const save:SaveKit=async next=>{if(!await store(next))return false;home();return true};
 function item(key:'tools'|'rules',index:number,name:string,open:Mode,edit:Mode){
  const id=key+index;
  return <div className="kit-item" key={id}>
   <button className="kit-open" disabled={busy} onClick={()=>go(open)}>{name}</button>
   {key==='tools'&&index>=2&&<button className="iconbtn" aria-label={'Placer sur l’accueil '+name} disabled={busy} onClick={()=>save({...kit,tools:[kit.tools[index],...kit.tools.filter((_,i)=>i!==index)]})}><Pin/></button>}
   {key==='tools'&&<button className="iconbtn" aria-label={'Modifier '+name} disabled={busy} onClick={()=>go(edit)}><Settings2/></button>}
   <button className="iconbtn" aria-label={'Retirer '+name} disabled={busy} onClick={()=>ask(id)}><X/></button>
   {remove===id&&<div className="tools split"><button className="btn outline" disabled={busy} onClick={()=>ask('')}>Garder</button>
    <button className="btn delete" disabled={busy} onClick={()=>save({...kit,[key]:kit[key].filter((_,i)=>i!==index)})}>Confirmer le retrait</button></div>}
  </div>
 }
 const title=mode.page==='run'?mode.tool.title:mode.page==='edit'&&mode.index!==undefined?'Modifier mon outil':titles[mode.page];
 return <Sheet key={mode.page} title={title} back={mode.page==='list'?undefined:home}>
  {mode.page==='list'&&<>
   <div className="actionrows kit-actions">
    <button disabled={busy} onClick={()=>go({page:'edit'})}><span className="tile lightblue"><Plus/></span>Créer un outil à partir d’une phrase</button>
    <button disabled={busy} onClick={()=>go({page:'rule'})}><span className="tile mint"><ShieldCheck/></span>Éviter un oubli</button>
    <button disabled={busy} onClick={()=>go({page:'spacing'})}><span className="tile peach"><Ruler/></span>Retrouver une pièce par ses fixations</button>
    <button disabled={busy} onClick={()=>go({page:'ideas'})}><span className="tile purple"><Sparkles/></span>Proposer des raccourcis</button>
   </div>
   {kit.tools.length>0&&<><h3>Mes modèles</h3><small>Les deux premiers sont aussi sur l’accueil.{kit.tools.length>2?' Utilise la punaise pour y placer un autre modèle.':''}</small>
    {kit.tools.map((tool,index)=>item('tools',index,tool.title,{page:'run',tool},{page:'edit',tool,index}))}</>}
   {kit.rules.length>0&&<><h3>Mes vérifications</h3>
    {kit.rules.map((rule,index)=>{const edit:Mode={page:'rule',rule,index};return item('rules',index,rule.message,edit,edit)})}</>}
  </>}
  {mode.page==='edit'&&<Editor initial={mode.tool} index={mode.index} kit={kit} save={save}/>}
  {mode.page==='run'&&<UseTool tool={mode.tool}/>}
  {mode.page==='ideas'&&<Suggestions kit={kit} save={save} choose={tool=>go({page:'edit',tool})}/>}
  {mode.page==='rule'&&<RuleEditor kit={kit} save={save} initial={mode.rule} index={mode.index}/>}
  {mode.page==='spacing'&&<SpacingView kit={kit} store={store}/>}
  {error&&<p role="alert" className="errorblock">{error}</p>}
 </Sheet>
}

function Editor({initial,index,kit,save}:{initial?:Tool;index?:number;kit:Kit;save:SaveKit}){
 const {busy,company}=useWork();
 const [tool,set]=useState<Tool>(initial??{title:'',fields:[]});
 const [phrase,write]=useState(''),[trying,simulate]=useState(false),[error,warn]=useState('');
 const {fields,title,preset}=tool;
 const update=(i:number,fieldsToSet:Partial<Field>)=>set({...tool,fields:fields.map((f,j)=>i===j?{...f,...fieldsToSet}:f)});
 const valid=toolSchema.safeParse(tool);
 function prepare(){
  const next=fieldsFrom(phrase);
  if(!next.length){warn('Écris un nom de champ par ligne, par exemple « Marque ».');return}
  warn('');set({...tool,fields:next});
 }
 function check(){
  if(!valid.success){warn('Donne un nom au bouton et remplis chaque nom de champ.');return false}
  warn('');return true;
 }
 if(trying)return <div className="stack"><p className="info">Essai de «&nbsp;{title}&nbsp;». Rien ne sera enregistré.</p>
  <UseTool tool={tool} trial/><button className="btn primary" onClick={()=>simulate(false)}>Revenir au modèle</button></div>;
 if(index===undefined&&kit.tools.length>=12)return <p>Tu as déjà douze modèles. Retire un modèle avant d’en créer un autre.</p>;
 return <div className="form kit-form" data-draft="">
  <small>Garde uniquement les noms des champs, sans coordonnées, informations personnelles ou mots de passe.</small>
  {!fields.length&&<>
   <label>Que veux-tu noter&nbsp;?<textarea maxLength={700} value={phrase} onChange={e=>write(e.target.value)} placeholder="Noter le modèle, son état, les accessoires et prendre une photo"/></label>
   <small>Tu peux aussi écrire une ligne par champ, jusqu’à huit champs. Pour une case à cocher, commence par «&nbsp;Cocher&nbsp;:&nbsp;».</small>
   <button className="btn primary" onClick={prepare}>Préparer ma fiche</button>
  </>}
  {fields.length>0&&<>
   <label>Nom du bouton<input maxLength={60} value={title} onChange={e=>set({...tool,title:e.target.value})} placeholder="Réception de matériel"/></label>
   {preset&&<div className="kit-checks">Préremplissage du planning · {placeName(preset.place,company.trade)} · {readable(preset.minutes)}
    <label>Intitulé repris<input maxLength={120} value={preset.label} onChange={e=>set({...tool,preset:{...preset,label:e.target.value}})}/></label>
    <button className="link" onClick={()=>set({title,fields})}>Garder uniquement les champs</button></div>}
   <b>Vérifie les champs proposés</b>
   {fields.map((f,i)=><div key={i} className="kit-field">
    <input aria-label={'Champ '+(i+1)} placeholder="Libellé" value={f.label} maxLength={60} onChange={e=>update(i,{label:e.target.value})}/>
    <select aria-label={'Format '+(i+1)} value={f.kind} onChange={e=>update(i,{kind:e.target.value as Field['kind']})}>
     <option value="text">Texte</option><option value="check">Case</option><option value="photo">Photo</option>
    </select>
    <button className="iconbtn" aria-label={'Retirer le champ '+(i+1)} onClick={()=>set({...tool,fields:fields.filter((_,j)=>i!==j)})}><X/></button>
   </div>)}
  </>}
  {fields.length<8&&<button className="link full" onClick={()=>set({...tool,fields:[...fields,{kind:'text',label:''}]})}><Plus/>Ajouter un champ</button>}
  {error&&<p role="alert" className="errorblock">{error}</p>}
  {fields.length>0&&<div className="tools split">
   <button className="btn outline" disabled={busy} onClick={()=>{if(check())simulate(true)}}>Essayer</button>
   <button className="btn primary" disabled={busy} onClick={()=>{
    if(!check()||!valid.success)return;
    if(kit.tools.some((t,i)=>i!==index&&t.title.toLowerCase()===valid.data.title.toLowerCase())){warn('Ce nom existe déjà. Choisis-en un autre.');return}
    const tools=[...kit.tools];tools[index??tools.length]=valid.data;
    void save({...kit,tools});
   }}>Enregistrer le bouton</button>
  </div>}
 </div>
}

function UseTool({tool,trial=false}:{tool:Tool;trial?:boolean}){
 const {company,day,date,page,show}=useWork(),job=useJob();
 const [answers,set]=useState<string[]>([]),[preview,display]=useState(false);
 const change=(i:number,value:string)=>set(a=>{const next=a.slice();next[i]=value;return next});
 const summary=asText(tool,answers),preset=tool.preset;
 function plan(){
  const row=visitFor(company,page==='calendar'?date:day),place=preset?.place??row.place;
  show({type:'visit',row:{...row,...(preset??{label:tool.title}),work:summary,travel:place==='onsite'?company.travel:0}});
 }
 return <>
  {!trial&&<div className="only-paper kit-summary">{summary}</div>}
  <div className={'form kit-form '+(trial?'not-paper':'kit-entry')} data-draft="">
   {!trial&&<small>Pour garder tes réponses, imprime la fiche ou ouvre le planning avec le texte. Évite les mots de passe et les codes d’accès.</small>}
   {tool.fields.map((f,i)=>f.kind==='check'?<label key={i} className="check"><input type="checkbox" checked={!!answers[i]} onChange={e=>change(i,e.target.checked?'oui':'')}/>{f.label}</label>
    :f.kind==='photo'?<LocalPhoto key={i} name={f.label} printable={!trial}/>
    :<label key={i}>{f.label}<input maxLength={250} value={answers[i]??''} onChange={e=>change(i,e.target.value)}/></label>)}
   {!trial&&<><button className="btn primary" onClick={()=>display(!preview)} aria-expanded={preview}><ListChecks/>Vérifier ma fiche</button>
    {preview&&<>
     <div className="kit-summary">{summary}</div>
     <PrintButton full/>
     <small>Le texte ira dans le compte rendu visible du client. Vérifie le texte et les tarifs avant d’enregistrer.{tool.fields.some(f=>f.kind==='photo')?' Imprime les photos souhaitées avant de quitter cet écran.':''}</small>
     <button className="btn outline" onClick={plan}>Préparer {job.a}</button>
    </>}
   </>}
  </div>
 </>
}

function Suggestions({kit,save,choose}:{kit:Kit;save:SaveKit;choose:(t:Tool)=>void}){
 const {company,rows}=useWork();
 const found=ideas(rows.visits,kit.tools);
 return <div className="stack">
  <strong>À partir de mes fiches</strong>
  <small>Sur cet appareil, on recherche les travaux terminés au moins trois fois avec le même intitulé, la même durée et le même type de lieu.</small>
  {!found.length&&<p>Aucun nouveau modèle à proposer pour le moment.</p>}
  {found.map(({count,tool},i)=><div className="kit-suggestion stack" key={i}>
    <strong>{tool.title}</strong>
    <small>{count} fois · {placeName(tool.preset!.place,company.trade)} · {readable(tool.preset!.minutes)}</small>
    <span>{tool.fields.map(f=>f.label).join(' · ')}</span>
    <button className="btn primary" onClick={()=>choose(tool)}>Vérifier et essayer</button>
  </div>)}
  {found.length>0&&<small>Relis les intitulés et retire tout nom de client. Aucun montant ni réponse du rapport ne sera repris.</small>}
  <MenuIdeas kit={kit} save={save}/>
 </div>
}

function RuleEditor({initial,index,kit,save}:{initial?:Rule;index?:number;kit:Kit;save:SaveKit}){
 const {rows,busy}=useWork();
 const [problem,write]=useState(''),[rule,set]=useState<Rule>(initial??defineRule(''));
 const [unknown,explain]=useState(false);
 const [tested,run]=useState(false),[votes,vote]=useState<Record<string,string>>({});
 const valid=ruleSchema.safeParse(rule);
 const stats=tested&&valid.success?review(valid.data,rows.visits):null;
 const useful=Object.values(votes).filter(v=>v==='yes').length,unwanted=Object.values(votes).filter(v=>v==='no').length;
 function update(partial:Partial<Rule>){set({...rule,...partial});run(false);vote({})}
 if(index===undefined&&kit.rules.length>=12)return <p>Retire une vérification avant d’en créer une autre. Tu en as déjà douze.</p>;
 return <div className="form kit-form" data-draft="">
  {!initial&&<>
   <label>Que s’est-il passé&nbsp;?<textarea value={problem} maxLength={450} onChange={e=>{write(e.target.value);explain(false)}} placeholder="Je suis parti sans le bon connecteur"/></label>
   <button className="btn outline" disabled={!problem.trim()} onClick={()=>{
    const suggestion=defineRule(problem);
    explain(!suggestion.message);
    if(suggestion.message)update({message:suggestion.message,place:rule.place==='any'?suggestion.place:rule.place});
   }}>Proposer une vérification</button>
   <small>La description reste sur cet écran.</small>
   {unknown&&<div className="info" role="status">Je ne reconnais pas encore cette situation. Écris ta consigne ci-dessous.</div>}
  </>}
  <label>Mot ou expression dans l’intitulé<input value={rule.topic} maxLength={60} placeholder="Ex. Réparation PC" onChange={e=>update({topic:e.target.value})}/></label>
  <label>Lieu<select value={rule.place} onChange={e=>update({place:e.target.value as Rule['place']})}><option value="any">Tous les lieux</option><PlaceOptions/></select></label>
  <label>Consigne à afficher<input value={rule.message} maxLength={150} onChange={e=>update({message:e.target.value})} placeholder="Vérifier la référence du connecteur"/></label>
  <small>Choisis un mot, un lieu précis ou les deux. Seuls ces critères et ta consigne seront conservés.</small>
  <button className="btn outline" disabled={!valid.success} onClick={()=>run(true)}>Tester sur mes anciennes fiches</button>
  {stats&&<>
   <div className="kit-checks" role="status"><b>{stats.total?stats.hits.length+' sur '+stats.total+(stats.total===1?' fiche terminée':' fiches terminées'):'Aucune fiche terminée à tester'}</b>
    <div>{useful} {useful>1?'utiles':'utile'} · {unwanted} {unwanted>1?'inutiles':'inutile'} · {stats.hits.length-useful-unwanted} sans avis</div>
    <small>{stats.hits.length?'Ce sont tes avis pour cet essai. On ne peut pas savoir combien d’oublis auraient été évités.':'Tu peux déjà activer cette consigne pour les prochaines fiches.'}</small>
   </div>
   {stats.hits.length>0&&<details><summary>Examiner les résultats</summary>
    {stats.hits.map(v=><label key={v.id}>{pretty(v.date)} · {v.label}
     <select value={votes[v.id]??''} onChange={e=>vote({...votes,[v.id]:e.target.value})}><option value="">Sans avis</option><option value="yes">Utile</option><option value="no">Inutile</option></select>
    </label>)}
   </details>}
   <button className="btn primary" disabled={busy} onClick={()=>{
    if(!valid.success)return;
    const rules=[...kit.rules];rules[index??rules.length]=valid.data;void save({...kit,rules});
   }}>{initial?'Enregistrer la modification':'Activer cette vérification'}</button>
  </>}
 </div>
}
