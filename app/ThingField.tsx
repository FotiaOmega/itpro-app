'use client';
import {useState} from 'react';
import {atHeart,needsKm} from './followed';
import type {TopicId} from './helpTexts';
import {newDevice,type Device} from './model';
import {trades} from './trades';
import {useModules,useRole,useWork,useWords} from './ui';

// Le véhicule, l'appareil ou l'animal sur lequel porte un travail ou un devis. Il est déjà dans les fiches du client, ou il s'écrit sur place, comme le client lui-même.
export function useThing(client:string,id:string,choose:(id:string)=>void){
 const {rows,company}=useWork(),{can}=useRole(),has=useModules(),words=useWords(),open=has('devices');
 const list=open?rows.devices.filter(d=>d.clientId===client):[],known=list.find(d=>d.id===id),[fresh,set]=useState<Device|null>(null),adds=open&&can('device')&&atHeart(company.trade);
 return {
  words,list,known,adds,fresh:known?null:fresh,types:trades[company.trade].devices,strict:needsKm(company.trade),
  // Ce que la fiche va porter : rien tant qu'un nom n'est pas écrit.
  thing:known??(fresh?.label.trim()?{...fresh,label:fresh.label.trim(),serial:fresh.serial.trim()}:undefined),
  pick(next:string){
   if(next!=='new'){set(null);choose(next);return}
   const d={...newDevice(client),family:trades[company.trade].devices[0]};set(d);choose(d.id);
  },
  write:(patch:Partial<Device>)=>set(old=>old&&{...old,...patch})
 };
}
export function ThingField({thing,help}:{thing:ReturnType<typeof useThing>;help:TopicId}){
 const {words,list,known,adds,fresh,types,pick,write}=thing;
 if(!list.length&&!adds)return null;
 return <><label data-help={help}>{words.name}<select value={known?.id??(fresh?'new':'')} onChange={e=>pick(e.target.value)}><option value="">Aucun</option>{list.map(d=><option key={d.id} value={d.id}>{[d.label,d.serial].filter(Boolean).join(' · ')}</option>)}{adds&&<option value="new">{words.fresh}</option>}</select></label>
  {fresh&&<div className="client-new" data-help="new.device" role="group" aria-label={words.fresh}>
   <label data-help="device.label">{words.label}<input required maxLength={120} placeholder={words.hint} value={fresh.label} onChange={e=>write({label:e.target.value})}/></label>
   <div className="pair"><label data-help="device.family">Type<select value={fresh.family} onChange={e=>write({family:e.target.value})}>{types.map(t=><option key={t}>{t}</option>)}</select></label>
   <label data-help="device.serial">{words.serial}<input maxLength={100} autoComplete="off" autoCapitalize="none" value={fresh.serial} onChange={e=>write({serial:e.target.value})}/></label></div></div>}</>
}
