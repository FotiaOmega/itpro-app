import {inflateSync} from 'node:zlib';

// Le texte d'un PDF, tel qu'un lecteur le montre : une ligne écrite par ligne lue.
const letters=new TextDecoder('windows-1252');
export function pdfText(bytes){
  return [...Buffer.from(bytes).toString('latin1').matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)]
    .map(([,data])=>{try{return inflateSync(Buffer.from(data,'latin1')).toString('latin1')}catch{return ''}}).join('\n')
    .replace(/<([0-9A-F]+)> Tj/gi,(_,hex)=>letters.decode(Buffer.from(hex,'hex')));
}
