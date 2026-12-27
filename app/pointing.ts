// Trouver à l'écran ce qu'une explication désigne : par sa marque « data-help », jamais par son texte ni par sa place.
export type Field=HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement;
const fields='input,select,textarea',commands='button,a,summary,'+fields;
// L'écran du dessus : la fenêtre ouverte, sinon la page.
export const frame=()=>[...document.querySelectorAll<HTMLElement>('[data-frame]')].at(-1)??null;
// Les replis fermés autour d'un élément. Le titre d'un repli reste visible quand il est fermé.
function folds(el:HTMLElement){
 const list:HTMLDetailsElement[]=[];
 for(let fold=el.closest('details');fold;fold=fold.parentElement?.closest('details')??null)
  if(!fold.open&&!fold.querySelector(':scope>summary')?.contains(el))list.push(fold);
 return list;
}
// Une liste sans aucune ligne ne prend pas de place : il n'y a rien à montrer.
const drawn=(el:HTMLElement)=>[...el.getClientRects()].some(box=>box.width>0&&box.height>0)&&getComputedStyle(el).visibility!=='hidden';
export const folded=(el:HTMLElement)=>folds(el).length>0;
// La première marque présente à l'écran, dans l'ordre demandé. Une marque repliée passe après une marque visible.
export function locate(ids:readonly string[],seen=false):HTMLElement|null{
 const root=frame();
 for(const id of ids){
  const all=[...root?.querySelectorAll<HTMLElement>('[data-help="'+CSS.escape(id)+'"]')??[]];
  const found=all.find(el=>!folded(el)&&drawn(el))??(seen?undefined:all.find(folded));
  if(found)return found;
 }
 return null;
}
export const fieldIn=(el:HTMLElement|null)=>((el?.matches(fields)?el:el?.querySelector<HTMLElement>(fields))??null) as Field|null;
// L'artisan est-il en train d'écrire dans l'écran ? L'aide ne lui prend alors ni le clavier, ni la place.
export const written='textarea,input:not([type=checkbox],[type=radio])';
export const writing=()=>{const at=document.activeElement;return at?.matches(fields)&&frame()?.contains(at)?at:null};
// Ouvre le repli de l'élément et y place le clavier : sur la commande, sur la première case vide, ou sur la zone à lire.
export function bring(el:HTMLElement){
 for(const fold of folds(el))fold.open=true;
 const cases=[...el.querySelectorAll<HTMLElement>(fields)] as Field[],to=el.matches(commands)?el:(cases.find(f=>!f.value)??cases[0]??el) as HTMLElement;
 if(to===el&&!el.matches(commands))el.tabIndex=-1;
 to.focus({preventScroll:true});
}
// L'élément se voit en entier entre l'en-tête de la fenêtre et la consigne, clavier ouvert compris.
export function reveal(el:HTMLElement){
 if(el.closest('.mobile-nav,.side,.sheet-sticky'))return;
 const sheet=el.closest('dialog'),screen=window.visualViewport,edge=(name:string,side:'top'|'bottom',none:number)=>(sheet??document).querySelector(name)?.getBoundingClientRect()[side]??none;
 const start=screen?.offsetTop??0,top=Math.max(start,edge(sheet?'.sheet-sticky':'.practice','bottom',0))+12;
 const bottom=Math.min(start+(screen?.height??window.innerHeight),edge('.help-bar','top',Infinity))-12,box=el.getBoundingClientRect(),room=bottom-top;
 if(box.top>=top&&box.bottom<=bottom)return;
 (sheet??window).scrollBy(0,box.top-top-Math.max(0,room-box.height)/2);
}
// Les zones de l'écran, dans l'ordre où elles se lisent, une fois chacune.
export function zones(){
 const seen=new Map<string,{id:string;folded:boolean;off:boolean}>();
 for(const el of frame()?.querySelectorAll<HTMLElement>('[data-help]')??[]){
  const id=el.dataset.help!,hidden=folded(el);
  if(id.startsWith('help.')||seen.has(id)||!hidden&&!drawn(el))continue;
  seen.set(id,{id,folded:hidden,off:el.matches(':disabled')});
 }
 return [...seen.values()];
}
export const markOf=(el:HTMLElement|null)=>el?.closest<HTMLElement>('[data-help]')?.dataset.help??'';
// Ce qui empêche l'écran d'avancer. L'aide lit les contrôles du navigateur et les messages de l'application, elle ne les refait pas.
export function obstacles(){
 const root=frame();
 const all=[...root?.querySelectorAll<HTMLElement>(fields)??[]] as Field[];
 const wrong=all.filter(f=>f.willValidate&&!f.validity.valid).map(f=>({id:markOf(f as HTMLElement),empty:f.validity.valueMissing}));
 // Le texte des messages, sans leurs boutons. Vouloir quitter une fiche n'est pas un blocage.
 const said=[...root?.querySelectorAll('[role=alert]:not([data-help="sheet.unsaved"])')??[]]
  .map(el=>[...el.childNodes].filter(n=>!(n instanceof HTMLElement&&n.matches('button,.tools'))).map(n=>n.textContent).join(' ').trim()).filter(Boolean);
 const off=zones().filter(z=>z.off).map(z=>z.id);
 return {wrong,said,off};
}
