'use client';
import {useEffect,useRef,useState,type PointerEvent as Press} from 'react';
import {Copy,Download,ImagePlus,Share2} from 'lucide-react';
import {GooglePost,Suggest} from './OutsideView';
import {albumOf,photoPath} from './photos';
import {cover,frame,promoText,sizes,touch,type Blur} from './promo';
import {shrinkPhoto} from './shrink';
import {sitePath} from './site';
import {addressOf} from './SiteView';
import {trades} from './trades';
import {Notice,Sheet,useLock,useWork,type Message} from './ui';

// Avant et après, côte à côte, avec le nom de l'entreprise. Tout se dessine sur l'appareil : rien ne part, et rien ne se publie tout seul.
type Side='before'|'after';
type Shot={image:HTMLImageElement;blurs:Blur[]};
type Found={boundingBox:{x:number;y:number;width:number;height:number}};
type Detector={detect:(image:HTMLImageElement)=>Promise<Found[]>};
const names={before:'Avant',after:'Après'} as const;
const load=(url:string)=>new Promise<HTMLImageElement>((done,fail)=>{const image=new Image();image.onload=()=>done(image);image.onerror=()=>fail(Error('image'));image.src=url});
// Certains téléphones savent repérer un visage. Les autres laissent l'artisan toucher ce qu'il faut cacher.
async function faces(image:HTMLImageElement):Promise<Blur[]>{
 const Reader=(window as unknown as {FaceDetector?:new()=>Detector}).FaceDetector;
 if(!Reader)return [];
 try{return (await new Reader().detect(image)).map(({boundingBox:b})=>({x:(b.x+b.width/2)/image.naturalWidth,y:(b.y+b.height/2)/image.naturalHeight,r:Math.max(b.width,b.height)*.7/image.naturalWidth,found:true}))}catch{return []}
}
// Un flou qui ne se défait pas : la zone est réduite à quelques carrés, puis agrandie. Le détail n'existe plus dans l'image.
function hide(pen:CanvasRenderingContext2D,{image,blurs}:Shot,from:ReturnType<typeof cover>,box:{x:number;y:number;w:number;h:number}){
 const scale=box.w/from.w,small=document.createElement('canvas'),brush=small.getContext('2d')!;small.width=small.height=6;
 for(const b of blurs){
  const r=b.r*image.naturalWidth,cx=b.x*image.naturalWidth,cy=b.y*image.naturalHeight;
  brush.clearRect(0,0,6,6);brush.drawImage(image,cx-r,cy-r,r*2,r*2,0,0,6,6);
  pen.save();pen.beginPath();pen.rect(box.x,box.y,box.w,box.h);pen.clip();pen.beginPath();pen.arc(box.x+(cx-from.x)*scale,box.y+(cy-from.y)*scale,r*scale,0,Math.PI*2);pen.clip();pen.imageSmoothingEnabled=false;
  pen.drawImage(small,box.x+(cx-r-from.x)*scale,box.y+(cy-r-from.y)*scale,r*2*scale,r*2*scale);pen.restore();
 }
}
function picture(pen:CanvasRenderingContext2D,shot:Shot,box:{x:number;y:number;w:number;h:number}){
 const from=cover(shot.image.naturalWidth,shot.image.naturalHeight,box.w,box.h);
 pen.imageSmoothingEnabled=true;pen.imageSmoothingQuality='high';pen.drawImage(shot.image,from.x,from.y,from.w,from.h,box.x,box.y,box.w,box.h);hide(pen,shot,from,box);
}

