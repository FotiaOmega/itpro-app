import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tintIds} from '../app/tints.ts';

const read=file=>readFileSync('app/'+file,'utf8').replace(/\/\*[\s\S]*?\*\//g,''),tokens=read('tokens.css'),sheets=['globals.css','manager.css','public.css'];
const values=block=>Object.fromEntries([...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([,name,value])=>[name,value]));
const light=values(tokens.split('@media')[0]),dark={...light,...values(tokens.split('@media')[1])};
export const luminance=hex=>{
  const [r,g,b]=hex.slice(1).match(/../g).slice(0,3).map(c=>parseInt(c,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b;
};
const contrast=(a,b)=>{const [x,y]=[luminance(a),luminance(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05)};

test('Toutes les couleurs sont dans « tokens.css », et chaque nom utilisé existe',()=>{
  for(const file of sheets){
    const css=read(file).replace(/@media print\{[\s\S]*?\n\}/g,'');
    assert.deepEqual([...css.matchAll(/#[0-9a-f]{3,8}\b|:\s*(?:white|black)\b|rgba?\([^)]*\)/gi)].map(([found])=>found),[],file);
  }
  const used=new Set(sheets.flatMap(file=>[...read(file).matchAll(/var\((--[\w-]+)/g)].map(([,name])=>name)));
  // Ceux-ci se posent sur place, dans une feuille ou par un composant.
  const local=['--rim','--lift'];
  assert.deepEqual([...used].filter(name=>!light[name]&&!local.includes(name)),[]);
  const known=Object.keys(light).filter(name=>!used.has(name));
  assert.deepEqual(known,[],'un nom que rien n’utilise s’enlève');
});

test('Chaque texte se lit sur son fond, en clair comme en sombre (4,5 pour 1)',()=>{
  const pairs=[
    ...['--bg','--surface','--soft','--raised'].flatMap(back=>['--text','--ink','--muted'].map(front=>[front,back])),
    ...['--surface','--bg','--soft','--raised','--tint'].map(back=>['--primary',back]),
    ...['--plan','--ok','--warn','--bad','--offer','--quiet','--accent'].flatMap(name=>[[name,name+'-tint'],[name,'--surface']]),
    ['--on-primary','--primary'],['--on-primary','--primary-strong'],['--on-accent','--accent-fill'],['--on-bad','--bad-fill'],['--on-toast','--toast'],['--ink','--quiet-tint'],['--muted','--quiet-tint'],
    ...['--on-deck','--on-deck-soft','--deck-mark','--deck-good','--deck-bad'].map(front=>[front,'--deck'])
  ];
  for(const [name,theme] of [['clair',light],['sombre',dark]])for(const [front,back] of pairs){
    const ratio=contrast(theme[front],theme[back]);
    assert.ok(ratio>=4.5,name+' : '+front+' sur '+back+' = '+ratio.toFixed(2));
  }
});

test('Le bord d’une case, une barre et un repère se voient (3 pour 1)',()=>{
  for(const [name,theme] of [['clair',light],['sombre',dark]])for(const [front,back] of [['--field','--surface'],['--field','--soft'],['--primary','--bg'],['--accent-fill','--surface'],['--plan-fill','--surface'],['--ok-fill','--surface'],['--offer-fill','--surface'],['--on-primary-mark','--primary']]){
    const ratio=contrast(theme[front],theme[back]);
    assert.ok(ratio>=3,name+' : '+front+' sur '+back+' = '+ratio.toFixed(2));
  }
});

test('Le thème sombre redéfinit chaque couleur, et l’impression reste claire',()=>{
  const night=values(tokens.split('@media')[1]);
  const same=['--deck-mark','--deck-good','--deck-bad','--side','--g','--pad','--radius','--titles'];
  assert.deepEqual(Object.keys(light).filter(name=>!night[name]&&!same.includes(name)),[]);
  assert.match(tokens,/@media screen and \(prefers-color-scheme:dark\)/);
  for(const file of sheets)assert.doesNotMatch(read(file),/prefers-color-scheme/,file);
});

test('Chaque couleur qu’une entreprise peut choisir se lit, de jour comme de nuit, dans l’espace de ses clients',()=>{
  const blocks=part=>Object.fromEntries([...part.matchAll(/\.(tint-\w+)\{([^}]*)\}/g)].map(([,name,body])=>[name,values(body+';')])),[day,night]=read('tints.css').split('@media').map(blocks);
  // Le vert sapin est celui de l'application : il n'a rien à redire.
  const named=tintIds.filter(id=>id!=='sapin').map(id=>'tint-'+id);
  assert.deepEqual([Object.keys(day),Object.keys(night)],[named,named]);
  for(const name of named)for(const [theme,base,own] of [['clair',light,day[name]],['sombre',dark,night[name]]]){
    const all={...base,...own},pairs=[...['--bg','--surface','--soft','--raised','--tint'].map(back=>['--primary',back]),['--on-primary','--primary'],['--on-primary','--primary-strong'],['--on-deck','--deck'],['--ink','--tint'],['--muted','--tint']];
    // La nuit, la couleur du texte sur un bouton change aussi : l'oublier rendrait le bouton illisible.
    assert.deepEqual(Object.keys(own),['--primary','--primary-strong',...(theme==='sombre'?['--on-primary']:[]),'--tint','--tint-line','--deck'],name);
    for(const [front,back] of pairs){const ratio=contrast(all[front],all[back]);assert.ok(ratio>=4.5,name+', '+theme+' : '+front+' sur '+back+' = '+ratio.toFixed(2))}
  }
});
