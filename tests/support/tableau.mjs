// Les tableaux de « docs/aide.md » : ce que l'aide couvre, et ce qui a été essayé dans un navigateur.
// Les nombres viennent des essais, jamais de la main. Après « npm run essai » et « npm run essai:connexion » :
//   node --import tsx tests/support/tableau.mjs
// Il écrit aussi « outputs/navigateur/aide-liste.csv » : une ligne par écran et par explication, à relire dans un tableur.
// « --a-tester » : pendant qu'un lot se construit, ce que le navigateur n'a pas encore vu s'écrit « à tester » au lieu d'arrêter.
// Il s'arrête si un écran ou une explication n'a pas été vu, ou si un essai n'a rien laissé dans « outputs/navigateur ».
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {apart,readScreen,writtenCode} from './coverage.mjs';
import {everything,shown} from './everything.mjs';
import {met} from '../navigateur/outils.mjs';
import {csv} from '../../app/activity.ts';
import {fill,screenOf,targetsOf} from '../../app/help.ts';
import {guides} from '../../app/guides.ts';
import {screens} from '../../app/helpScreens.ts';
import {topics} from '../../app/helpTexts.ts';

const doc='docs/aide.md',trade='plombier',outputs='outputs/navigateur/aide-',blank={access:'ready',panel:null,asked:false,facts:{}};
const said=(text,scene=blank)=>fill(typeof text==='function'?text(scene):text,trade).replaceAll('\u00a0',' ').trim().replace(/^./,c=>c.toUpperCase());
export const screenName=id=>said(screens[id].title);
// Une réponse de la recherche n'est attachée à aucune commande. Le bouton « Aide » non plus : il ouvre tout le reste.
const loose=id=>/^(ask|doubt|help)\./.test(id);
// Les menus sont les mêmes sur toutes les pages : ils ont leur propre ligne.
const menu=mark=>/^(nav|page)\./.test(mark),pages=new Set(['home','calendar','clients','finance','billing','tasks','devices','estimates','rates','settings']);
// La phrase du haut du tableau. Un test la recalcule : une explication ajoutée sans relancer les essais le fait échouer.
export function summary(){
  const all=Object.keys(topics),placed=all.filter(id=>!loose(id)).length;
  return `**${Object.keys(screens).length} écrans**, **${all.length} explications** (${placed} attachées à une commande ou à une zone, ${all.length-placed} pour répondre à une question) et **${Object.keys(guides).length} guides**.`;
}
const read=name=>{
  const file=outputs+name+'.json';
  if(!existsSync(file))throw Error('Il manque « '+file+' » : lance d’abord les essais du navigateur.');
  return JSON.parse(readFileSync(file,'utf8'));
};
const several=(n,word)=>'**'+n+' '+word+(n>1?'s':'')+'**',names=(all,most=4)=>(all.length>most+1?[...all.slice(0,most).map(id=>'`'+id+'`'),'et '+(all.length-most)+' autres']:all.map(id=>'`'+id+'`')).join(', ');
const table=(head,rows)=>['| '+head.join(' | ')+' |','|'+head.map(()=>' --- |').join(''),...rows.map(row=>'| '+row.join(' | ')+' |')].join('\n');