export function PromoSheet({id}:{id:string}){
 const {rows,company,getPerson,logos={},photos,show,msg}=useWork(),lock=useLock('promo'),v=rows.visits.find(x=>x.id===id),logo=logos[company.logo]??'',mark=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 const [shots,set]=useState<Partial<Record<Side,Shot>>>({}),[size,pick]=useState<keyof typeof sizes>('moyen'),[text,write]=useState(()=>v?promoText(company,v,getPerson(v.clientId),rows.quotes,company.site.slug?addressOf(sitePath,company.site.slug):''):''),[info,tell]=useState<Message|null>(null),[sure,agree]=useState(false),[busy,wait]=useState(false),{before,after}=shots;
 useEffect(()=>{
  const board=canvas.current,colors=mark.current;if(!board||!colors||!before||!after)return;
  let here=true;
  void (async()=>{
   const pen=board.getContext('2d')!,{width,height,band,gap}=frame,half=(width-gap)/2,tall=height-band,look=getComputedStyle(colors),image=logo?await load(logo).catch(()=>null):null;
   if(!here)return;
   const tone=(name:string)=>look.getPropertyValue(name).trim(),titles=look.getPropertyValue('--titles').trim()||'sans-serif';
   board.width=width;board.height=height;pen.fillStyle=tone('--on-deck');pen.fillRect(0,0,width,height);
   picture(pen,before,{x:0,y:0,w:half,h:tall});picture(pen,after,{x:half+gap,y:0,w:half,h:tall});
   pen.font='700 30px '+titles;pen.textBaseline='middle';
   for(const [name,x] of [[names.before,18],[names.after,half+gap+18]] as const){const w=pen.measureText(name).width+36;pen.fillStyle=tone('--deck');pen.fillRect(x,18,w,54);pen.fillStyle=tone('--on-deck');pen.fillText(name,x+18,46)}
   pen.fillStyle=tone('--deck');pen.fillRect(0,tall,width,band);let left=32;
   if(image){const h=band-44,w=Math.min(h*image.naturalWidth/image.naturalHeight,260);pen.fillStyle=tone('--on-deck');pen.fillRect(left-8,tall+14,w+16,band-28);pen.drawImage(image,left,tall+22,w,h);left+=w+32}
   pen.fillStyle=tone('--on-deck');pen.font='700 40px '+titles;pen.fillText(company.name,left,tall+band*.38,width-left-360);pen.font='400 27px '+titles;pen.fillText(trades[company.trade].name.split(' / ')[0],left,tall+band*.74,width-left-360);
   if(company.phone){pen.font='800 44px '+titles;pen.textAlign='right';pen.fillText(company.phone,width-32,tall+band/2);pen.textAlign='left'}
  })();
  return ()=>{here=false};
 },[before,after,logo,company]);
 if(!v)return <Sheet title="Fiche indisponible">Actualise les données.</Sheet>;
 if(lock)return <Sheet title="Montage avant et après"><p className="info">{lock}</p><button className="btn outline full" data-help="plan.open" onClick={()=>show({type:'plan'})}>Voir les formules</button></Sheet>;
 async function take(side:Side,url:string){
  wait(true);tell(null);agree(false);
  try{const image=await load(url),blurs=await faces(image);set(old=>({...old,[side]:{image,blurs}}));if(blurs.length)tell({text:blurs.length+(blurs.length>1?' visages repérés et cachés':' visage repéré et caché')+'. Vérifie le reste.'})}
  catch{tell({text:'Cette image ne peut pas être lue. Choisis une photo JPEG, PNG ou WebP.',error:true})}finally{wait(false)}
 }
 function press(side:Side,e:Press<HTMLButtonElement>){
  const shot=shots[side]!,box=e.currentTarget.getBoundingClientRect();agree(false);
  set({...shots,[side]:{...shot,blurs:touch(shot.blurs,(e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height,sizes[size],box.width/box.height)}});
 }
 const file=()=>new Promise<Blob|null>(done=>canvas.current?canvas.current.toBlob(done,'image/jpeg',.9):done(null)),name='avant-apres-'+v.date+'.jpg';
 async function keep(){
  const blob=await file();if(!blob)return;
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10_000);
 }
 async function share(){
  const blob=await file();if(!blob)return;const files=[new File([blob],name,{type:'image/jpeg'})];
  if(!navigator.canShare?.({files})){void keep();return}
  try{await navigator.share({files,text})}catch(e){if(!(e instanceof Error&&e.name==='AbortError'))tell({text:'Partage indisponible. Enregistre l’image.',error:true})}
 }
 async function copy(){try{await navigator.clipboard.writeText(text);tell({text:'Texte copié.'})}catch{tell({text:'Copie indisponible. Sélectionne le texte pour le copier.',error:true})}}
 async function file2job(){wait(true);const blob=await file(),problem=blob?await photos!.add(id,'after',await shrinkPhoto(blob)):'Image indisponible.';wait(false);if(problem)tell({text:problem,error:true});else msg('Rangé sur la fiche. Tu peux le montrer sur ton site')}
 const album=albumOf(photos?.list??[],id).flatMap(({when,list})=>list.map(p=>({...p,when})));
 return <Sheet title="Montage avant et après" wide><p className="hint">{v.label}. L’image se prépare sur ton appareil. Rien ne se publie tout seul.</p><div ref={mark} hidden/>
  <div className="promo-pair">{(['before','after'] as const).map(side=>{const shot=shots[side];return <div key={side}><b>{names[side]}</b>
    {shot&&<button type="button" className="promo-shot" data-help="promo.blur" aria-label={names[side]+'\u00a0: toucher ce qu’il faut cacher'} onPointerUp={e=>press(side,e)}>{
     // eslint-disable-next-line @next/next/no-img-element -- une image de l'appareil
     <img src={shot.image.src} alt=""/>}{shot.blurs.map((b,i)=><i key={i} style={{left:b.x*100+'%',top:b.y*100+'%',width:b.r*200+'%'}}/>)}</button>}
    <label className={'btn outline photo-pick'+(busy?' off':'')} data-help="promo.pick"><ImagePlus/>{shot?'Changer':'Choisir la photo'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';if(f)void take(side,URL.createObjectURL(f))}}/></label>
    {album.length>0&&<ul className="photo-grid small">{album.filter(p=>side==='after'?p.when==='after':p.when!=='after').slice(0,6).map(p=><li key={p.id}><button type="button" data-help="promo.album" onClick={()=>void take(side,photoPath(p.id))}>{
     // eslint-disable-next-line @next/next/no-img-element -- l'image demande la session
     <img src={photoPath(p.id,true)} alt={'Photo '+names[side].toLowerCase()+' de la fiche'}/>}</button></li>)}</ul>}</div>})}</div>
  {(before||after)&&<div data-help="promo.size"><p className="hint">Touche chaque visage, chaque plaque et chaque numéro de rue pour le cacher. Touche encore pour annuler.</p><div className="choices">{(Object.keys(sizes) as (keyof typeof sizes)[]).map(s=><button key={s} type="button" aria-pressed={size===s} onClick={()=>pick(s)}>{'Flou '+s}</button>)}</div></div>}
  <Notice message={info}/>
  {before&&after&&<><canvas ref={canvas} className="promo-board" width={frame.width} height={frame.height} role="img" aria-label="Le montage, avant à gauche et après à droite"/>
   <form className="form" onSubmit={e=>e.preventDefault()}><label data-help="promo.text">Le texte qui l’accompagne<textarea rows={6} maxLength={1500} value={text} onChange={e=>write(e.target.value)}/></label><Suggest task="montage" facts={()=>text} use={write}/>
    <label className="check" data-help="promo.sure"><input type="checkbox" checked={sure} onChange={e=>agree(e.target.checked)}/>Mon client est d’accord pour montrer son chantier. Aucun visage ni aucune plaque ne se lit.</label>
    <div className="tools split"><button type="button" className="btn primary" data-help="promo.share" disabled={!sure} onClick={()=>void share()}><Share2/>Partager</button><button type="button" className="btn outline" data-help="promo.save" disabled={!sure} onClick={()=>void keep()}><Download/>Enregistrer l’image</button></div>
    <GooglePost text={text} ready={sure}/>
    <button type="button" className="btn outline" data-help="promo.copy" onClick={()=>void copy()}><Copy/>Copier le texte</button>
    {photos&&<button type="button" className="btn outline" data-help="promo.file" disabled={!sure||busy} onClick={()=>void file2job()}><ImagePlus/>Ranger sur la fiche, pour mon site</button>}</form></>}
 </Sheet>
}
