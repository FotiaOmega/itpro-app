// Le tour de l'application : chaque écran s'ouvre dans un vrai navigateur, puis « Explique-moi cet écran » dit à quoi sert chaque commande.
// Les écrans de tous les jours s'ouvrent par de vrais gestes. Tous les autres viennent des scènes de « everything.mjs », posées dans la vraie application :
// un écran nouveau y entre tout seul. Un écran jamais vu, une commande sans explication ou une explication vide fait échouer le tour.
// Les nombres observés vont dans « outputs/navigateur/aide-tour.json » : le tableau de « docs/aide.md » en vient.
import {inSight,journey,legal,observe,phoneCode,post,snap,startCompany} from './outils.mjs';
import {current,versions} from '../../app/agreement.ts';
import {suggestions} from '../../app/company.ts';
import {fill,screenOf} from '../../app/help.ts';
import {screens} from '../../app/helpScreens.ts';
import {topics} from '../../app/helpTexts.ts';
import {newDraft,operations} from '../../app/invoicing.ts';
import {newDevice,newExpense,newPerson,newTask,newVisit,shift,today} from '../../app/model.ts';
import {accept,jobFrom,newQuote} from '../../app/quotes.ts';
import {trades} from '../../app/trades.ts';
import {readFileSync} from 'node:fs';
import {PDFDocument} from 'pdf-lib';
import {day as then,everything,shown as scenery} from '../support/everything.mjs';
import {jpeg,png} from '../support/image.mjs';

