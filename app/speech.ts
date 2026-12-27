// La lecture à voix haute d'une explication. Seule une voix française installée sur l'appareil lit : une voix distante enverrait le texte ailleurs.
export const localVoice=<T extends Pick<SpeechSynthesisVoice,'lang'|'localService'>>(voices:readonly T[]):T|undefined=>
 voices.filter(v=>v.localService&&/^fr([-_]|$)/i.test(v.lang)).sort((a,b)=>Number(/FR$/i.test(b.lang))-Number(/FR$/i.test(a.lang)))[0];
// Une phrase à la fois : la lecture reprend au début de la phrase coupée.
export const sentences=(text:string)=>(text.replace(/[\u00a0\u202f]/g,' ').match(/[^.!?]+(?:[.!?]+(?: »)?|$)/g)??[]).map(s=>s.trim()).filter(s=>/[\p{L}\p{N}]/u.test(s));
export type Reading='idle'|'reading'|'paused'|'mute';
type Voices=Pick<SpeechSynthesis,'speak'|'cancel'|'getVoices'|'addEventListener'|'removeEventListener'>;
// « mute » : aucune voix ne convient, l'explication reste écrite. Une pause arrête la voix et retient la phrase, car sur Android la pause du navigateur coupe tout.
export function reader(synth:Voices|undefined,make:(text:string)=>SpeechSynthesisUtterance,change:(state:Reading)=>void){
 let lines:string[]=[],at=0,turn=0;
 function hush(){turn++;synth?.cancel()}
 function next(){
  const mine=++turn,voice=synth&&localVoice(synth.getVoices());
  if(!synth||!voice){change('mute');return}
  if(at>=lines.length){at=0;change('idle');return}
  const said=make(lines[at]);
  said.voice=voice;said.lang=voice.lang;
  said.onend=()=>{if(mine===turn){at++;next()}};
  said.onerror=()=>{if(mine===turn)change('mute')};
  change('reading');synth.speak(said);
 }
 // Un navigateur charge parfois sa liste de voix après la première demande.
 function wait(){
  if(!synth||synth.getVoices().length)return next();
  const mine=++turn;
  change('reading');
  const go=()=>{synth.removeEventListener('voiceschanged',go);clearTimeout(timer);if(mine===turn)next()},timer=setTimeout(go,1000);
  synth.addEventListener('voiceschanged',go);
 }
 return {
  read(text:string){hush();lines=sentences(text);at=0;wait()},
  pause(){hush();change('paused')},
  resume:wait,
  stop(){hush();at=0;change('idle')}
 };
}
