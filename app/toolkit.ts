import {z} from './validation';
import {places,type Visit} from './model';

// Un modèle décrit des champs. Il ne contient jamais les valeurs remplies ni des instructions exécutables.
const label=(max:number)=>z.string().trim().min(1).max(max).regex(/^[^\u0000-\u001f\u007f]+$/);
const field=z.object({kind:z.enum(['text','check','photo']),label:label(60)}).strict();
const preset=z.object({label:label(120),minutes:z.number().int().min(5).max(1440),place:z.enum(places)}).strict();
export const toolSchema=z.object({title:label(60),fields:z.array(field).min(1).max(8),preset:preset.optional()}).strict();
export const ruleSchema=z.object({topic:z.string().trim().max(60),place:z.enum(['any',...places]),message:label(150)}).strict()
 .refine(r=>r.topic?!!words(r.topic):r.place!=='any');
export const partSchema=z.object({name:label(80),spacing:z.number().positive().max(10000)}).strict();
const choices=['visit','person','estimate','task','device','expense'] as const;
export type Choice=typeof choices[number];
export type Counts=Partial<Record<Choice,number>>|null;
// null tant que l'artisan ne l'a pas demandé. On ne garde ni ordre, ni dates, ni formulaires.
export function countChoice(counts:Counts,key:Choice):Counts{
 return counts===null?null:{...counts,[key]:(counts[key]??0)+1};
}
export function frequent(counts:Counts){
 if(!counts)return [];
 return choices.filter(key=>(counts[key]??0)>=3).sort((a,b)=>(counts[b]??0)-(counts[a]??0));
}
export const kitSchema=z.object({
 pin:z.object({action:z.enum(choices),title:label(60)}).strict().optional(),
 tools:z.array(toolSchema).max(12),rules:z.array(ruleSchema).max(12),parts:z.array(partSchema).max(40)
}).strict();
export type Kit=z.infer<typeof kitSchema>;
export type Tool=z.infer<typeof toolSchema>;
export type Field=z.infer<typeof field>;
export type Rule=z.infer<typeof ruleSchema>;
export const emptyKit=():Kit=>({tools:[],rules:[],parts:[]});

const words=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const names:Record<string,string>={
 etat:'État',accessoires:'Accessoires',modele:'Modèle',reference:'Référence',serie:'Numéro de série',
 dimensions:'Dimensions',quantite:'Quantité',adresse:'Adresse',mesures:'Mesures',couleur:'Couleur',
 largeur:'Largeur',hauteur:'Hauteur',observations:'Observations',diagnostic:'Diagnostic',materiel:'Matériel',
 resultat:'Résultat',marque:'Marque',taille:'Taille',duree:'Durée',finition:'Finition',
 panne:'Panne',chargeur:'Chargeur',profondeur:'Profondeur',diametre:'Diamètre',longueur:'Longueur',
 remarques:'Remarques',teinte:'Teinte',quantites:'Quantité',accessoire:'Accessoires'
};

// Vocabulaire volontairement limité. Les lignes libres sont des libellés à relire.
export function fieldsFrom(description:string):Field[]{
 const fields:Field[]=[];
 const add=(kind:Field['kind'],label:string)=>{
  const clean=label.trim().slice(0,60);
  if(clean&&fields.length<8&&!fields.some(f=>words(f.label)===words(clean)))fields.push({kind,label:clean});
 };
 for(const line of description.split(/[\n,;]+|\s+(?:et|puis)\s+/i)){
  const s=line.trim(),tokens=words(s).split(' ');
  if(!s||/^(?:et )?imprim/.test(words(s)))continue;
  const manual=s.match(/^(photo|cocher|texte)\s*:\s*(.+)$/i);
  if(manual){add(manual[1].toLowerCase()==='cocher'?'check':manual[1].toLowerCase()==='photo'?'photo':'text',manual[2]);continue}
  if(tokens.some(w=>w.startsWith('photo'))){add('photo',tokens.includes('degats')?'Photo des dégâts':'Photo');continue}
  if(/^(cocher|verifier|controler|confirmer)\b/.test(words(s))){add('check',s);continue}
  const keys=tokens.filter(w=>Object.hasOwn(names,w));
  if(keys.length){for(const key of keys)add('text',names[key]);continue}
  if(!/^(quand|lorsque|chaque|je veux|je voudrais|cree une fiche)\b/.test(words(s)))add('text',s.replace(/^(noter|saisir|ajouter|lister)\s+/i,''));
 }
 return fields;
}
export function asText(tool:Tool,answers:string[]){
 const lines=tool.fields.flatMap((f,i)=>{
  const value=answers[i]?.trim();
  return !value||f.kind==='photo'?[]:[f.label+'\u00a0: '+(f.kind==='check'?'Oui':value)];
 });
 return [tool.title,...lines].join('\n');
}

