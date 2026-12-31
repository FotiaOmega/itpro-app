'use client';
import {useEffect,useState} from 'react';
import {today,type Visit} from './model';
import {parisTime} from './paris';
import {begin,clock,forgotten,started,stopped} from './profit';
import {useRole,useWork} from './ui';

const read=()=>{const at=new Date();return {day:today(at),now:parisTime(at.toISOString())}};
// Le chrono d'un travail. Il vit dans la base, pas sur la page : fermer l'application ne l'arrête pas. Une fiche absente n'en a pas.
export function useClock(v:Visit|undefined){
 const {rows,save,saveAll,online}=useWork(),{me,crew,on:active}=useRole(),on=active('profit'),who=crew?me.id:'',ticking=on&&rows.more.stint.some(s=>s.visitId===v?.id&&!s.end),[at,set]=useState(read);
 useEffect(()=>{if(!ticking)return;const timer=window.setInterval(()=>set(read()),20000);return ()=>window.clearInterval(timer)},[ticking]);
 const state=clock(rows,{id:v?.id??''},at,who),late=state.list.filter(s=>forgotten(s,at));
 return {on,...state,late,
  // Un travail prévu commence en même temps que son chrono. Sans réseau, les deux fiches attendent l'une après l'autre.
  async start(){
   if(!v)return;
   const now=read(),list=v.state==='plan'?on?started(v,now,who):[{...v,state:'actif' as const}]:[begin(v,now,who)];
   set(now);
   if(online&&list.length>1)await saveAll(list);else for(const row of list)if(!await save(row))return;
  },
  async stop(){const now=read();set(now);if(state.running&&!forgotten(state.running,now))await save(stopped(state.running,now.now))}};
}
