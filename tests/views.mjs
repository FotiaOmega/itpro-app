import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as el} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {arrange, newPerson} from '../app/model.ts';
import {Workspace,menu} from '../app/ui.tsx';
import {Screens} from '../app/screens.tsx';
import {Dialogs} from '../app/dialogs.tsx';
const day='2026-12-19';
function render(page,entries=[],panel){
 const rows=arrange(entries);
 const value={day,date:day,page,rows,online:true,getPerson:id=>rows.people.find(p=>p.id===id)};
 return renderToStaticMarkup(el(Workspace.Provider,{value},panel?el(Dialogs,{panel}):el(Screens)));
}
test('Les neuf écrans affichent seulement les données du compte',()=>{
 for(const page of menu){
  const html=render(page.id);
  assert.doesNotMatch(html,/démonstration|démo|données fictives|exemples/i);
  if(page.id==='settings')assert.match(html,/ITPRO68-1024.png/);
  if(page.id==='home')assert.match(html,/Ajouter un client/);
 }
 const client={...newPerson(),name:'Contact de contrôle'};
 assert.match(render('clients',[client]),/Contact de contrôle/);
 assert.doesNotMatch(render('home',[client]),/Ajouter un client/);
 assert.doesNotMatch(render('clients'),/Contact de contrôle/);
 for (const type of ['more','new','search']) assert.doesNotMatch(render('home',[],{type}),/démo|exemples/i);
});
