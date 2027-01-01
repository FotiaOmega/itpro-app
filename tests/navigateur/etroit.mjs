// Tous les écrans sur un petit téléphone : chaque mot tient dans son bouton, et rien ne sort de sa carte, de sa fenêtre ni de la page.
// Les écrans sont ceux que les tests relisent déjà, dessinés sans serveur : la largeur se vérifie donc partout, même là où aucun essai ne passe.
// 320 px : le plus petit téléphone encore courant, ou un écran d'ordinateur agrandi quatre fois. « loupe » : la taille du texte choisie dans le navigateur, un quart plus grande.
//   node --no-warnings --import tsx tests/navigateur/etroit.mjs
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {everything} from '../support/everything.mjs';

const here=path=>new URL('../../app/'+path,import.meta.url),read=path=>readFileSync(here(path),'utf8');
// Les mêmes feuilles que l'application, dans le même ordre, avec leur police.
const css=[...read('layout.tsx').matchAll(/import "\.\/([\w-]+\.css)"/g)].map(([,file])=>read(file)).join('\n').replace(/url\('\.\/(fonts\/[^']+)'\)/g,(_,file)=>'url(data:font/woff2;base64,'+readFileSync(here(file)).toString('base64')+')');
const looks=[{width:320},{width:360},{width:390,loupe:1.25},{width:820},{width:1280}];

// Dans la page : pose chaque écran à sa place, puis rend ce qui dépasse.
function measure([screens,from]){
  const wrong=[],visible=el=>el.checkVisibility({visibilityProperty:true})&&el.getBoundingClientRect().width>2;
  const cut=(el,top)=>{for(let p=el;p&&p!==top;p=p.parentElement){const {overflowX,textOverflow,clipPath}=getComputedStyle(p);if(overflowX!=='visible'||textOverflow==='ellipsis'||clipPath!=='none')return true}return false};
  screens.forEach((html,i)=>{
    document.body.innerHTML=/<dialog|<main/.test(html)?html:'<div class="shell"><main><div class="wrap">'+html+'</div></main></div>';
    for(const box of document.querySelectorAll('dialog'))box.showModal();
    const title=(document.querySelector('#modal-heading')??document.querySelector('h1,h2,h3'))?.textContent??'',note=text=>wrong.push('écran '+(from+i)+' « '+title+' » : '+text);
    if(document.documentElement.scrollWidth>innerWidth+1)note('la page déborde de '+(document.documentElement.scrollWidth-innerWidth)+' px');
    for(const sheet of document.querySelectorAll('.sheet'))if(sheet.scrollWidth>sheet.clientWidth+1)note('la fenêtre déborde de '+(sheet.scrollWidth-sheet.clientWidth)+' px');
    for(const box of document.querySelectorAll('button,a.btn,a.link,summary,.badge,.mode,.count,h1,h2,h3,legend,th,td')){
      if(!visible(box)||getComputedStyle(box).textOverflow==='ellipsis')continue;
      const edge=box.getBoundingClientRect(),texts=document.createTreeWalker(box,NodeFilter.SHOW_TEXT);
      for(let text;text=texts.nextNode();){
        if(!text.data.trim()||getComputedStyle(text.parentElement).position==='absolute'||text.parentElement!==box&&cut(text.parentElement,box))continue;
        const range=document.createRange();range.selectNodeContents(text);
        const out=Math.max(0,...[...range.getClientRects()].filter(r=>r.width).map(r=>Math.max(edge.left-r.left,r.right-edge.right)));
        if(out>.5){note('« '+text.data.trim().slice(0,40)+' » sort de son cadre de '+Math.ceil(out)+' px');break}
      }
    }
    for(const card of document.querySelectorAll('.card,.sheet,.info,.warning')){
      const edge=card.getBoundingClientRect(),lost=[...card.querySelectorAll('*')].find(el=>{if(!visible(el)||getComputedStyle(el).position==='fixed'||cut(el.parentElement,card))return false;const r=el.getBoundingClientRect();return r.right>edge.right+1||r.left<edge.left-1});
      if(lost)note('« '+lost.textContent.trim().slice(0,40)+' » sort de sa carte');
    }
  });
  return wrong;
}

const browser=await createRequire(import.meta.url)('playwright').chromium.launch(),page=await browser.newPage(),text=await page.context().newCDPSession(page),problems=[];
await page.setContent('<!doctype html><html lang="fr"><head><style>'+css+'</style></head><body></body></html>');
await page.evaluate(()=>Promise.all([...document.fonts].map(font=>font.load())));
// Un métier pour chaque façon de parler : intervention, rendez-vous, mission.
for(const trade of ['plombier','coiffeur','graphiste']){
  const screens=everything(trade);
  for(const {width,loupe=1} of looks){
    await page.setViewportSize({width,height:844});await text.send('Page.setFontSizes',{fontSizes:{standard:16*loupe}});
    const wrong=[];
    for(let from=0;from<screens.length;from+=100)wrong.push(...await page.evaluate(measure,[screens.slice(from,from+100),from]));
    const label=trade+', '+width+' px'+(loupe>1?', texte agrandi':'')+' : rien ne dépasse, sur '+screens.length+' écrans';
    console.log((wrong.length?'  RATÉ  ':'  ok    ')+label);
    for(const line of wrong)problems.push(trade+', '+width+' px'+(loupe>1?', texte agrandi':'')+', '+line);
  }
}
await browser.close();
console.log(problems.length?'\nPROBLÈMES :\n- '+problems.join('\n- '):'\nAucun problème.');
if(problems.length)process.exitCode=1;