// Les gestes qui mènent à un écran, nommés par leur marque. « marque|texte » choisit la bonne ligne.
const page=id=>['home','calendar','clients','finance'].includes(id)?['page.'+id]:['nav.more','page.'+id];
const pages=['home','calendar','clients','finance','billing','tasks','devices','estimates','rates','settings'];
const job=label=>[...page('calendar'),'job.line|'+label],offer=(label,tab='En attente')=>[...page('estimates'),'quote.tabs|'+tab,'quote.line|'+label];
const bill=label=>[...page('billing'),'bill.line|'+label],line=label=>[...page('finance'),'journal.open','entry.line|'+label];
const ways={
  ...Object.fromEntries(pages.map(id=>[id,[page(id)]])),
  // Le soir, aujourd'hui n'a plus d'heure libre : la semaine suivante en a toujours.
  calendar:[page('calendar'),[...page('calendar'),(_,page)=>page.getByRole('button',{name:'Semaine suivante',exact:true}).click()],[...page('calendar'),'calendar.today']],
  finance:[page('finance'),[...page('finance'),'finance.tabs|Recettes'],[...page('finance'),'finance.tabs|Dépenses']],
  estimates:[page('estimates'),[...page('estimates'),'quote.tabs|Acceptés']],
  new:[['nav.add']],search:[['nav.search',dialog=>dialog.getByRole('searchbox').fill('Essai')]],more:[['nav.more']],install:[['nav.more','install.open']],
  contact:[[...page('clients'),'client.line|Mme Essai']],person:[['nav.add','new.person'],[...page('clients'),'client.line|Mme Essai','contact.edit']],
  import:[[...page('clients'),'clients.import']],device:[['nav.add','new.device'],[...page('devices'),'device.line']],
  visit:[['nav.add','new.visit'],[...job('Essai prévu'),'job.edit']],
  detail:['Essai prévu','Essai en cours','Essai fini','Essai réglé','Essai facturé'].map(job),
  report:[[...job('Essai en cours'),'job.finish']],photo:[[...job('Essai fini'),'photo.open']],print:[[...job('Essai fini'),'job.print']],
  message:[[...job('Essai prévu'),'job.message'],[...offer('Offre ouverte'),'quote.send']],
  diary:[[...page('calendar'),'diary.open'],[...job('Essai prévu'),'diary.open']],task:[['nav.add','new.task'],[...page('tasks'),'task.line']],remove:[[...job('Essai prévu'),'entry.remove']],
  estimate:[['nav.add','new.quote'],[...offer('Offre ouverte'),'quote.edit']],
  quote:[offer('Offre ouverte'),offer('Offre signée','Acceptés'),offer('Offre encaissée','Acceptés'),offer('Offre refusée','Refusés')],
  agreement:[[...offer('Offre ouverte'),'quote.agree']],deposit:[[...offer('Offre signée','Acceptés'),'quote.collect']],
  entry:[line('Essai réglé'),line('Offre encaissée')],undo:[[...line('Offre encaissée'),'entry.correct']],
  issuer:[[...page('settings'),'issuer.open'],[...page('billing'),'issuer.open']],draft:[[...page('billing'),'bill.prepare']],issue:[[...page('billing'),'bill.prepare','draft.save']],
  document:[bill('F-000001'),bill('F-000002')],rebate:[[...bill('F-000001'),'bill.rebate']],
  payment:[[...job('Essai fini'),'pay.new']],correct:[[...line('Essai réglé'),'entry.correct']],journal:[[...page('finance'),'journal.open']],
  expense:[['nav.add','new.expense']],year:[[...page('finance'),'finance.year']],service:[[...page('rates'),'rate.new']],prices:[[...page('rates'),'rate.prices']],travel:[[...page('rates'),'rate.travel']],
  company:[[...page('settings'),'settings.company']],modules:[[...page('settings'),'settings.modules']],backup:[[...page('settings'),'backup.open']],
  restore:[[...page('settings'),'restore.open']],handover:[[...page('settings'),'handover.open']],closing:[[...page('settings'),'closing.open']],security:[[...page('settings'),'security.open']]
};
// Ce qui n'apparaît qu'après un geste, ou dans un dossier particulier : la TVA, un fichier choisi, un agenda en conflit, une saisie en cours…
const write=(label,text)=>dialog=>dialog.getByLabel(label,{exact:true}).fill(text),choose=(name,value)=>dialog=>dialog.getByRole('combobox',{name,exact:true}).selectOption(value),tick=mark=>dialog=>dialog.locator('[data-help="'+mark+'"]').getByRole('checkbox').check();
const who=text=>dialog=>dialog.getByPlaceholder('Nom, ou début du nom').fill(text),give=(name,buffer,mimeType)=>dialog=>dialog.locator('input[type=file]').first().setInputFiles({name,buffer:Buffer.from(buffer),mimeType}),wait=mark=>(_,page)=>page.locator('[data-help="'+mark+'"]').first().waitFor();
const phrase='quatre mots pour ce contrôle',secret=async dialog=>{for(const field of await dialog.locator('input[type=password]').all())await field.fill(phrase)};let copy,secretKey;
const on=at=>async(_,page)=>{await page.clock.setFixedTime(at?new Date(at):new Date());await page.reload();await page.getByRole('heading',{name:/^Bonjour/}).waitFor()};
const another=(_,page)=>page.locator('[data-help="calendar.day"] button[aria-pressed=false]').first().click();
const quote=['nav.add','new.quote'],set=mark=>[...page('settings'),mark],contacts='Nom;Téléphone\nMme Essai;06 00 00 00 01\n'+Array.from({length:60},(_,i)=>'Client '+(i+1)+';06 11 00 00 '+String(i).padStart(2,'0')).join('\n')+'\n';
const agenda=day=>['BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT','UID:essai','DTSTART;TZID=Europe/Paris:'+day.replaceAll('-','')+'T080000','DTEND;TZID=Europe/Paris:'+day.replaceAll('-','')+'T180000','END:VEVENT','END:VCALENDAR'].join('\r\n');
const cases=[
  ['home',page('home')],['message',[...page('home'),'focus.chase']],
  ['estimate',[...quote,who('Mme')]],['estimate',[...quote,who('Mme Neuve'),write('Téléphone','06 00 00 00 01')]],
  ['estimate',[...quote,who('Mme Neuve'),write('Adresse','3 rue du Test'),write('Code postal et ville','68000 Colmar'),choose('Taux de TVA','1000'),write('Désignation 1','Pose')]],
  ['estimate',[...quote,who('Mme'),choose('Taux de TVA','')]],
  ['agreement',[...offer('Offre ouverte'),'quote.agree']],['agreement',[...offer('Offre avec TVA'),'quote.agree',tick('agree.written')]],['detail',[...offer('Offre signée','Acceptés'),'quote.plan','visit.save']],['quote',[...offer('Offre signée','Acceptés')]],['estimates',[...page('estimates'),'quote.tabs|En attente']],['detail',job('Essai à moitié rendu')],['undo',[...line('Offre facturée'),'entry.correct']],
  ['issuer',[...page('billing'),'issuer.open',choose('Statut','Société')]],['draft',[...page('billing'),'bill.prepare',tick('buyer.pro')]],
  ['diary',[...page('calendar'),'diary.open',give('agenda.ics',agenda(today()),'text/calendar'),wait('diary.forget')]],['calendar',page('calendar')],
  ['detail',[...page('clients'),'client.line|Mme Essai','job.line|Estimation d’essai']],['detail',job('Essai trop payé')],['correct',[...job('Essai trop payé'),'pay.refund']],['entry',line('Essai corrigé')],['payment',[...job('Essai fini'),'pay.new']],
  ['document',[...bill('F-000001'),'bill.credit']],['document',bill('F-000004')],['task',[...page('tasks'),'task.line|Rappel d’essai']],['service',[...page('rates'),'rate.line']],
  ['person',['nav.add','new.person',write('Nom ou raison sociale','Mme Partie'),'sheet.close']],['import',[...page('clients'),'clients.import',give('clients.csv',contacts,'text/csv'),wait('import.add')]],
  ['company',[...set('settings.company'),give('logo.png',png(900,900,[24,118,84]),'image/png'),wait('logo.remove')]],
  ['quote',[(_,page)=>page.evaluate(()=>{navigator.canShare=()=>true;navigator.share=async()=>{}}),...offer('Offre avec TVA'),wait('pdf.share')]],
  // L'année suivante, l'accueil réclame l'archive de celle-ci. Puis on revient à aujourd'hui.
  ['home',[on((+today().slice(0,4)+1)+'-01-05T10:00:00Z'),wait('focus.archive')]],
  // La copie se télécharge. Une fiche et le nom changent ensuite : le fichier a de quoi rendre.
  ['backup',[on(),...set('backup.open'),secret,'backup.make',wait('backup.download'),async(dialog,page)=>{const file=page.waitForEvent('download');await dialog.locator('[data-help="backup.download"]').click();copy=readFileSync(await (await file).path())}]],
  ['restore',[async(_,page)=>{
    const {rows,company}=await page.evaluate(async()=>(await fetch('/api/records')).json());
    const one=kind=>rows.find(row=>row.kind===kind);await post(page,'/api/records',{row:one('task'),remove:true});await post(page,'/api/records',{row:{...one('expense'),label:'Achat changé'},remove:false});await post(page,'/api/company',{company:{...company,name:'Martin Dépannage'}});await page.reload();await wait('nav.more')(_,page);
  },...set('restore.open'),dialog=>give('essai.arwetowa',copy,'application/octet-stream')(dialog),secret,'restore.check',wait('restore.add')]],
  ['handover',[...set('handover.open'),'handover.make',wait('handover.download')]],['closing',set('closing.open')],['security',[...set('security.open'),wait('security.start')]],['security',[...set('security.open'),wait('security.start'),'security.start',wait('security.link')]],
  // Le code se calcule ici comme sur un téléphone. « -1 » : le même ne sert pas deux fois, le suivant arrête la protection.
  ['security',[...set('security.open'),wait('security.start'),'security.start',wait('security.link'),async dialog=>{secretKey=(await dialog.locator('.secret').textContent()).replaceAll(' ','');await write('Code à 6 chiffres affiché par l’application',await phoneCode(secretKey,-1))(dialog)},'security.confirm',wait('security.done')]],
  ['security',[...set('security.open'),wait('security.stop')]],
  ['security',[...set('security.open'),wait('security.stop'),'security.stop',wait('security.end')]],
  ['settings',[...set('security.open'),wait('security.stop'),'security.stop',async dialog=>write('Code de ton application, ou code de secours',await phoneCode(secretKey,1))(dialog),'security.end',wait('security.start'),'sheet.close']],
  ['security',[(_,page)=>page.route('**/api/security',route=>route.abort('failed')),...set('security.open'),wait('security.retry'),(_,page)=>page.unroute('**/api/security')]],
  ['import',[...page('clients'),'clients.import',give('clients.csv',contacts,'text/csv'),wait('import.add'),(_,page)=>page.route('**/api/records',route=>route.abort('failed')),'import.add',wait('import.again')]],
  // Le téléphone s'éteint pendant un compte rendu, et l'application se ferme : le début est gardé, l'accueil le rappelle.
  ['home',[(_,page)=>page.unroute('**/api/records'),...job('Essai en cours'),'job.finish',write('Travail réalisé','Presque fini'),(_,page)=>page.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));location.reload()}),wait('focus.report')]],
  ['detail',['focus.report',wait('pocket.resume')]],
  ['home',[...page('home'),async(_,page)=>{await page.context().setOffline(true);await page.evaluate(()=>dispatchEvent(new Event('online')))},wait('nav.offline')]],
  ['detail',[...job('Essai prévu'),'job.finish',write('Travail réalisé','Fait'),'report.save',wait('pocket.send')]],
  // En dernier : l'agenda garde le jour choisi.
  ['calendar',[(_,page)=>page.context().setOffline(false),...page('calendar'),another]],['calendar',[...page('calendar'),'calendar.view|Mois']]
];
// Les écrans qui ne se touchent pas : la connexion, l'ouverture, une panne, un texte à accepter, un compte fermé.
const rare=['login','code','welcome','offline','pocket','outbox','asked','closed'];
const seats=[['plombier','Plombier'],['coiffeur','Coiffeur à domicile'],['graphiste','Graphiste'],['cas','Plombier']],seen={},shown=new Set();
const known=Object.keys(topics);
// Les scènes qui montrent ensemble chaque écran et chaque explication, sans en rejouer une pour rien. Celles d'un réseau coupé, d'un compte fermé ou d'un entraînement ont leurs gestes plus bas.
function casting(trade){
  everything(trade);
  const met=new Set(),cast=[],promised=new Set(),marksOf=html=>[...html.matchAll(/data-help="([^"]+)"/g)].map(([,id])=>id).filter(id=>!id.startsWith('help.'));
  const played=[...scenery].filter(([name])=>name.startsWith(trade+' ')).flatMap(([,list])=>list).filter(({alone,scene:{work:w,access,asked}})=>alone&&w&&access==='ready'&&!asked&&w.online&&!w.training&&!w.vault&&!w.statement&&!w.closed);
  for(const [id,list] of Map.groupBy(played,({scene})=>screenOf(scene))){
    const views=list.map(({scene,html})=>({id,scene,marks:marksOf(html)})),fresh=view=>new Set(view.marks.filter(mark=>!met.has(mark))).size;
    for(let first=true;;first=false){const best=views.reduce((a,b)=>fresh(b)>fresh(a)?b:a);if(!first&&!fresh(best))break;cast.push(best);best.marks.forEach(mark=>met.add(mark))}
    for(const {marks} of views)for(const mark of marks)if(topics[mark])promised.add(mark);
  }
  return {cast,promised};
}
// Ce que le serveur aurait envoyé pour cette scène.
const sent=({rows:{more,payments,...lists},company,book,marks,me,team,former,cashier,services,plan,photos},space)=>({space,version:'',closed:null,plan:plan?.sub??null,open:!!plan?.open,cashier,services,me,team,former,company,book,payments,marks:marks??undefined,
  agreements:versions.map(({version})=>({version,at:Date.parse(then+'T08:00:00Z')})),logos:{},...(photos&&{photos:photos.list,stored:photos.used}),rows:[...Object.values(lists),...Object.values(more)].flat()});