function tables(){
  const tour=read('tour'),played=read('guides'),scenes={...read('situations'),...read('connexion'),...read('securite')};
  // Ce que les tests lisent seuls, sans navigateur, et chaque état où ils ont vu l'écran.
  for(const one of ['plombier','coiffeur','graphiste'])everything(one);
  const alone={},states={};
  for(const [name,views] of shown)for(const {html,scene} of views){
    const id=screenOf(scene);
    alone[id]=new Set([...alone[id]??[],...readScreen(html).marks]);
    if(name.startsWith(trade))(states[id]??=[]).push(scene);
  }
  const kept=(id,marks=[])=>new Set([...marks].filter(mark=>!mark.startsWith('help.')&&!(pages.has(id)&&menu(mark))));
  const rows=Object.keys(screens).map(id=>{
    const linked=kept(id,alone[id]),seen=kept(id,tour.seen[id]?.marks),all=new Set([...linked,...seen]),on=list=>Object.entries(list).filter(([,one])=>(one.screens??one).includes(id)).map(([name])=>name);
    const guided=on(played),lived=on(scenes);
    return {id,linked,seen,all,guided,lived,state:!all.size?'manquant':!seen.size?'à tester':seen.size<all.size||!guided.length&&!lived.length?'partiel':'vérifié'};
  });
  // Ce que chaque essai a eu à l'écran : une explication qui attend un prestataire ou un geste se voit dans le sien, pas dans le tour.
  const others=met();
  // « Comment ajouter un congé ? » répond sans avoir de bouton à elle : aucune scène ne porte sa marque.
  const placed=new Set([...shown.values()].flat().flatMap(({html})=>[...html.matchAll(/data-help="([^"]+)"/g)].map(([,id])=>id)));
  const later=Object.keys(topics).filter(id=>!loose(id)&&!tour.shown.includes(id)&&(topics[id].target!==''||placed.has(id))),never=later.filter(id=>!others.has(id)),absent=rows.filter(r=>r.state==='manquant'||r.state==='à tester');
  if((never.length||absent.length)&&!process.argv.includes('--a-tester'))throw Error('Jamais vu dans le navigateur : '+[...absent.map(r=>'écran '+r.id),...never].join(', '));
  const count=state=>rows.filter(r=>r.state===state).length,sum=key=>rows.reduce((n,r)=>n+r[key].size,0),menus=Object.keys(topics).filter(menu),written=writtenCode().commands.filter(c=>c.help.length);
  // Un guide passe par les menus quand il fait toucher « Ajouter » ou une page.
  const roads=Object.keys(played).filter(id=>guides[id]?.steps.some(step=>targetsOf(step).some(menu)));
  const coverage=[
    summary(),'',
    `Écrans avec leur aide : ${several(count('vérifié'),'vérifié')}, ${several(count('partiel'),'partiel')}, ${'**'+absent.length+' à tester**'}, **0 manquant**. S’y ajoutent ${apart.length} pages sans bouton « Aide », par choix.`,'',
    `- **Relié automatiquement** : sans navigateur, les tests dessinent chaque écran et y trouvent ${sum('linked')} zones ou commandes, toutes avec leur explication. Ils lisent aussi le code : ${written.length} boutons, liens et cases dans ${new Set(written.map(c=>c.where.split(':')[0])).size} fichiers, tous reliés.`,
    `- **Vu dans le navigateur** : ${sum('seen')} zones ou commandes, dont l’explication a été ouverte à sa place. Certaines n’existent que là, comme le bouton d’un PDF une fois prêt. « Montre-moi » a été essayé pour ${tour.shown.length} explications, et il entoure la bonne commande. Les ${later.length} autres attendent un prestataire ou un geste : ${never.length?'leur essai en a montré '+(later.length-never.length):'leur propre essai les a montrées'}.`,
    `- **Joué jusqu’au bout** : ${Object.keys(played).length} guides, l’entraînement et ${Object.keys(scenes).length} scènes.`,'',
    table(['Écran','Reliées automatiquement','Vues dans le navigateur','Guides joués','Scènes jouées','État'],[
      ...rows.map(({id,linked,seen,guided,lived,state})=>[screenName(id),linked.size,seen.size,names(guided),names(lived),state]),
      ['Les menus, sur toutes les pages',menus.length,menus.filter(id=>tour.shown.includes(id)).length,names(roads),'','vérifié'],
      ...apart.map(file=>['`app/'+file+'`',0,0,'','','manquant, par choix'])
    ])
  ].join('\n');
  const paths=table(['Guide','Nom','Joué avec','Consignes suivies','Écrans traversés'],Object.keys(guides).filter(id=>played[id]).map(id=>['`'+id+'`',said(guides[id].title),played[id].trades.join(', '),played[id].steps,played[id].screens.length]));
  // Le geste que l'aide propose dépend parfois de la fiche : un par état.
  const asked=id=>said(topics[id].ask??topics[id].title),nexts=id=>[...new Set((states[id]??[blank]).map(scene=>said(screens[id].next,scene)))];
  const inventory=table(['Écran','Ce qu’on s’y demande','Le prochain geste proposé'],rows.map(({id})=>['**'+screenName(id)+'**',screens[id].asks.slice(0,3).map(asked).join('<br>'),nexts(id).join('<br>')]));
  const list=csv([['Écran','Commande ou zone','La question','La première réponse','Ce qu’il faut faire','Guide','Reliée automatiquement','Vue dans le navigateur'],
    ...rows.flatMap(({id,all,linked,seen})=>[...all].map(mark=>[screenName(id),said(topics[mark].title),topics[mark].ask?asked(mark):'',said(topics[mark].short),topics[mark].how?said(topics[mark].how):'',topics[mark].guide?said(guides[topics[mark].guide].title):'',linked.has(mark)?'oui':'dans le navigateur seulement',seen.has(mark)?'oui':'non'])),
    ...menus.map(mark=>['Les menus',said(topics[mark].title),topics[mark].ask?asked(mark):'',said(topics[mark].short),topics[mark].how?said(topics[mark].how):'','','oui','oui']),
    ...Object.keys(topics).filter(id=>/^(ask|doubt)\./.test(id)).map(id=>['La recherche',said(topics[id].title),asked(id),said(topics[id].short),topics[id].how?said(topics[id].how):'','','oui','sans commande à montrer'])]);
  return {coverage,paths,inventory,list};
}
// Remplace le texte entre deux repères du document.
function place(text,name,body){
  const from=`<!-- ${name} : écrit par tests/support/tableau.mjs -->`,to=`<!-- fin : ${name} -->`,start=text.indexOf(from),end=text.indexOf(to);
  if(start<0||end<start)throw Error('Repère introuvable dans « '+doc+' » : '+name);
  return text.slice(0,start+from.length)+'\n\n'+body+'\n\n'+text.slice(end);
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {coverage,paths,inventory,list}=tables();
  writeFileSync(doc,[['couverture',coverage],['guides',paths],['inventaire',inventory]].reduce((text,[name,body])=>place(text,name,body),readFileSync(doc,'utf8')));
  writeFileSync(outputs+'liste.csv',list);
  console.log('« '+doc+' » est à jour : '+summary().replaceAll('*',''));
}
