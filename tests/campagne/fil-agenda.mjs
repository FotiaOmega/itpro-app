// Lit un agenda dans un fil à part, pour « calculs.mjs ».
import {register} from 'tsx/esm/api';
import {parentPort} from 'node:worker_threads';
register();
const {readAvailability}=await import('../../app/readAgenda.ts');
parentPort.on('message',text=>{let bad='';try{const {blocks}=readAvailability(text,'2027-01-10');if(!blocks.every(b=>b.end>b.start))bad='plage vide'}catch{/* refus normal */}parentPort.postMessage({bad})});
