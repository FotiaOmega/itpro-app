// Essais dans un vrai navigateur : l'application construite, un vrai serveur local et une base neuve à chaque essai.
// Rien ne touche ta base de développement. Plusieurs essais peuvent tourner en même temps.
// Playwright n'est pas une dépendance du projet : il doit être installé sur la machine.
import {optional} from '../../scripts/dev.mjs';
import {execFile,spawn} from 'node:child_process';
import {createHash,createHmac,randomBytes,randomInt,randomUUID} from 'node:crypto';
import {cpSync,existsSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {basename,join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {jpeg} from '../support/image.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url)),wrangler=join(root,'node_modules/.bin/wrangler');
const run=promisify(execFile),digest=text=>createHash('sha256').update(text).digest('hex');
export const captures=join(root,'outputs/navigateur');
export const sizes={
  ordinateur:{viewport:{width:1280,height:900}},
  // Un iPad debout : le menu du téléphone, mais deux colonnes.
  tablette:{viewport:{width:820,height:1180},isMobile:true,hasTouch:true},
  telephone:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}
};

export async function until(read,what,ms=20_000){
  for(const end=Date.now()+ms;;await new Promise(next=>setTimeout(next,80))){
    const value=await read();
    if(value)return value;
    if(Date.now()>end)throw Error('Attente dépassée : '+what);
  }
}
// Une personne ne lit pas une réponse en moins d'une demi-seconde : quand l'aide est à l'écran, le robot attend aussi.
// Sans cela, son appui suivant compterait comme un double appui, que l'application écarte.
const lastPress=new WeakMap();
// Les zones expliquées qui passent à l'écran, notées à chaque appui et à chaque capture : « tableau.mjs » vérifie ensuite qu'aucune explication n'a échappé à tous les essais.
const sights=new Set(),note=async page=>{for(const id of await page.evaluate(()=>[...document.querySelectorAll('[data-help]')].filter(el=>el.checkVisibility()).map(el=>el.dataset.help)).catch(()=>[]))sights.add(id)};
function humanPace(page){
  const locator=Object.getPrototypeOf(page.locator('body')),click=locator.click;
  if(click.paced)return;
  locator.click=async function(...options){
    const page=this.page(),left=(lastPress.get(page)??0)+450-Date.now();
    if(left>0)await page.waitForTimeout(left);
    const helped=await page.locator('.help-panel,.help-bar').count();
    // Ce qui entoure une commande se note quand elle est à l'écran, pas pendant qu'on l'attend.
    if(!options[0]?.force)await this.waitFor({timeout:options[0]?.timeout??15_000}).catch(()=>{});
    await note(page);await click.apply(this,options);
    if(helped)lastPress.set(page,Date.now());
  };
  locator.click.paced=true;
}
export const freePort=()=>new Promise((found,failed)=>{
  const probe=createServer().once('error',failed).listen(0,'127.0.0.1',()=>{const {port}=probe.address();probe.close(()=>found(port))});
});
function localBase(folder){
  const place=join(folder,'v3/d1/miniflare-D1DatabaseObject');
  const file=existsSync(place)&&readdirSync(place).find(name=>/^[0-9a-f]{64}\.sqlite$/.test(name));
  if(!file)throw Error('Base locale absente. Lance « npm run db:local ».');
  // Une écriture de l'essai ferme la base un court instant, et le serveur répond alors 503 : sans attendre le disque, cet instant ne se voit plus.
  const base=new DatabaseSync(join(place,file),{timeout:5000});base.exec('PRAGMA synchronous=OFF');return base;
}
// Une base vide et les deux comptes d'essai invités, dans un dossier temporaire.
// Une clé d'essai, connue de tous. Elle ouvre la double vérification de cette base jetable, et rien d'autre.
// En local, Wrangler ne lit dans « .dev.vars » que les clés obligatoires : celle-ci passe donc par « --var », comme tout réglage facultatif.
export const key=Buffer.alloc(32,7).toString('base64');
async function builtApp(folder,accounts,photos,vars){
  if(!existsSync(join(root,'dist/server/wrangler.json')))throw Error('Application non construite. Lance « npm run build ».');
  cpSync(join(root,'dist'),join(folder,'dist'),{recursive:true});
  // La configuration construite cherche les migrations à la racine du projet.
  cpSync(join(root,'drizzle'),join(folder,'drizzle'),{recursive:true});
  // Le rangement des photos n'est pas encore ouvert en ligne. Ici, Wrangler en fait un sur cet ordinateur, pour cet essai seulement.
  const settings=join(folder,'dist/server/wrangler.json'),[port,inspector]=[await freePort(),await freePort()];
  // « {ici} » dans un réglage : l'adresse de cet essai, connue seulement maintenant.
  vars=Object.fromEntries(Object.entries(vars).map(([name,value])=>[name,value.replace('{ici}','http://localhost:'+port)]));
  if(photos)writeFileSync(settings,JSON.stringify({...JSON.parse(readFileSync(settings,'utf8')),r2_buckets:[{binding:'PHOTOS',bucket_name:'photos-essai'}]}));
  writeFileSync(join(folder,'dist/server/.dev.vars'),Object.entries({COMPTES_AUTORISES:accounts.join(','),...vars}).map(([name,value])=>name+'='+value+'\n').join(''));
  const common=['--config',join(folder,'dist/server/wrangler.json'),'--local','--persist-to',join(folder,'etat')];
  await run(wrangler,['d1','migrations','apply','DB',...common],{cwd:folder,env:{...process.env,CI:'1'}});
  return {state:join(folder,'etat'),port,command:[wrangler,['dev',...common,'--ip','127.0.0.1','--port',String(port),'--inspector-port',String(inspector),'--show-interactive-dev-session','false',...Object.entries({CLE_DOUBLE_VERIFICATION:key,...Object.fromEntries(Object.entries(vars).filter(([name])=>optional.includes(name)))}).flatMap(([name,value])=>['--var',name+':'+value])]]};
}
// Le serveur de développement, avec ta base locale. Ses réglages sont propres à l'essai : ton fichier .dev.vars n'est ni lu ni changé.
async function devApp(folder,accounts,vars){
  const config=join(folder,'wrangler.jsonc'),port=await freePort();
  writeFileSync(config,readFileSync(join(root,'wrangler.jsonc'),'utf8').replace('"./worker/index.ts"',JSON.stringify(join(root,'worker/index.ts'))));
  writeFileSync(join(folder,'.dev.vars'),Object.entries({COMPTES_AUTORISES:accounts.join(','),...vars}).map(([name,value])=>name+'='+value+'\n').join(''));
  return {state:join(root,'.wrangler/state'),port,env:{CLOUDFLARE_VITE_WRANGLER_CONFIG_PATH:config},command:[join(root,'node_modules/.bin/vinext'),['dev','--port',String(port)]]};
}
// Lance l'application. « dev » : serveur de développement, le seul qui affiche les codes de connexion.
// « vars » : réglages de plus pour ce serveur, comme les clés de Turnstile. « photos » : avec leur rangement.
// « tries » : un port libre à l'instant peut être pris avant que le serveur ne s'en serve. L'essai en choisit alors d'autres.
// « whole » : Chromium complet. Le navigateur léger refuse toutes les notifications, même permises.
// « cameras » : une caméra et un micro de synthèse, et deux pages qui se voient sans passer par internet.
export async function launch({dev=false,vars={},photos=false,cameras=false,whole=false,accounts=['paul@exemple.fr','lea@exemple.fr'],tries=3}={}){
  const {chromium}=createRequire(import.meta.url)('playwright');
  const folder=mkdtempSync(join(tmpdir(),'burodepoche-essai-')),problems=[];
  const app=dev?await devApp(folder,accounts,vars):await builtApp(folder,accounts,photos,vars);
  const base='http://localhost:'+app.port,server=spawn(...app.command,{cwd:dev?root:folder,detached:true,env:{...process.env,...app.env}});
  let journal='';
  for(const stream of [server.stdout,server.stderr])stream.on('data',text=>{journal+=text});
  const stop=()=>{try{process.kill(-server.pid)}catch{}rmSync(folder,{recursive:true,force:true})};
  let browser,full,sqlite;
  try{
    // Une base absente se voit ici : le serveur s'arrête avec l'erreur, il ne gêne pas l'essai d'après.
    sqlite=localBase(app.state);
    await until(()=>{
      if(server.exitCode!==null)throw Error('Le serveur s’est arrêté.\n'+journal.slice(-1500));
      return fetch(base+'/').then(answer=>answer.ok,()=>false);
    },'démarrage du serveur',60_000);
    // En français, les champs de date s'affichent comme chez l'artisan.
    // Le navigateur léger ne sait pas demander l'accord d'une personne pour sa caméra : la vidéo s'essaie dans Chromium complet.
    browser=await chromium.launch({...((cameras||whole)&&{channel:'chromium'}),args:['--lang=fr-FR',...(cameras?['--use-fake-device-for-media-stream','--disable-features=WebRtcHideLocalIpsWithMdns']:[])],env:{...process.env,LANGUAGE:'fr_FR'}});
  }catch(error){
    stop();
    if(tries>1&&journal.includes('Address already in use'))return launch({dev,vars,photos,cameras,whole,accounts,tries:tries-1});
    throw error;
  }
  mkdirSync(captures,{recursive:true});
  // Ouvre une session dans un navigateur : le code reçu par e-mail n'est pas rejoué. Elle remplace celle qui y était.
  async function signIn(context,email){
    const token=randomBytes(32).toString('hex');
    sqlite.prepare('INSERT INTO accounts (id,email,created) VALUES (?,?,?) ON CONFLICT(email) DO NOTHING').run(randomUUID(),email,Date.now());
    sqlite.prepare('INSERT INTO sessions (id,account,expires) SELECT ?,id,? FROM accounts WHERE email=?').run(digest(token),Date.now()+3_600_000,email);
    await context.addCookies([{name:'__Host-session',value:token,url:base.replace('http:','https:'),httpOnly:true,secure:true,sameSite:'Strict'}]);
  }
  const pages=[];
  return {
    base,problems,sqlite,signIn,pages,
    journal:()=>journal,
    // Codes affichés par le serveur de développement.
    codes:email=>[...journal.matchAll(/Code de connexion pour (\S+) : (\d{8})/g)].filter(m=>m[1]===email).map(m=>m[2]),
    // Chromium complet, avec un profil normal : le seul qui sait installer une application.
    // Le navigateur léger de « visitor » répond toujours oui, même quand il manque les icônes.
    async fullBrowser(){return full=await chromium.launchPersistentContext(join(folder,'profil'),{channel:'chromium',locale:'fr-FR',args:['--lang=fr-FR','--enable-devtools-pwa-handler']})},
    check(condition,text){console.log((condition?'  ok    ':'  RATÉ  ')+text);if(!condition)problems.push(text)},
    // Ouvre un navigateur neuf. Avec une adresse, la session est déjà ouverte.
    // « expected » : message d'erreur attendu par l'essai. Le reste (« userAgent », par exemple) passe tel quel au navigateur.
    async visitor(email,{size='ordinateur',name=email?.split('@')[0]??'visiteur',expected,...more}={}){
      const context=await browser.newContext({...sizes[size],locale:'fr-FR',timezoneId:'Europe/Paris',acceptDownloads:true,...more});
      if(email)await signIn(context,email);
      const page=await context.newPage();
      page.setDefaultTimeout(15_000);pages.push({name:name+'-'+size,page});
      humanPace(page);
      page.on('pageerror',error=>problems.push(name+' : erreur de page, '+error.message));
      // Les refus attendus (connexion, conflit, champ invalide) ne sont pas des pannes.
      page.on('console',line=>{if(line.type()==='error'&&!/status of (401|409|412|422|429)/.test(line.text())&&!expected?.test(line.text()))problems.push(name+' : console, '+line.text().slice(0,250))});
      let shots=0;
      return {
        context,page,
        async capture(label,options={}){
          await still(page);await page.screenshot({path:join(captures,[name,size,String(++shots).padStart(2,'0'),label].join('-')+'.png'),...options});
          await note(page);
        },
        // Menu latéral sur ordinateur, barre du bas puis « Plus d’options » sur téléphone. « Rappels » dit aussi combien il en reste à faire.
        async open(label){
          if(size==='ordinateur')return page.locator('.side').getByRole('button',{name:new RegExp('^'+label+'( \\d+ à faire)?$')}).click();
          const bar=page.getByRole('navigation',{name:'Navigation principale'}).getByRole('button',{name:label,exact:true});
          if(await bar.count())return bar.click();
          await page.getByRole('button',{name:'Plus d’options'}).click();
          await page.getByRole('dialog').getByRole('button',{name:label,exact:true}).click();
        }
      };
    },
    async close(){
      // Tout est vérifié, mais le navigateur refuse parfois de s'éteindre : l'essai ne l'attend pas plus de vingt secondes.
      const stuck=await Promise.race([Promise.all([full?.close(),browser.close()]).then(()=>false),new Promise(done=>setTimeout(()=>done(true),20_000).unref())]);
      sqlite.close();stop();
      if(sights.size)writeFileSync(join(captures,'vues-'+basename(process.argv[1],'.mjs')+'.json'),JSON.stringify([...sights].sort()));
      console.log(problems.length?'\nPROBLÈMES :\n- '+problems.join('\n- '):'\nAucun problème.');
      if(problems.length)process.exitCode=1;
      if(stuck)process.exit();
    }
  };
}
// Une nouvelle connexion internet, dans la plage réservée aux exemples : la limite par minute d'un essai ne gêne pas le suivant.
// Seulement pour notre serveur : Cloudflare refuse une demande qui porte cet en-tête.
const ours=url=>url.hostname==='localhost'&&url.pathname.startsWith('/api/');
export async function newPlace(page){
  const part=()=>randomInt(65_536).toString(16),address='2001:db8:'+part()+':'+part()+'::1';
  await page.unroute(ours);
  await page.route(ours,route=>route.continue({headers:{...route.request().headers(),'cf-connecting-ip':address}}));
}
// L'identité légale d'une entreprise inventée. Le SIREN est fictif, sa clé est juste.
export const legal={kind:'issuer',rev:0,legal:'Léa Test',form:'EI',companyType:'',capital:'',siren:'123456782',address:'1 rue de l’Essai\n68000 Colmar',email:'lea@exemple.fr',tax:'franchise',vatId:'',debits:false,instructions:'Virement',mentions:'',prefix:'F-',initial:1,delay:30};
// Une fiche d'essai envoyée comme l'application le fait, avec la session ouverte dans la page.
export const post=(page,path,body)=>page.evaluate(async([path,body])=>{
  const {space}=await (await fetch('/api/records')).json(),answer=await fetch(path,{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json','X-App-Request':'manager','X-App-Space':space}});
  return {status:answer.status,...await answer.json().catch(()=>({}))};
},[path,body]);
// Une photo envoyée comme l'application le fait : la petite image, puis la grande. Demande « photos: true » au départ.
export async function snap(page,visit,when='before'){
  const status=await page.evaluate(async([visit,when,image])=>{
    const {space}=await (await fetch('/api/records')).json(),bytes=Uint8Array.from(atob(image),c=>c.charCodeAt(0)),facts=new URLSearchParams({id:crypto.randomUUID(),visit,when,at:new Date().toISOString(),mini:bytes.length});
    // La réponse se lit jusqu'au bout, sinon le navigateur garde la demande ouverte.
    const answer=await fetch('/api/photos?'+facts,{method:'POST',body:new Blob([bytes,bytes]),headers:{'Content-Type':'image/jpeg','X-App-Request':'manager','X-App-Space':space}});await answer.text();return answer.status;
  },[visit,when,jpeg.toString('base64')]);
  if(status!==200)throw Error('Photo refusée : '+status);
}
// La case de l'accord, à la dernière étape. Ce qu'elle engage est essayé dans « accord.mjs ».
export const consent=/J’accepte les conditions de la bêta/;
// Un espace prêt à servir. L'ouverture elle-même est essayée en détail dans « ouverture.mjs ».
export async function startCompany(site,page,{trade='Plombier',name='Martin Plomberie',contact='Léa Martin'}={}){
  const press=name=>page.getByRole('button',{name,exact:true}).click();
  await page.goto(site.base+'/');
  await page.getByRole('searchbox',{name:/Chercher un métier/}).fill(trade);
  await page.getByRole('radio',{name:trade,exact:true}).check();
  await press('Continuer');
  await page.getByRole('heading',{name:/Quels modules/}).waitFor();
  await press('Continuer');
  await page.getByLabel('Nom de l’entreprise').fill(name);
  await page.getByLabel('Ton prénom et ton nom').fill(contact);
  await page.getByLabel(consent).check();
  await press('Ouvrir mon espace');
  await page.getByRole('heading',{name:'Bonjour '+contact.split(' ')[0]}).waitFor();
}
// Allume des modules, comme la fenêtre « Métier et modules ». Leurs pages arrivent ensuite dans le menu.
export async function turnOn(page,...ids){
  const {company}=await page.evaluate(async()=>(await fetch('/api/records')).json());
  if((await post(page,'/api/company',{company:{...company,modules:[...new Set([...company.modules,...ids])]}})).status!==200)throw Error('Modules refusés : '+ids);
  await page.reload();await page.getByRole('heading',{name:/^Bonjour/}).waitFor();
}
// Rien ne dépasse sur le côté, et chaque commande se touche du doigt. Rend ce qui ne va pas.
export async function spill(page,widths=[390,360,320]){
  const wrong=[];
  for(const width of widths){
    await page.setViewportSize({width,height:844});
    wrong.push(...await page.evaluate(width=>{
      const root=document.querySelector('dialog[open] .sheet')??document.querySelector('main')??document.body,seen=el=>el.getClientRects().length&&!el.closest('details:not([open])>:not(summary),[data-help^="help."]');
      return [document.documentElement.scrollWidth>innerWidth+1&&width+' px : la page déborde',root.scrollWidth>root.clientWidth+1&&width+' px : la fenêtre déborde',
        ...[...root.querySelectorAll('button,a.btn,input:not([type=checkbox],[type=radio],[type=file]),select,textarea')].filter(el=>seen(el)&&el.getBoundingClientRect().height<(el.matches('.link,.iconbtn')?24:36)).map(el=>width+' px : trop petit, '+(el.getAttribute('aria-label')||el.innerText||el.name||el.tagName).slice(0,30))].filter(Boolean);
    },width));
  }
  return [...new Set(wrong)];
}
// Une fenêtre qui s'ouvre est à moitié transparente : une image ou un contrôle attend qu'elle soit immobile.
const still=page=>page.evaluate(()=>Promise.all(document.getAnimations().filter(one=>one.effect?.getComputedTiming().endTime<1e4).map(one=>one.finished.catch(()=>{}))));
// Ce qui est à l'écran, contrôlé par axe-core : la règle manquée et la commande en cause.
let tool='';
// « rules » : quelques règles seulement, au lieu de toutes.
export async function audit(page,faults,label,rules){
  tool||=readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'),'utf8');
  await page.waitForTimeout(300);await still(page);await page.evaluate(tool);
  const {violations}=await page.evaluate(rules=>axe.run(document,{resultTypes:['violations'],runOnly:rules?{type:'rule',values:rules}:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}),rules);
  for(const {id,nodes} of violations)faults.push(label+' : '+id+', '+nodes[0].html.slice(0,140)+(nodes.length>1?' et '+(nodes.length-1)+' autres':''));
}
// Une journée inventée : une cliente et ses travaux, envoyés comme l'application le fait.
export const dayOf=n=>new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris'}).format(new Date(Date.now()+n*864e5));
export const customer=(more={})=>({id:randomUUID(),rev:0,kind:'person',name:'Camille Durand',phone:'06 00 00 00 01',email:'camille@exemple.fr',plan:'Particulier',street:'3 rue des Lilas',city:'68100 Mulhouse',notes:'Digicode 12A',...more});
export const job=(who,label,more={})=>({id:randomUUID(),rev:0,kind:'visit',clientId:who.id,service:'custom',date:dayOf(0),time:'10:00',minutes:60,state:'plan',place:'onsite',price:98700,travel:0,parts:0,work:'',signature:'',signer:'',label,...more});
export async function put(page,...rows){for(const row of rows)if((await post(page,'/api/records',{row,remove:false})).status!==200)throw Error('Fiche refusée : '+(row.label??row.name))}
// Le téléphone se verrouille, ou l'artisan passe à autre chose. Puis il revient.
export const hide=(page,hidden)=>page.evaluate(hidden=>{
  for(const [name,value] of [['hidden',hidden],['visibilityState',hidden?'hidden':'visible']])Object.defineProperty(document,name,{value,configurable:true});
  document.dispatchEvent(new Event('visibilitychange'));
},hidden);
// Le client signe avec son doigt, au milieu de l'écran : le bouton « Aide » reste en bas.
export async function sign(page,place,label='Zone de signature'){
  const pad=place.getByLabel(label);await pad.evaluate(el=>el.scrollIntoView({block:'center'}));
  const box=await pad.boundingBox();
  await page.mouse.move(box.x+30,box.y+50);await page.mouse.down();
  for(let i=1;i<20;i++)await page.mouse.move(box.x+30+i*8,box.y+50+Math.sin(i/2)*20);
  await page.mouse.up();
}
// L'identité légale, demandée avant le premier devis ou la première facture. Le SIREN est fictif, sa clé est juste.
export async function identity(dialog,{legal='Léa Martin',address='1 rue de l’Essai\n68000 Colmar',vat=''}={}){
  await dialog.getByLabel('Statut').selectOption('EI');
  await dialog.getByLabel('Prénom et nom, sans la mention EI').fill(legal);
  await dialog.getByLabel('SIREN',{exact:true}).fill('123 456 782');
  await dialog.getByLabel('Adresse complète du siège').fill(address);
  await dialog.getByLabel('Régime de TVA').selectOption(vat?'tva':'franchise');
  if(vat)await dialog.getByLabel('Numéro de TVA français').fill(vat);
  await dialog.getByLabel('Premier numéro').fill('1');
  await dialog.getByLabel('Instructions de règlement').fill('Virement ou chèque');
}
// Un taux de TVA par ligne, dans un devis ou un brouillon de facture. Une ligne repliée s'ouvre d'une touche.
export async function rateLines(dialog,rates){
  await dialog.getByRole('combobox',{name:'Taux de TVA',exact:true}).selectOption({label:'Un taux par ligne'});
  for(const [name,rate] of Object.entries(rates)){
    const row=dialog.locator('.line-row',{hasText:name});
    if(await row.count())await row.click();
    await dialog.getByRole('combobox',{name:'TVA',exact:true}).selectOption(rate);
  }
}
// Ce que montre l'aide en ce moment : la consigne, la commande entourée, et si elle se voit vraiment, sans rien devant.
export function inSight(){
  const bar=document.querySelector('.help-bar'),el=document.querySelector('[data-pointed]');
  if(!bar)return null;
  // Sur ordinateur, la consigne est à droite : elle ne cache rien du menu, à gauche.
  const box=el?.getBoundingClientRect(),low=innerHeight,told=bar.getBoundingClientRect(),beside=!!box&&(box.right<=told.left||box.left>=told.right),head=el?.closest('.sheet-sticky')?0:el?.closest('dialog')?.querySelector('.sheet-sticky')?.getBoundingClientRect().bottom??0;
  const from=box&&Math.max(box.top,head),to=box&&Math.min(box.bottom,low,beside||el.closest('.mobile-nav,.headline')?low:told.top),hit=box&&to>from?document.elementFromPoint(box.left+box.width/2,(from+to)/2):null;
  return {screen:bar.dataset.screen,words:bar.querySelector('[role=status]')?.textContent.replace(/\s+/g,' ')??'',step:bar.querySelector('.help-step')?.textContent??'',done:[...bar.querySelectorAll('.ends button')].map(b=>b.textContent.trim()),
    mark:el?.dataset.help??'',seen:!!hit&&to-from>=Math.min(box.height,40)-1&&(el.contains(hit)||hit.contains(el))};
}
// Suit un guide « Fais-le avec moi » sans rien savoir de l'application : il lit la consigne, répond à la commande entourée, touche « Suite ».
// « answers » : une réponse par marque, un texte, « true » pour une case à cocher, ou un geste. Une case sans réponse se passe, un bouton se touche.
// Rend les consignes lues, les écrans traversés, les commandes que la consigne cachait, et la phrase de fin. Sans fin, « why » dit où il s'est arrêté.
// Le fichier d'un écran peut arriver juste après l'appui qui l'ouvre, et l'écran ne le dit qu'au bout de 150 millisecondes. Ce qui suit attend qu'il soit là.
export async function arrived(page){
  await page.waitForTimeout(200);
  await page.waitForFunction(()=>![...document.querySelectorAll('.waiting')].some(one=>one.checkVisibility()&&one.textContent.includes('Ouverture…')));
}
export async function followGuide(page,answers){
  const bar=page.locator('.help-bar'),read=[],hidden=[],screens=[];let last='',since=Date.now();
  const look=()=>page.evaluate(inSight);
  async function answer(target,value){
    if(typeof value==='function')return value(target);
    const field=await target.evaluate(el=>el.matches('input,select,textarea'))?target:target.locator('input,select,textarea').first();
    if(value===true)return field.check();
    if(await field.evaluate(el=>el.matches('select')))return field.selectOption(value);
    await field.fill(value);
  }
  while(Date.now()-since<6000){
    await page.waitForTimeout(130);
    const now=await look();
    // La première consigne arrive avec son écran.
    if(!now&&!read.length&&Date.now()-since<3000)continue;
    if(!now)return {read,screens,hidden,end:'',why:'la consigne a disparu'};
    if(!screens.includes(now.screen))screens.push(now.screen);
    if(now.done.length&&now.words)return {read,screens,hidden,end:now.words,offers:now.done};
    const key=now.step+now.words+now.mark,step=bar.getByRole('button',{name:/^(Suite|Passer)$/});
    if(!now.mark||!now.words||key===last)continue;
    // La commande arrive à l'écran juste après la consigne.
    if(!now.seen){await page.waitForTimeout(200);const again=await look();if(again?.mark===now.mark&&!again.seen)hidden.push(now.mark)}
    last=key;since=Date.now();read.push(now.words);
    const target=page.locator('[data-pointed]').first(),value=typeof answers==='function'?answers(now):answers[now.mark];
    if(value!==undefined){await answer(target,value);await page.waitForTimeout(200);const after=await look();if(!after||after.step+after.words+after.mark!==key)continue}
    // Une consigne arrivée toute seule se lit avant « Suite ».
    if(await step.count()){await page.waitForTimeout(420);await step.click()}
    else if(value===undefined)await target.click();
  }
  return {read,screens,hidden,end:'',why:'bloqué sur « '+last+' »'};
}
// « Je suis perdu » : l'écran dont parle l'aide, le prochain geste qu'elle donne, et les boutons qu'elle nomme sans qu'ils soient là.
export async function nextGesture(page){
  const dialog=page.locator('dialog[open]:not(.help-panel)'),panel=page.locator('.help-panel'),press=name=>panel.getByRole('button',{name,exact:true}).first().click();
  await arrived(page);await (await dialog.count()?dialog.last():page).getByRole('button',{name:'Aide',exact:true}).last().click();await panel.waitFor();
  const screen=await panel.getAttribute('data-screen');
  await press('Je suis bloqué ou perdu');await press('Je suis perdu');
  const words=(await panel.locator('p.info').innerText()).replace(/\s+/g,' ').replace(/^Le prochain geste : /,'');
  await press('Fermer l’aide');await panel.waitFor({state:'detached'});
  const shown=await page.evaluate(()=>{const frame=[...document.querySelectorAll('[data-frame]')].at(-1);return [frame.innerText,...[...frame.querySelectorAll('[aria-label]')].map(el=>el.getAttribute('aria-label'))].join(' | ').replace(/\s+/g,' ')});
  return {screen,words,absent:[...words.matchAll(/« (.*?) »/g)].map(([,name])=>name).filter(name=>!shown.includes(name))};
}
// Les zones expliquées que les essais ont eues à l'écran.
export const met=()=>new Set(readdirSync(captures).filter(file=>file.startsWith('vues-')).flatMap(file=>JSON.parse(readFileSync(join(captures,file),'utf8'))));
// Ce qu'un parcours de l'aide a observé : « tests/support/tableau.mjs » en fait le tableau de « docs/aide.md ».
export const observe=(name,facts)=>writeFileSync(join(captures,'aide-'+name+'.json'),JSON.stringify(facts,null,1));
// Un parcours raté laisse une trace claire et ferme toujours le serveur.
export async function journey(options,steps){
  const site=await launch(options);
  try{await steps(site)}
  catch(error){
    site.problems.push(String(error.message).split('\n').slice(0,5).join(' '));
    // Les pannes notées par le serveur, puis ce que chaque navigateur montrait à ce moment-là.
    for(const line of site.journal().split('\n').filter(l=>/panne|Error|SQLITE/i.test(l)).slice(-4))site.problems.push('serveur : '+line.trim().slice(0,300));
    for(const {name,page} of site.pages){const text=await page.locator('dialog[open],main,.toast').last().innerText({timeout:2000}).catch(()=>'');site.problems.push(name+' montrait : '+text.replace(/\s+/g,' ').slice(0,700))}
  }
  finally{await site.close()}
}
// Le code qu'une application de codes afficherait sur le téléphone. « shift » : trente secondes plus tôt ou plus tard.
// Le code d'avant se refuse dès la demi-minute suivante : trop près de la fin, l'essai attend qu'elle commence. Sinon, il échouerait une fois sur vingt.
export async function earlierCode(secret){
  const left=30_000-Date.now()%30_000;if(left<10_000)await new Promise(done=>setTimeout(done,left+300));
  return phoneCode(secret,-1);
}
export function phoneCode(secret,shift=0){
  let bits='';for(const c of secret)bits+='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5,'0');
  const step=Buffer.alloc(8);step.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30_000)+shift));
  const mac=createHmac('sha1',Buffer.from(bits.match(/.{8}/g).map(b=>parseInt(b,2)))).update(step).digest();
  return String((mac.readUInt32BE(mac.at(-1)&15)&0x7fffffff)%1e6).padStart(6,'0');
}
