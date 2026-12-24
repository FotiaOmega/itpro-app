import type {PortalAlert} from './alerts';
import {emptyBook,type Book} from './invoicing';
import type {Entry} from './model';
import type {Marks} from './retention';

export class SessionChanged extends Error {}

export async function readSpace(expected:string,sessionOnly:boolean) {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),12000);
  try {
    const r=await fetch(sessionOnly?'/api/records?session=1':'/api/records',{
      cache:'no-store',credentials:'same-origin',mode:'same-origin',redirect:'error',signal:controller.signal
    });
    if(r.status===401 || r.status===403) throw new SessionChanged();
    if(!r.ok) throw Error();
    const data=await r.json() as {space:string,rows:Entry[],book?:Book,alerts?:PortalAlert[],marks?:Marks};
    if(typeof data.space!=='string' || !/^[0-9a-f]{64}$/.test(data.space)) throw Error();
    if(expected && data.space!==expected) throw new SessionChanged();
    if(!sessionOnly && !Array.isArray(data.rows)) throw Error();
    return {space:data.space,rows:sessionOnly?[]:data.rows,book:sessionOnly?emptyBook():data.book??emptyBook(),alerts:sessionOnly?undefined:data.alerts,marks:sessionOnly?undefined:data.marks};
  } finally {clearTimeout(timer)}
}