// L'artisan choisit le déclencheur et la consigne. Aucune conclusion sur un incident passé.
export function defineRule(problem:string):Rule{
 const s=words(problem);
 const known=[
  [/connecteur|connectique/,'Vérifier le type et le sens du connecteur.'],
  [/cable|adaptateur/,'Vérifier le câble et les adaptateurs nécessaires.'],
  [/chargeur|batterie/,'Vérifier la présence du chargeur et le niveau de batterie.'],
  [/mesure|dimension|entraxe|diametre/,'Reprendre les dimensions et vérifier les unités.'],
  [/couleur|finition|teinte/,'Vérifier la teinte et la finition choisies avec le client.'],
  [/sauvegarde/,'Confirmer avec le client que ses données sont sauvegardées.'],
  [/absent|presence|personne ne repond/,'Confirmer la présence du client avant de partir.'],
  [/\b(adresse|acces|clefs?|cles?)\b/,'Vérifier l’adresse et les conditions d’accès.'],
  [/piece|reference/,'Comparer la référence demandée à celle de la pièce disponible.'],
  [/photo/,'Prendre une photo avant de commencer.']
 ] as const;
 return {topic:'',place:/\b(parti(e|es|s|r)?|depart|trajet|deplac\w*|chez le client)\b/.test(s)?'onsite':'any',
  message:known.find(([key])=>key.test(s))?.[1]??''};
}
export function applies(rule:Rule,v:Pick<Visit,'label'|'place'>){
 return (rule.place==='any'||rule.place===v.place)&&
  (!rule.topic||(' '+words(v.label)+' ').includes(' '+words(rule.topic)+' '));
}
export function review(rule:Rule,rows:Visit[]){
 const past=rows.filter(v=>v.state==='fini');
 return {total:past.length,hits:past.filter(v=>applies(rule,v))};
}

// L'analyse, demandée par l'artisan, lit uniquement les fiches terminées de son espace.
// On ne reprend que des intitulés à vérifier et des noms de champs connus, jamais ce qui suit les deux-points.
function headings(report:string){
 const labels=new Set<string>();
 for(const line of report.split('\n')){
  const index=line.indexOf(':');
  if(index<1)continue;
  const key=words(line.slice(0,index));
  if(Object.hasOwn(names,key))labels.add(names[key]);
 }
 return labels;
}
const groupKey=({label,minutes,place}:NonNullable<Tool['preset']>)=>JSON.stringify([label.trim().toLowerCase(),minutes,place]);
export function ideas(rows:Visit[],saved:Tool[]){
 const groups=new Map<string,Visit[]>(),seen=new Set<string>();
 const existing=new Set(saved.flatMap(t=>t.preset?[groupKey(t.preset)]:[]));
 for(const v of rows){
  if(v.state!=='fini'||seen.has(v.id)||/[@\n]|\d{5}|(?:\d\D*){8}/.test(v.label))continue;
  seen.add(v.id);
  const key=groupKey(v);
  if(existing.has(key))continue;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key)!.push(v);
 }
 return [...groups.values()].filter(g=>g.length>=3).sort((a,b)=>b.length-a.length).slice(0,5).map(g=>{
  const {label,place,minutes}=g[0],counts=new Map<string,number>();
  for(const v of g)for(const h of headings(v.work))counts.set(h,(counts.get(h)??0)+1);
  const labels=[...counts].filter(([,n])=>n>=3&&n*2>=g.length).map(([h])=>h).slice(0,8);
  const tool:Tool={title:label.slice(0,60),preset:{label,minutes,place},
   fields:(labels.length?labels:['Observations']).map(label=>({kind:'text',label}))};
  return {tool,count:g.length};
 });
}
