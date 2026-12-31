import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createElement as el} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import {arrange,newPerson} from '../app/model.ts';
import {Workspace} from '../app/ui.tsx';
import {Screens} from '../app/screens.tsx';
import {newCompany} from '../app/company.ts';
import {bare} from './support/screen.mjs';

const day='2026-12-22';
const value={day,date:day,rows:arrange([]),company:newCompany(),online:true,getPerson:()=>undefined};
const render=(child,more={})=>bare(renderToStaticMarkup(el(Workspace.Provider,{value:{...value,...more}},child)));

// Chaque bloc « sélecteurs{déclarations} », requêtes média comprises.
const rules=['app/globals.css','app/manager.css','app/public.css'].flatMap(file=>
  [...readFileSync(file,'utf8').replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map(([,selectors,body])=>({selectors:selectors.split(',').map(s=>s.trim()),
      style:Object.fromEntries(body.split(';').map(d=>d.split(/:(.*)/s).slice(0,2).map(t=>t.trim())))})));
// Les deux thèmes de « tokens.css » : le sombre reprend du clair ce qu'il ne change pas.
const [light0,dark0]=readFileSync('app/tokens.css','utf8').split('@media screen').map(part=>Object.fromEntries([...part.matchAll(/(--[\w-]+):([^;]+);/g)].map(m=>[m[1],m[2]])));
const themes={clair:light0,sombre:{...light0,...dark0}};

test('La semaine place les flèches et les sept jours sur deux rangées',()=>{
  for(const page of ['home','calendar']){
    const html=render(el(Screens),{page});
    const [,days]=html.match(/<div class="cal-nav">([\s\S]*?)<\/div>/);
    assert.equal(days.match(/<button/g).length,7,page);
    assert.doesNotMatch(days,/Semaine (précédente|suivante)/,page);
    const [,arrows]=html.match(/<div class="month-jump">([\s\S]*?)<\/div>/);
    assert.match(arrows,/Semaine précédente[\s\S]*Semaine suivante/,page);
    assert.match(arrows,/21\sdéc\.[\s\S]*27\sdéc\./,page);
  }
});

test('Aucun champ sous 16 px, pour éviter le zoom automatique de Safari',()=>{
  const fields=rules.filter(r=>r.style['font-size']&&r.selectors.some(s=>/(^|[\s>.])(input|select|textarea|select-small)(\[[^\]]*\])?$/.test(s)));
  assert.ok(fields.length>=2);
  for(const {selectors,style} of fields)assert.ok(parseFloat(style['font-size'])>=1&&/^[\d.]+rem$/.test(style['font-size']),selectors+' '+style['font-size']);
});

test('Le contour de focus se voit sur fond clair et sur la carte sombre',()=>{
  const luminance=hex=>{
    const [r,g,b]=hex.slice(1).replace(/^(.)(.)(.)$/,'$1$1$2$2$3$3').match(/../g).map(c=>parseInt(c,16)/255)
      .map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
    return .2126*r+.7152*g+.0722*b;
  };
  const contrast=(a,b)=>{const [x,y]=[luminance(a),luminance(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05)};
  const color=({outline='','outline-color':only},theme)=>(only??outline.split(' ').at(-1)).replace(/^var\((--[\w-]+)\)$/,(_,name)=>theme[name]);
  const focus=rules.filter(r=>r.selectors.some(s=>s.includes(':focus'))&&(r.style.outline||r.style['outline-color']));
  const dark=focus.filter(r=>r.selectors.every(s=>/^\.(revenue|side|guest-head) /.test(s)));
  // Seule exception : un titre lu à voix haute, que le clavier n'atteint pas. Ce n'est ni un bouton, ni un champ.
  const spoken=focus.filter(r=>r.selectors.join()==='h1[tabindex="-1"]:focus');
  assert.equal(spoken.length,1);
  const light=focus.filter(r=>!dark.includes(r)&&!spoken.includes(r));
  assert.ok(dark.length);
  for(const [name,theme] of Object.entries(themes)){
    for(const r of light)for(const background of ['--surface','--bg','--soft'])
      assert.ok(contrast(color(r.style,theme),theme[background])>=3,name+' '+r.selectors+' '+color(r.style,theme));
    for(const r of dark)assert.ok(contrast(color(r.style,theme),theme['--deck'])>=3,name+' '+r.selectors);
  }
  // Le sélecteur de date est transparent : c'est son cadre qui doit montrer le focus.
  assert.ok(light.some(r=>r.selectors.includes('.datepick:focus-within')));
});

test('Le mois choisi sur le graphique reste sélectionné',async()=>{
  const {chartPick}=await import('../app/activity.ts');
  const months=['2026-10','2026-11','2026-12'];
  assert.equal(chartPick(months,'',''),2);
  assert.equal(chartPick(months,'','2026-10'),0);
  assert.equal(chartPick(months,'2026-11','2026-10'),1);
  // Hors de la période affichée, retour au dernier mois.
  assert.equal(chartPick(months,'','2026-01'),2);
  const html=render(el(Screens),{page:'home',rows:arrange([{...newPerson(),name:'Client'}])});
  assert.equal(html.match(/class="tick[^>]*aria-pressed="true"/g).length,1);
  assert.equal(html.match(/class="tick[^>]*aria-pressed="false"/g).length,5);
});

test('Le bouton d’accueil garde son nom quand le texte du logo est masqué',async()=>{
  const {HomeButton}=await import('../app/ui.tsx');
  assert.match(render(el(HomeButton,{className:'wordmark'})),/<button[^>]*aria-label="Arwetowa, accueil"/);
});

test('Un message d’erreur interrompt la lecture, une confirmation attend',async()=>{
  const {Notice}=await import('../app/ui.tsx');
  assert.match(render(el(Notice,{message:{text:'Import interrompu.',error:true}})),/class="errorblock" role="alert">Import interrompu/);
  assert.match(render(el(Notice,{message:{text:'Import terminé.'}})),/role="status">Import terminé/);
  assert.equal(render(el(Notice,{message:null})),'');
});

test('Chaque erreur affichée est annoncée aux lecteurs d’écran',()=>{
  const silent=[];
  let seen=0;
  for(const file of readdirSync('app').filter(f=>f.endsWith('.tsx'))){
    const source=ts.createSourceFile(file,readFileSync('app/'+file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
    const attribute=(node,name)=>(node.openingElement??node).attributes?.properties.find(p=>p.name?.getText(source)===name)?.initializer?.getText(source)??'';
    const visit=(node,announced)=>{
      if(ts.isJsxElement(node)||ts.isJsxSelfClosingElement(node)){
        announced||=/alert/.test(attribute(node,'role'));
        if(/errorblock|'bad'/.test(attribute(node,'className'))){seen++;if(!announced)silent.push(file+':'+(source.getLineAndCharacterOfPosition(node.getStart(source)).line+1))}
      }
      ts.forEachChild(node,child=>visit(child,announced));
    };
    visit(source,false);
  }
  assert.ok(seen>=8);
  assert.deepEqual(silent,[]);
});
