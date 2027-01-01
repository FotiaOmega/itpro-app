// L'apparence : chaque écran en clair et en sombre, sur téléphone et sur ordinateur. Le contraste de chaque texte se mesure
// dans la page même, avec le fond qui est vraiment derrière lui. Rien ne dépasse de l'écran.
import {newExpense,newTask,shift,today} from '../../app/model.ts';
import {newQuote} from '../../app/quotes.ts';
import {customer,dayOf,job,journey,legal,post,put,startCompany} from './outils.mjs';

// Rend les textes trop pâles et ce qui dépasse. Un bouton inactif et un texte caché ne comptent pas.
function survey(){
  const channel=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4},light=([r,g,b])=>.2126*channel(r)+.7152*channel(g)+.0722*channel(b);
  const parse=text=>{const [r,g,b,a=1]=text.match(/[\d.]+/g).map(Number);return [r,g,b,a]},over=([r,g,b,a],under)=>[r,g,b].map((c,i)=>c*a+under[i]*(1-a));
  const behind=el=>{const layers=[];for(let at=el;at;at=at.parentElement){const color=parse(getComputedStyle(at).backgroundColor);if(color[3]>0)layers.push(color);if(color[3]===1)break}return layers.reverse().reduce((under,color)=>over(color,under),[255,255,255])};
  const root=[...document.querySelectorAll('dialog[open]')].at(-1)??document.body,faint=new Map(),walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  for(let node;node=walk.nextNode();){
    const el=node.parentElement,text=node.textContent.trim();if(!text||el.closest('svg,option,[disabled],[inert],.privacy-gate')||!el.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
    const style=getComputedStyle(el);if(parseFloat(style.fontSize)<1||el.getBoundingClientRect().width<2)continue;
    const back=behind(el),front=over(parse(style.color),back),[x,y]=[light(front),light(back)].sort((a,b)=>b-a),ratio=(x+.05)/(y+.05),size=parseFloat(style.fontSize),large=size>=24||size>=18.66&&+style.fontWeight>=700;
    if(ratio<(large?3:4.5)-.01)faint.set('« '+text.slice(0,30)+' » '+ratio.toFixed(2),1);
  }
  const wide=document.scrollingElement.scrollWidth-innerWidth;
  return {faint:[...faint.keys()],wide,dark:light(parse(getComputedStyle(document.body).backgroundColor))<.2};
}
// Dans une même colonne de l'accueil, une carte suit l'autre sans trou. Rend celles qui en laissent un, et de combien.
function holes(){
  const gap=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--g')),cards=[...document.querySelectorAll('.dashboard .card,.dashboard .revenue')].map(el=>[el.querySelector('h2')?.textContent??el.className,el.getBoundingClientRect()]);
  return cards.flatMap(([name,box])=>{const above=cards.filter(([,b])=>b.bottom<=box.top+1&&b.left<box.right-1&&b.right>box.left+1).map(([,b])=>b.bottom);const space=above.length?Math.round(box.top-Math.max(...above)):0;return space>gap+4?[name+' '+space+' px']:[]});
}
const pages=['Planning','Clients','Finances','Facturation','Rappels','Matériel','Devis','Catalogue','Réglages'];
await journey({},async site=>{
  const {check}=site,first=await site.visitor('lea@exemple.fr',{size:'ordinateur',name:'apparence'});
  await startCompany(site,first.page);
  // Une petite entreprise qui travaille depuis six mois.
  const people=['Camille Durand','SCI du Parc','Yanis Meyer','Boulangerie Roth','Inès Keller'].map((name,i)=>customer({name,plan:/SCI|Boul/.test(name)?'Professionnel':'Particulier',phone:'06 00 00 00 1'+i,email:'client'+i+'@exemple.fr'}));
  await put(first.page,...people);
  if((await post(first.page,'/api/records',{billing:{action:'seller',value:legal}})).status!==200)throw Error('Identité refusée');
  const done=[...Array(6)].map((_,i)=>job(people[i%5],['Remplacement du chauffe-eau','Entretien de chaudière','Pose d’un mitigeur','Débouchage','Recherche de fuite','Robinet thermostatique'][i],{date:dayOf(-i*29-1),state:'fini',work:'Fait',price:[84500,14500,21000,18000,26500,39000][i]}));
  await put(first.page,...done,job(people[0],'Recherche et réparation de fuite',{time:'09:30',price:18000}),job(people[3],'Contrôle de la chaudière',{time:'14:00',state:'actif'}),job(people[2],'Installation d’une douche',{date:dayOf(1)}));
  for(const [i,v] of done.slice(1).entries()){const answer=await post(first.page,'/api/records',{payment:{action:'take',seq:i+1,rate:0,target:v.id,rev:1,day:v.date,method:'Virement',amount:v.price}});if(answer.status!==200)throw Error('Règlement refusé : '+answer.message)}
  const task={...newTask(today()),label:'Commander le mitigeur',important:true};await put(first.page,task,{...newTask(shift(today(),-2),people[1].id),label:'Rappeler le syndic'},{...newExpense(today()),label:'Tubes cuivre',amount:6420});
  const company=await first.page.evaluate(async()=>(await (await fetch('/api/records')).json()).company);
  await put(first.page,{...newQuote(company,shift(today(),-9),people[4].id,legal),label:'Rénovation de la salle de bain',lines:[{label:'Dépose de l’ancienne baignoire',qty:1,unit:28000,rate:0},{label:'Douche à l’italienne',qty:1,unit:245000,rate:0}]});
  await first.context.close();
  await Promise.all([['light','ordinateur'],['light','tablette'],['light','telephone'],['dark','ordinateur'],['dark','telephone']].map(async([theme,size])=>{
    const name='apparence-'+(theme==='dark'?'sombre':'clair'),{page,context,capture,open}=await site.visitor('lea@exemple.fr',{size,name,colorScheme:theme}),dialog=page.getByRole('dialog'),said=name+', '+size;
    let screens=0;const faint=[],wide=[];
    const look=async label=>{await page.waitForTimeout(350);const seen=await page.evaluate(survey);screens++;faint.push(...seen.faint.map(text=>label+' '+text));if(seen.wide>1)wide.push(label+' +'+seen.wide);if(seen.dark!==(theme==='dark'))wide.push(label+' : mauvais thème');await capture(label.toLowerCase().replace(/[^a-z]+/g,'-'),{fullPage:!await dialog.count()})};
    const shut=async()=>{await dialog.locator('[data-help="sheet.close"]').first().click();await dialog.first().waitFor({state:'detached'})};
    await page.addInitScript(()=>{window.said=[];navigator.setAppBadge=async n=>{window.said.push(n)};navigator.clearAppBadge=async()=>{window.said.push(0)}});
    await page.goto(site.base+'/');await page.getByRole('heading',{name:/^Bonjour/}).waitFor();await look('Accueil');
    const gaps=await page.evaluate(holes);check(!gaps.length,said+' : l’accueil ne laisse pas de trou'+(gaps.length?' : '+gaps.join(', '):''));
    const todo=Number(await page.locator('.today-panel h2 .count').innerText()),icon=await page.evaluate(()=>window.said.at(-1));
    check(todo>0&&icon===todo,said+' : l’icône de l’application donne le même nombre que « À traiter » ('+icon+')');
    await page.getByRole('button',{name:'Ajouter'}).filter({visible:true}).first().click();await look('Ajouter');
    await dialog.locator('[data-help="new.visit"]').click();await look('Formulaire');await shut();
    await page.locator('[data-help="nav.search"]').filter({visible:true}).first().click();await dialog.getByRole('searchbox').first().fill('chau');await look('Recherche');await shut();
    for(const label of pages){await open(label);await look(label)}
    await open('Devis');await page.locator('[data-help="quote.line"]').first().click();await look('Un devis');await shut();
    await open('Clients');await page.locator('[data-help="client.line"]').first().click();await look('Un client');await shut();
    await open('Planning');await page.locator('[data-help="job.line"]').first().click();await look('Un travail');await shut();
    await open('Réglages');await page.locator('[data-help="security.open"]').click();await dialog.getByText('Activité récente').waitFor();await look('Sécurité');await shut();
    await page.locator('[data-help="help.open"]').filter({visible:true}).first().click();await look('Aide');
    check(!faint.length,said+' : chaque texte se lit, sur '+screens+' écrans'+(faint.length?'. Trop pâles : '+[...new Set(faint)].slice(0,12).join(', '):''));
    check(!wide.length,said+' : rien ne dépasse'+(wide.length?' : '+wide.join(', '):''));
    await context.close();
  }));
  // La connexion et l'impression : le papier reste blanc, même quand l'appareil est en sombre.
  const {page}=await site.visitor(undefined,{size:'telephone',name:'apparence-connexion',colorScheme:'dark'});
  await page.goto(site.base+'/');await page.getByLabel('Adresse e-mail').waitFor();
  const seen=await page.evaluate(survey);check(!seen.faint.length&&seen.dark,'connexion en sombre : chaque texte se lit '+seen.faint.join(', '));
  await page.emulateMedia({media:'print',colorScheme:'dark'});check(!(await page.evaluate(survey)).dark,'à l’impression, le fond redevient blanc');
});
