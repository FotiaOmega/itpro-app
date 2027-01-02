// Décale l'horloge du programme de « DECALAGE » millisecondes : les tests croient être un autre jour (« calendrier.mjs »).
import {DatabaseSync} from 'node:sqlite';
const offset=Number(process.env.DECALAGE||0);
if(offset){
  const Real=globalThis.Date,now=()=>Real.now()+offset;
  globalThis.Date=new Proxy(Real,{construct:(type,args,made)=>Reflect.construct(type,args.length?args:[now()],made===globalThis.Date?type:made),apply:()=>new Real(now()).toString(),get:(type,key)=>key==='now'?now:Reflect.get(type,key)});
  // Les verrous de la base lisent l'heure avec « unixepoch() » : elle suit la même horloge.
  const {exec}=DatabaseSync.prototype,ready=new WeakSet();
  DatabaseSync.prototype.exec=function(sql){if(!ready.has(this)){ready.add(this);this.function('unixepoch',{varargs:true},()=>Math.floor(now()/1000))}return exec.call(this,sql)};
}