// Ouvre une page ou une fenêtre comme l'application le fait : par les fonctions que ses écrans se partagent.
const command=(page,name,...given)=>page.evaluate(([name,given])=>{
  const shell=document.querySelector('.shell');
  for(let at=shell[Object.keys(shell).find(key=>key.startsWith('__reactFiber$'))];at;at=at.return){const work=at.memoizedProps?.value;if(work?.show&&work.go)return void work[name](...given)}
  throw Error('Les fonctions de l’application sont introuvables');
},[name,JSON.parse(JSON.stringify(given))]);
// Des appuis faits dans la page même, car le tour en fait des milliers. Ceux du doigt et du clavier sont essayés dans « aide.mjs ».
function robot(){
  const painted=()=>new Promise(done=>requestAnimationFrame(()=>setTimeout(done))),drawn=el=>[...el.getClientRects()].some(box=>box.width>0&&box.height>0)&&getComputedStyle(el).visibility!=='hidden';
  const until=async(find,most=200)=>{for(let i=0;i<most;i++){const found=find();if(found)return found;await painted()}return null};
  const panel=()=>document.querySelector('.help-panel'),bar=()=>document.querySelector('.help-bar'),named=b=>(b.getAttribute('aria-label')??(b.querySelector('.grow')?.firstChild??b).textContent).trim();
  // Dans l'aide seulement : la fiche dessous a parfois un bouton du même nom.
  const press=async(text,most)=>{const button=await until(()=>[...(panel()??bar())?.querySelectorAll('button')??[]].find(b=>drawn(b)&&named(b)===text),most);button?.click();await painted();return !!button};
  const open=async()=>{(await until(()=>[...document.querySelectorAll('[data-help="help.open"]')].filter(drawn).at(-1))).click();await until(panel)};
  window.robot={painted,drawn,until,panel,bar,named,press,open,rows:()=>[...panel()?.querySelectorAll('.actionrows button')??[]]};
}

