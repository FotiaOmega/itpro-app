import {hourText} from '../app/dates';
import type {Row} from '../app/kinds';
import {pretty,type Entry,type Visit} from '../app/model';
import {may} from '../app/roles';
import {ringPeople} from './bell-service';
import type {Ringer} from './push';

// Ce qui change dans l'équipe et qui ne peut pas attendre l'ouverture de l'application : un travail confié, déplacé ou annulé, un message, une absence.
// La phrase ne nomme ni le client, ni le travail : elle s'affiche sur un téléphone verrouillé. L'auteur du geste n'entend rien.
type News=[people:string[],text:string][];
const on=(v:Pick<Visit,'date'|'time'>)=>pretty(v.date)+', à '+hourText(v.time),open=(v:Visit|null,day:string)=>!!v&&v.date>=day&&v.state!=='annule'&&v.state!=='fini';
export function jobNews(before:Visit|null,after:Visit|null,day:string):News{
  const was=open(before,day)?before!.who??[]:[],now=open(after,day)?after!.who??[]:[];
  if(!open(after,day))return before&&(!after||after.state==='annule')?[[was,'Le travail du '+on(before)+', est annulé.']]:[];
  const moved=!!before&&(before.date!==after!.date||before.time!==after!.time);
  return [[now.filter(id=>!was.includes(id)),'Nouveau travail pour toi le '+on(after!)+'.'],[was.filter(id=>!now.includes(id)),'Tu n’as plus le travail du '+on(before??after!)+'.'],...(moved?[[now.filter(id=>was.includes(id)),'Un de tes travaux passe au '+on(after!)+'.'] as News[number]]:[])];
}
type Member={id:string;role:string};
export const watched=(kind:string)=>kind==='visit'||kind==='leave'||kind==='post';
export async function teamNews(db:Pick<D1Database,'prepare'|'batch'>,bell:Ringer,{owner,author,before,after,day,now}:{owner:string;author:string;before:Entry|null;after:Entry|null;day:string;now:number}){
  const row=after??before;
  let news:News=[];
  if(row?.kind==='visit')news=jobNews(before as Visit|null,after as Visit|null,day);
  else if(after&&(row?.kind==='post'||row?.kind==='leave')){
    const {results:members}=await db.prepare("SELECT account AS id,role||COALESCE(rights,'') AS role FROM members WHERE company=?").bind(owner).all<Member>();
    if(after.kind==='post'){
      // Un mot sur un travail va à ceux qui le voient : ceux qui le font, et ceux qui voient tous les travaux.
      const {visitId}=after as Row<'post'>,job=visitId?await db.prepare("SELECT payload FROM records WHERE owner=? AND id=? AND kind='visit'").bind(owner,visitId).first<{payload:string}>():null,who=job?(JSON.parse(job.payload) as Visit).who??[]:null;
      news=[[members.filter(m=>!who||who.includes(m.id)||may(m.role,'everything')).map(m=>m.id),'Nouveau message de l’équipe.']];
    }else{
      const {state,who}=after as Row<'leave'>,old=(before as Row<'leave'>|null)?.state;
      if(state!==old)news=state==='demande'?[[members.filter(m=>may(m.role,'team')).map(m=>m.id),'Une absence attend ta réponse.']]:[[[who],'Ton absence est '+(state==='ok'?'accordée':'refusée')+'.']];
    }
  }
  for(const [people,text] of news)await ringPeople(db,bell,owner,people.filter(id=>id!==author),text,now);
}
