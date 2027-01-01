import {createElement as el} from 'react';
import {renderToStaticMarkup as html} from 'react-dom/server';
import {arrange} from '../../app/model.ts';
import {Workspace} from '../../app/ui.tsx';
import {Screens} from '../../app/screens.tsx';
import {Dialogs} from '../../app/dialogs.tsx';
import {ClosedAccount} from '../../app/ClosingView.tsx';
import {AgreementAsked} from '../../app/AgreementView.tsx';
import {firm} from './shop.mjs';

// Une page ou une fenêtre, telle que l'artisan la voit, avec ses fiches et son journal.
export const flat=text=>text.replace(/[\u00a0\u202f]/g,' ');
// Les repères de l'aide ne se voient pas : un écran se compare sans eux.
export const bare=markup=>markup.replace(/ data-(?:help|frame)="[^"]*"/g,'');
// « me » : qui regarde. Sans lui, c'est l'administrateur, seul dans son entreprise.
export function render({entries=[],payments=[],page='finance',panel,book,company=firm,tab,closed=0,agreements=[],logos={},asked,pocket,online=true,at='2026-12-24',me}={}){
  const rows=arrange(entries,payments);
  const value={day:at,date:at,page,view:tab===undefined?undefined:{tab},company,rows,book,closed,agreements,logos,pocket,online,me,getPerson:id=>rows.people.find(p=>p.id===id)};
  return bare(flat(html(el(Workspace.Provider,{value},panel?el(Dialogs,{panel}):closed?el(ClosedAccount):asked?el(AgreementAsked,{asked,wait(){}}):el(Screens))).replaceAll('&amp;','&').replaceAll('&#x27;','’').replaceAll('&quot;','"')));
}
export const text=markup=>markup.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