const {cast,promised}=casting('plombier'),stages=['scene0','scene1','scene2'],blank=await PDFDocument.create();blank.addPage();const paper=Buffer.from(await blank.save());
// Avec le rangement des photos, fermé en ligne pour l'instant : leurs écrans et leur aide se lisent aussi.
await journey({photos:true,accounts:[...seats.map(([id])=>id+'@exemple.fr'),'rare@exemple.fr',...stages.map(id=>id+'@exemple.fr')]},async site=>{
  const {check}=site,missing=Object.keys(screens).filter(id=>!ways[id]&&!rare.includes(id)&&!cast.some(one=>one.id===id));
  check(!missing.length,'chaque écran a un chemin'+(missing.length?' : il manque '+missing.join(', '):''));
  async function visit(email,options){
    const seat=await site.visitor(email,{size:'telephone',...options});
    await seat.context.addInitScript('window.look='+inSight+';('+robot+')()');
    return seat;
  }
  // Un écran se lit quand plus rien ne bouge : aucune fiche demandée ou envoyée, aucun PDF en préparation, et deux lectures de suite identiques.
  function watch(page){
    const waiting=new Set();page.on('request',one=>{if(new URL(one.url()).pathname.startsWith('/api/'))waiting.add(one)});for(const event of ['requestfinished','requestfailed'])page.on(event,one=>waiting.delete(one));
    return async()=>{
      let before;
      for(const end=Date.now()+8000;Date.now()<end;){await page.waitForTimeout(60);const now=await page.locator('body').innerText();if(!waiting.size&&now===before&&!now.includes('Préparation du PDF'))return;before=now}
      throw Error('l’écran change sans arrêt'+[...waiting].map(one=>' ; en attente : '+one.method()+' '+one.url()).join(''));
    };
  }
  // Lit l'écran ouvert : les zones que l'aide y voit, les commandes sans explication, et celles que le bouton « Aide » cacherait.
  async function read(page,id,trade,sizes=[[1280,800],[320,568],[390,844]]){
    const {marks,bare}=await page.evaluate(known=>{
      const root=[...document.querySelectorAll('[data-frame]')].at(-1),shut=el=>{for(let d=el.closest('details');d;d=d.parentElement?.closest('details'))if(!d.open&&!d.querySelector(':scope>summary')?.contains(el))return true;return false};
      const {drawn}=window.robot,mark=el=>el.closest('[data-help]')?.dataset.help??'';
      return {marks:[...new Set([...root.querySelectorAll('[data-help]')].filter(el=>shut(el)||drawn(el)).map(el=>el.dataset.help))].filter(id=>!id.startsWith('help.')),
        bare:[...root.querySelectorAll('button,a,input,select,textarea,summary')].filter(el=>drawn(el)&&!mark(el).startsWith('help.')&&!known.includes(mark(el))).map(el=>el.tagName.toLowerCase()+' « '+(el.getAttribute('aria-label')||el.innerText||el.name||'').slice(0,40)+' »')};
    },known);
    // Une fois amenée à l'écran, aucune commande n'est derrière « Aide » : ordinateur, petit téléphone, puis téléphone courant.
    const hidden=[];
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      // Au premier regard, « Aide » ne mord sur aucun bouton principal. En bas de l'écran, elle ne mord sur rien.
      hidden.push(...await page.evaluate(width=>{
        const {drawn}=window.robot,root=[...document.querySelectorAll('[data-frame]')].at(-1),help=[...document.querySelectorAll('[data-help="help.open"]')].filter(drawn).at(-1),dock=help?.closest('.help-dock');
        if(!dock)return [];
        const frame=root.closest('dialog')??document.scrollingElement,full=getComputedStyle(dock).backgroundColor!=='rgba(0, 0, 0, 0)',found=[];
        const look=(where,list)=>{
          const button=help.getBoundingClientRect(),band=dock.getBoundingClientRect();
          for(const el of list)if(!el.closest('[data-help^="help."]')&&drawn(el)&&!el.closest('details:not([open])>:not(summary)')){
            const box=el.getBoundingClientRect(),meets=a=>Math.min(box.right,a.right)-Math.max(box.left,a.left)>1&&Math.min(box.bottom,a.bottom)-Math.max(box.top,a.top)>1;
            // Ce qui glisse sous une bande pleine est hors de l'écran, pas à moitié couvert.
            const under=full&&meets(band)&&!el.contains(document.elementFromPoint(Math.max(box.left,band.left)+4,(Math.max(box.top,band.top)+Math.min(box.bottom,band.bottom))/2));
            if(under?where==='en bas':meets(button))found.push(width+' px, '+where+' : '+(el.getAttribute('aria-label')||el.innerText||el.name||el.tagName).slice(0,40));
          }
        };
        frame.scrollTo({top:0,behavior:'instant'});look('au départ',root.querySelectorAll('.btn.primary'));
        frame.scrollTo({top:frame.scrollHeight,behavior:'instant'});look('en bas',root.querySelectorAll('button,a,input,select,textarea,summary'));
        // Le bouton qui finit une fenêtre est dans la même bande qu'« Aide » : ses bords ne dépassent pas de la ligne du haut.
        const last=root.querySelector(':scope .sheet-body>.btn:last-child,:scope .sheet-body>form:last-child>:is(.btn,.footer):last-child');
        if(last&&full&&drawn(last)){const box=last.getBoundingClientRect(),band=dock.getBoundingClientRect(),over=Math.round(band.top-box.top);if(over>0)found.push(width+' px, au-dessus de la bande de '+over+' px : '+last.innerText.slice(0,40)+' ('+Math.round(box.height)+' px de haut)')}
        return found;
      },width));
      hidden.push(...await page.evaluate(width=>[...[...document.querySelectorAll('[data-frame]')].at(-1).querySelectorAll('button,a,input,select,textarea,summary')].filter(el=>{
        // Une liste repliée garde ses mesures : ce qu'elle contient ne se voit pas encore.
        if(!el.getClientRects().length||el.closest('[data-help^="help."],details:not([open])>:not(summary)'))return false;
        el.scrollIntoView({block:'center',behavior:'instant'});
        const box=el.getBoundingClientRect(),top=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);
        return !!top?.closest('.help-dock,[data-help^="help."]')&&!el.contains(top);
      }).map(el=>width+' px : '+(el.getAttribute('aria-label')||el.innerText||el.name||el.tagName).slice(0,40)),width));
    }
    // L'aide parle du bon écran, puis « Voir la liste » ouvre une explication par zone.
    const {title,at,asks,answers}=await page.evaluate(async()=>{
      const {painted,until,panel,bar,press,open,rows}=window.robot,answers=[];
      await open();
      const title=panel().querySelector('h2').textContent,at=panel().dataset.screen,asks=panel().querySelectorAll('.actionrows:first-of-type button').length;
      await press('Explique-moi cet écran');await press('Voir la liste');await until(panel);
      for(let i=0;i<rows().length;i++){
        const name=rows()[i].querySelector('.grow').firstChild.textContent;
        rows()[i].click();await painted();
        answers.push({name,same:panel().querySelector('h2').textContent===name,words:(panel().querySelector('.help-answer,.help-body p')?.textContent??'').trim().length});
        await press('Retour');
      }
      await press('Fermer l’aide');await until(()=>!panel());await press('Quitter l’exploration');await until(()=>!bar());
      return {title,at,asks,answers};
    });
    const wanted=screens[id].title;
    if(at!==id||typeof wanted==='string'&&title!==fill(wanted,trade).trim())check(false,trade+', '+id+' : l’aide parle de « '+title+' » ('+at+')');
    // « Montre-moi », une fois par explication : elle se trouve avec les mots de l'écran, la bonne commande est entourée et rien ne la cache.
    const listed=marks.filter(mark=>known.includes(mark)),fresh=listed.filter(mark=>!shown.has(mark));fresh.forEach(mark=>shown.add(mark));
    const lost=await page.evaluate(async list=>{
      const {painted,until,panel,bar,press,open,rows,named}=window.robot,lost=[];
      for(const {id,title,label} of list){
        await open();await press('Chercher autre chose');
        const box=panel().querySelector('input[type=search]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(box,title);box.dispatchEvent(new Event('input',{bubbles:true}));await painted();
        const row=rows().find(b=>named(b)===label);
        if(!row){lost.push('« '+title+' » ne se trouve pas avec les mots de l’écran');await press('Fermer l’aide');await until(()=>!panel());continue}
        row.click();await painted();
        if(!await press('Montre-moi',2)){lost.push('« '+title+' » est à l’écran, sans « Montre-moi »');await press('Fermer l’aide');await until(()=>!panel());continue}
        const right=()=>{const now=window.look();return now?.mark===id&&now.seen&&now.words.startsWith('C’est ici')};
        if(!await until(right,45)){const now=window.look();lost.push('« Montre-moi » rate « '+title+' » : '+(now?.mark?now.mark+(now.seen?', ':' caché, ')+now.words.slice(0,60):'rien d’entouré'))}
        await press('C’est bon');await until(()=>!bar());
      }
      return lost;
    },fresh.map(id=>({id,title:fill(topics[id].title,trade),label:fill(topics[id].ask??topics[id].title,trade).trim()})));
    const silent=answers.filter(a=>!a.same||a.words<15).map(a=>a.name),kept=seen[id]??={marks:[],asks:0,opened:0};
    kept.marks=[...new Set([...kept.marks,...listed])];kept.asks=Math.max(kept.asks,asks);kept.opened+=answers.length;
    if(bare.length||hidden.length||silent.length||lost.length||answers.length!==listed.length)check(false,trade+', '+id+' : '+[...lost,hidden.length&&'caché par « Aide » : '+hidden.join(', '),bare.length&&'sans explication : '+bare.join(', '),silent.length&&'explication vide : '+silent.join(', '),answers.length!==listed.length&&answers.length+' lignes pour '+listed.length+' zones'].filter(Boolean).join(' ; '));
    return answers.length;
  }
  // Un dossier qui a de tout : un rendez-vous, un devis et une facture dans chaque état.
  async function fillSpace(page,trade,special){
    const save=async(path,body)=>{const {status,message,...rest}=await post(page,path,body);if(status!==200)throw Error('Fiche d’essai refusée : '+status+' '+message);return rest};
    const keep=async row=>(await save('/api/records',{row,remove:false})).row,firm=await page.evaluate(async()=>(await (await fetch('/api/records')).json()).company);
    const day=today(),has=id=>firm.modules.includes(id),{company}=await save('/api/company',{company:{...firm,travel:2500,services:[...firm.services,...suggestions(firm)].slice(1)}}),{item:issuer}=await save('/api/records',{billing:{action:'seller',value:legal}});
    const client=await keep({...newPerson(),name:'Mme Essai',phone:'06 00 00 00 01',email:'essai@exemple.fr',street:'2 rue du Test',city:'68000 Colmar'});
    const work=(label,state,more={})=>keep({...newVisit(day,client.id),label,state,place:company.place??'onsite',price:20000,work:state==='fini'?'Fait':'',...more});
    await work('Essai prévu','plan');await work('Essai en cours','actif',{time:'10:00'});await work('Essai oublié','plan',{date:shift(day,-3)});const shot=await work('Essai fini','fini',{time:'11:00'});for(const when of ['before','after'])await snap(page,shot.id,when);
    const paid=await work('Essai réglé','fini',{time:'14:00'}),billed=await work('Essai facturé','fini',{time:'15:00'});
    await save('/api/records',{payment:{action:'take',seq:1,target:paid.id,rev:paid.rev,day,method:'Espèces',amount:20000,rate:0}});
    const {item:draft}=await save('/api/records',{billing:{action:'draft',value:newDraft(billed,client,issuer,day),visitRev:billed.rev,issuerRev:issuer.rev}});
    await save('/api/records',{billing:{action:'issue',visitId:billed.id,visitRev:billed.rev,draftRev:draft.rev,issuerRev:issuer.rev,day,seq:1,confirmed:true}});
    const quote=(label,more={})=>keep({...newQuote(company,day,client.id,issuer),label,lines:[{label,qty:1,unit:30000,rate:0}],deposit:30,withdrawal:'services',...more});
    const agree=async label=>keep(accept(await quote(label,{date:shift(day,-30)}),{accepted:shift(day,-20),signer:client.name,signature:'M10,10L30,30L50,20'},issuer,client));
    await quote('Offre ouverte');const refused=await quote('Offre refusée');await keep({...refused,refused:day});await agree('Offre signée');
    const {id}=await agree('Offre encaissée');
    await save('/api/records',{deposit:{action:'take',seq:2,quote:id,day,method:'Virement',amount:9000,bill:{seq:2,buyer:client.name,address:'2 rue du Test\n68000 Colmar',business:false,buyerSiren:'',buyerVat:'',purchase:'',operation:operations[0]}}});
    await keep({...newTask(day,client.id,'Rappel d’essai')});await keep({...newExpense(day),label:'Achat d’essai',amount:4290});
    if(trades[trade].follow&&has('devices'))await keep({...newDevice(client.id),label:'Objet d’essai',serial:'AB-123',maintenance:day,warranty:day});
    if(special){
      // Une facture payée puis baissée : il y a de l'argent à rendre. Un règlement corrigé, un autre de l'année passée, un devis sans réponse, une estimation. La TVA arrive en dernier.
      await keep({...(await quote('Offre à relancer',{date:shift(day,-9)}))});await work('Estimation d’essai','devis');
      const extra=await work('Essai trop payé','fini',{time:'16:00'}),{item:second}=await save('/api/records',{billing:{action:'draft',value:newDraft(extra,client,issuer,day),visitRev:extra.rev,issuerRev:issuer.rev}});
      const {item:made}=await save('/api/records',{billing:{action:'issue',visitId:extra.id,visitRev:extra.rev,draftRev:second.rev,issuerRev:issuer.rev,day,seq:3,confirmed:true}}),take=(seq,row,more={})=>save('/api/records',{payment:{action:'take',seq,target:row.id,rev:row.rev,day,method:'Chèque',amount:20000,rate:0,...more}});
      await take(3,extra);await save('/api/records',{billing:{action:'rebate',visitId:extra.id,visitRev:extra.rev,invoiceId:made.id,day,seq:4,reason:'Remise d’essai',confirmed:true,amounts:[{rate:0,amount:5000}]}});
      // De l'argent rendu sans avoir, puis un acompte déjà déduit d'une facture finale.
      const half=await work('Essai à moitié rendu','fini',{time:'18:00'}),{item:third}=await save('/api/records',{billing:{action:'draft',value:newDraft(half,client,issuer,day),visitRev:half.rev,issuerRev:issuer.rev}});
      await save('/api/records',{billing:{action:'issue',visitId:half.id,visitRev:half.rev,draftRev:third.rev,issuerRev:issuer.rev,day,seq:5,confirmed:true}});await take(4,half);await save('/api/records',{payment:{action:'refund',seq:5,target:half.id,rev:half.rev,day,method:'Chèque',amount:5000,reason:'Geste d’essai'}});
      const sold=await agree('Offre facturée'),{item:advance}=await save('/api/records',{deposit:{action:'take',seq:6,quote:sold.id,day,method:'Virement',amount:9000,bill:{seq:6,buyer:client.name,address:'2 rue du Test\n68000 Colmar',business:false,buyerSiren:'',buyerVat:'',purchase:'',operation:operations[0]}}});
      const built=await keep({...jobFrom(sold,day),state:'fini',work:'Fait'}),{item:fourth}=await save('/api/records',{billing:{action:'draft',value:newDraft(built,client,issuer,day,sold,advance),visitRev:built.rev,issuerRev:issuer.rev}});
      await save('/api/records',{billing:{action:'issue',visitId:built.id,visitRev:built.rev,draftRev:fourth.rev,issuerRev:issuer.rev,day,seq:7,confirmed:true,prepaid:9000}});
      const wrong=await work('Essai corrigé','fini',{time:'17:00'});await take(7,wrong);await save('/api/records',{payment:{action:'cancel',seq:8,target:wrong.id,original:7,reason:'Mauvais montant'}});
      const last=(+day.slice(0,4)-1)+'-06-15';await take(9,await work('Essai de l’an passé','fini',{date:last}),{day:last});
      await save('/api/records',{billing:{action:'seller',value:{...issuer,tax:'tva',vatId:'FR00123456782'}}});await quote('Offre avec TVA',{lines:[{label:'Offre avec TVA',qty:1,unit:30000,rate:1000}]});
    }
    await page.reload();await page.getByRole('heading',{name:/^Bonjour/}).waitFor();
  }
  // « tour.mjs plombier rare » ne joue que ces personnes.
  const only=process.argv.slice(2),plays=who=>!only.length||only.includes(who);
  await Promise.all([...seats.filter(([seat])=>plays(seat)).map(async([seat,name])=>{
    const special=seat==='cas',trade=special?'plombier':seat,{page,capture}=await visit(seat+'@exemple.fr',{name:'tour-'+seat,expected:special?/ERR_FAILED|ERR_INTERNET_DISCONNECTED/:undefined}),dialog=page.locator('dialog[open]:not(.help-panel)'),settled=watch(page);
    async function tap(step){
      if(typeof step==='function')return step(dialog,page);
      const [mark,text]=step.split('|'),all=page.locator('[data-frame]').last().locator('[data-help="'+mark+'"]').filter({visible:true}),spot=(text?all.filter({hasText:text}):all).first();
      await (await spot.evaluate(el=>el.matches('button,a,summary'))?spot:spot.locator('button',text?{hasText:text}:{}).first()).click();
    }
    let at='le départ',screensSeen=0,opened=0;
    try{
      await startCompany(site,page,{trade:name});await fillSpace(page,trade,special);
      for(const [id,list] of special?cases.map(([id,way])=>[id,[way]]):Object.entries(ways)){
        if(!trades[trade].follow&&['devices','device'].includes(id))continue;
        for(const way of list){
          // Un métier sans module Matériel n'a pas ce chemin.
          at=id+' ('+way.map(step=>typeof step==='string'?step:'…').join(', ')+')';
          for(let i=0;i<6&&await dialog.count();i++){const drop=dialog.last().getByRole('button',{name:'Abandonner'});await (await drop.count()?drop:dialog.last().locator('.sheet-head [data-help="sheet.close"]')).click();await page.waitForTimeout(40)}
          for(const step of way){await tap(step);await settled()}
          opened+=await read(page,id,trade);
        }
        screensSeen++;
      }
      check(true,(special?'cas particuliers : '+screensSeen+' états':name+' : '+screensSeen+' écrans')+' ouverts, '+opened+' explications lues');
    }catch(error){await capture('arret');if(process.env.VOIR)console.log(await dialog.last().ariaSnapshot().catch(()=>''));check(false,name+', '+at+' : '+String(error.message).split('\n').slice(0,3).join(' '))}
  }),...stages.filter(plays).map(async(seat,part)=>{
    const {page,capture}=await visit(seat+'@exemple.fr',{name:'tour-'+seat,expected:/Failed to load|status of \d+/}),settled=watch(page);let at='le départ',opened=0;
    const own=cast.filter((_,i)=>i%stages.length===part);
    try{
      await startCompany(site,page,{trade:'Plombier'});
      const {space}=await page.evaluate(async()=>(await fetch('/api/records')).json());let scene;
      await page.route('**/api/records*',route=>route.request().method()==='GET'?route.fulfill({json:route.request().url().includes('session=1')?{space}:sent(scene.work,space)}):route.abort('failed'));
      await page.route('**/api/files*',route=>route.fulfill({contentType:'application/pdf',body:paper}));await page.route('**/api/photos*',route=>route.fulfill({contentType:'image/jpeg',body:jpeg}));
      await page.clock.setFixedTime(new Date(then+'T09:00:00Z'));
      for(const one of own){
        ({scene}=one);at=one.id+(scene.panel?' ('+scene.panel.type+')':'');
        await page.reload();await page.locator('.shell').waitFor();
        if(scene.work.page!=='home'||scene.work.view)await command(page,'go',scene.work.page,scene.work.view);
        if(scene.panel)await command(page,'show',scene.panel);
        await settled();
        opened+=await read(page,one.id,'plombier');
      }
      check(true,'scènes : '+own.length+' écrans ou états ouverts, '+opened+' explications lues');
    }catch(error){await capture('arret');check(false,seat+', '+at+' : '+String(error.message).split('\n').slice(0,3).join(' '))}
  }),(async()=>{
    if(!plays('rare'))return;
    const {page,context,capture}=await visit('rare@exemple.fr',{name:'tour-rare',expected:/ERR_FAILED/,userAgent:'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'}),trade='plombier',settled=watch(page);let at='',states=0;
    const reach=async(id,wait,sizes)=>{at=id;await wait.waitFor();await settled();await read(page,id,trade,sizes);states++},press=name=>page.getByRole('button',{name,exact:true}).click(),zone=mark=>page.locator('[data-help="'+mark+'"]').filter({visible:true}).first();
    try{
      // Le code n'est demandé qu'après un vrai envoi : ici, le serveur dit seulement qu'il en attend un.
      const session=await context.cookies();await context.clearCookies();
      await page.goto(site.base+'/');await reach('login',page.getByLabel(/adresse e-mail/i).first());
      await page.route('**/api/records',route=>route.fulfill({status:401,json:{message:'Connexion requise.',code:true}}));
      await page.reload();await reach('code',page.getByLabel(/Code à 8 chiffres/));
      await page.route('**/api/login/verify',route=>route.fulfill({json:{second:true}}));await page.getByLabel(/Code à 8 chiffres/).fill('12345678');await press('Se connecter');
      await reach('code',zone('login.second'));await page.unroute('**/api/login/verify');await page.unroute('**/api/records');
      await context.addCookies(session);await page.reload();await reach('welcome',page.getByRole('searchbox',{name:/Chercher un métier/}));
      await page.getByRole('searchbox',{name:/Chercher un métier/}).fill('Plombier');await page.getByRole('radio',{name:'Plombier',exact:true}).check();await press('Continuer');await reach('welcome',page.getByRole('heading',{name:/Quels modules/}));
      await press('Continuer');await reach('welcome',zone('agreement.box'));
      await startCompany(site,page,{trade:'Plombier'});await reach('home',zone('home.try'));
      await page.setViewportSize({width:1280,height:800});await reach('home',zone('nav.profile'),[[1280,800]]);await page.setViewportSize({width:390,height:844});
      await zone('home.try').click();await page.getByRole('button',{name:'Arrêter le guide'}).click();await reach('home',zone('training.quit'));
      await zone('nav.add').click();await page.locator('dialog[open] [data-help="new.quote"]').click();await reach('estimate',page.locator('dialog[open] [data-help="training.quit"]'));await page.locator('dialog[open] [data-help="training.quit"]').click();
      await zone('nav.more').click();await page.locator('dialog[open] [data-help="page.devices"]').click();await reach('devices',zone('new.person'));await zone('nav.add').click();await page.locator('dialog[open] [data-help="new.device"]').click();await reach('device',page.locator('dialog[open] [data-help="new.person"]'));await page.locator('dialog[open] [data-help="sheet.close"]').first().click();
      await page.evaluate(()=>dispatchEvent(Object.assign(new Event('beforeinstallprompt',{cancelable:true}),{prompt:async()=>{}})));await zone('nav.more').click();await zone('install.open').click();await reach('install',zone('install.button'));
      // Un devis avant les informations légales.
      const firm=await page.evaluate(async()=>(await (await fetch('/api/records')).json()).company),client={...newPerson(),name:'Mme Essai',phone:'06 00 00 00 03',street:'2 rue du Test',city:'68000 Colmar'};await post(page,'/api/records',{row:client,remove:false});await post(page,'/api/records',{row:{...newQuote(firm,today(),client.id,null),label:'Offre sans identité',lines:[{label:'Pose',qty:1,unit:30000,rate:0}]},remove:false});
      await page.reload();await zone('nav.more').click();await page.locator('dialog[open] [data-help="page.estimates"]').click();await zone('quote.line').click();await reach('quote',zone('quote.issuer'));
      await post(page,'/api/records',{row:{...newVisit(today(),client.id),label:'Premier rendez-vous',price:20000},remove:false});await page.reload();await reach('home',zone('job.start'));
      // Toutes les fiches sur l'appareil : un changement attend, puis la fiche change aussi ailleurs, puis tout est parti.
      const set=async()=>{await zone('nav.more').click();await page.locator('dialog[open] [data-help="page.settings"]').click()},shut=()=>page.locator('dialog[open]:not(.help-panel) [data-help="sheet.close"]').first().click();
      await set();await zone('vault.keep').click();await reach('settings',zone('vault.stop'));
      await page.route('**/api/records',route=>route.request().method()==='POST'?route.abort('failed'):route.continue());
      await zone('page.clients').click();await zone('client.line').click();await zone('contact.edit').click();await page.locator('dialog[open]').getByLabel('Adresse',{exact:true}).fill('5 rue de la Cave');await zone('client.save').click();await zone('contact.edit').waitFor();await shut();
      await zone('outbox.open').click();await reach('outbox',zone('outbox.drop'));await shut();
      site.sqlite.prepare("UPDATE records SET revision=revision+1,payload=json_set(payload,'$.rev',revision+1,'$.street','6 rue du Bureau') WHERE id=?").run(client.id);
      await page.unroute('**/api/records');await page.reload();await page.locator('.network .warning').waitFor();await reach('home',zone('outbox.open'));
      await zone('outbox.open').click();await reach('outbox',zone('outbox.send'));await zone('outbox.send').click();await reach('outbox',page.getByText('Tout est envoyé'));await shut();
      await set();await zone('vault.stop').click();await zone('vault.keep').waitFor();await zone('page.home').click();
      // Une photo que le serveur refuse : elle attend la décision de l'artisan.
      await page.route('**/api/photos?*',route=>route.fulfill({status:422,json:{message:'Une fiche garde 12 photos au plus. Efface celles qui ne servent pas.'}}));
      await page.locator('.vline').first().click();await page.locator('[data-help="photo.before"] input').setInputFiles({name:'essai.jpg',mimeType:'image/jpeg',buffer:jpeg});await page.locator('.photo-mark',{hasText:'Retenue'}).waitFor();
      await zone('photo.open').click();await reach('photo',zone('photo.retry'));await shut();await zone('outbox.open').click();await reach('outbox',zone('photo.drop'));await zone('photo.drop').click();await page.getByText('Tout est envoyé').waitFor();await shut();await page.unroute('**/api/photos?*');
      // Le réseau manque : la journée gardée sur l'appareil, le compte rendu écrit sur place, puis l'écran sans rien de gardé.
      await page.route('**/api/records',route=>route.abort('failed'));await page.reload();await reach('pocket',zone('pocket.finish'));await zone('pocket.finish').click();await reach('pocket',zone('pocket.save'));await zone('pocket.back').click();await zone('pocket.photos').click();await reach('pocket',zone('photo.before'));await zone('pocket.back').click();
      await page.evaluate(()=>{localStorage.clear();location.reload()});await reach('offline',page.getByRole('heading',{name:'Connexion indisponible'}));await page.unroute('**/api/records');
      const mine="company=(SELECT m.company FROM members m JOIN accounts a ON a.id=m.account WHERE a.email='rare@exemple.fr')";
      site.sqlite.prepare("UPDATE agreements SET version='2020-01-01',at=1000 WHERE "+mine).run();
      // La version annoncée ne vaut pas encore : « Plus tard » est là. Puis son jour arrive.
      await page.clock.setFixedTime(new Date(shift(current.from,-3)+'T10:00:00Z'));await page.reload();await reach('asked',zone('agreement.later'));
      await page.clock.setFixedTime(new Date());await page.reload();await reach('asked',zone('agreement.accept'));
      await zone('agreement.accept').click();await page.getByRole('heading',{name:/^Bonjour/}).waitFor();
      await post(page,'/api/closing',{close:true});await page.reload();await reach('closed',zone('closing.reopen'));
      check(true,'connexion, ouverture, entraînement, panne, texte à accepter, compte fermé : '+states+' états ouverts');
    }catch(error){await capture('arret');check(false,'écrans rares, '+at+' : '+String(error.message).split('\n').slice(0,3).join(' '))}
  })()]);
  if(only.length)return;
  const absent=Object.keys(screens).filter(id=>!seen[id]);
  check(!absent.length,Object.keys(seen).length+' écrans sur '+Object.keys(screens).length+' vus dans le navigateur'+(absent.length?' : il manque '+absent.join(', '):''));
  // Ce qu'une scène montre d'elle-même doit se voir. Le reste attend un prestataire ou un geste : « tableau.mjs » vérifie que son propre essai l'a montré.
  const never=[...promised].filter(id=>!shown.has(id));
  check(!never.length,shown.size+' « Montre-moi » essayés, un par explication'+(never.length?'. Jamais vues à l’écran : '+never.join(', '):''));
  if(!absent.length&&!never.length)observe('tour',{seen,shown:[...shown]});
});
