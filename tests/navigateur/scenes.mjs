// Les scènes de « everything.mjs », posées dans la vraie application : le navigateur et l'application sont vrais, seul le serveur est remplacé.
// Un écran nouveau passe donc ici dès qu'il a sa scène, sans chemin à écrire. « tour.mjs » et « accessibilite.mjs » s'en servent.
import {PDFDocument} from 'pdf-lib';
import {versions} from '../../app/agreement.ts';
import {screenOf} from '../../app/help.ts';
import {topics} from '../../app/helpTexts.ts';
import {everything,noon,shown as scenery} from '../support/everything.mjs';
import {jpeg} from '../support/image.mjs';

// Les scènes qui montrent ensemble chaque écran et chaque explication, sans en rejouer une pour rien. Celles d'un réseau coupé, d'un compte fermé ou d'un entraînement ont leurs gestes dans « tour.mjs ».
export function casting(trade){
  everything(trade);
  const met=new Set(),cast=[],promised=new Set(),marksOf=html=>[...html.matchAll(/data-help="([^"]+)"/g)].map(([,id])=>id).filter(id=>!id.startsWith('help.'));
  const played=[...scenery].filter(([name])=>name.startsWith(trade+' ')).flatMap(([,list])=>list).filter(({scene:{work:w,access,asked}})=>w&&access==='ready'&&!asked&&w.online&&!w.training&&!w.vault&&!w.statement&&!w.closed);
  for(const [id,list] of Map.groupBy(played,({scene})=>screenOf(scene))){
    // Un écran qui attend un prestataire ou un geste s'ouvre une fois, tel qu'il est avant. Son propre essai montre la suite.
    const own=list.filter(one=>one.alone);if(!own.length){cast.push({id,scene:list[0].scene,marks:[]});continue}
    const views=own.map(({scene,html})=>({id,scene,marks:marksOf(html)})),fresh=view=>new Set(view.marks.filter(mark=>!met.has(mark))).size;
    for(let first=true;;first=false){const best=views.reduce((a,b)=>fresh(b)>fresh(a)?b:a);if(!first&&!fresh(best))break;cast.push(best);best.marks.forEach(mark=>met.add(mark))}
    for(const {marks} of views)for(const mark of marks)if(topics[mark])promised.add(mark);
  }
  return {cast,promised};
}
// Ce que le serveur aurait envoyé pour cette scène.
const sent=({rows:{more,payments,...lists},company,book,marks,me,team,former,cashier,services,plan,photos},space)=>({space,version:'',closed:null,plan:plan?.sub??null,open:!!plan?.open,cashier,services,me,team,former,company,book,payments,marks:marks??undefined,
  agreements:versions.map(({version})=>({version,at:noon-3_600_000})),logos:{},...(photos&&{photos:photos.list,stored:photos.used}),rows:[...Object.values(lists),...Object.values(more)].flat()});
// Ouvre une page ou une fenêtre comme l'application le fait : par les fonctions que ses écrans se partagent.
const command=(page,name,...given)=>page.evaluate(([name,given])=>{
  const shell=document.querySelector('.shell');
  for(let at=shell[Object.keys(shell).find(key=>key.startsWith('__reactFiber$'))];at;at=at.return){const work=at.memoizedProps?.value;if(work?.show&&work.go)return void work[name](...given)}
  throw Error('Les fonctions de l’application sont introuvables');
},[name,JSON.parse(JSON.stringify(given))]);
// Un navigateur qui reçoit les scènes à la place des fiches du serveur. Rend de quoi en ouvrir une. Aucun envoi ne part.
export async function stage(page){
  const {space}=await page.evaluate(async()=>(await fetch('/api/records')).json()),blank=await PDFDocument.create();blank.addPage();
  const paper=Buffer.from(await blank.save());let scene;
  await page.route('**/api/records*',route=>route.request().method()==='GET'?route.fulfill({json:route.request().url().includes('session=1')?{space}:sent(scene.work,space)}):route.abort('failed'));
  await page.route('**/api/files*',route=>route.fulfill({contentType:'application/pdf',body:paper}));await page.route('**/api/photos*',route=>route.fulfill({contentType:'image/jpeg',body:jpeg}));
  await page.clock.setFixedTime(new Date(noon));
  return async one=>{
    ({scene}=one);await page.reload();await page.locator('.shell').waitFor();
    if(scene.work.page!=='home'||scene.work.view)await command(page,'go',scene.work.page,scene.work.view);
    // Le fichier d'un écran arrive à sa première ouverture : la scène commence quand il est là.
    if(scene.panel){await command(page,'show',scene.panel);await page.locator('dialog[open]').first().waitFor()}
    await page.waitForFunction(()=>![...document.querySelectorAll('.waiting')].some(one=>one.checkVisibility()&&one.textContent.includes('Ouverture…')));
  };
}
// Le nom d'une scène, pour un message d'erreur.
export const nameOf=({id,scene})=>id+(scene.panel?' ('+scene.panel.type+')':'');
