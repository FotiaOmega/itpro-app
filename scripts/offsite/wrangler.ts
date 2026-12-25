import {spawn} from 'node:child_process';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {stripVTControlCharacters} from 'node:util';
import type {Wrangler} from './base';

// Le Wrangler du projet, sans passer par « npx » : la même version partout, et les mêmes commandes sous Windows.
const own=fileURLToPath(new URL('../../node_modules/wrangler/bin/wrangler.js',import.meta.url));

// « logs » : un dossier effacé ensuite. Le journal de Wrangler contient l'adresse de l'export, qui donne toute la base pendant une heure.
export const launch=(logs:string,program=own):Wrangler=>(config,...args)=>new Promise((done,fail)=>{
  const child=spawn(process.execPath,[program,...args,'--config',config],{
    cwd:dirname(config),stdio:['ignore','pipe','pipe'],
    env:{...process.env,WRANGLER_LOG_PATH:join(logs,'journal'),WRANGLER_SEND_METRICS:'false',WRANGLER_HIDE_BANNER:'true'}
  });
  let out='',err='';
  child.stdout.setEncoding('utf8').on('data',(part:string)=>{out+=part});
  child.stderr.setEncoding('utf8').on('data',(part:string)=>{err+=part});
  child.on('error',fail).on('close',code=>code===0?done(out):fail(new Error(reason(out,err))));
});

function reason(out:string,err:string){
  const said=stripVTControlCharacters(err),start=said.indexOf('[ERROR]');
  let text=start<0?said+'\n'+stripVTControlCharacters(out):said.slice(start);
  try{text=(JSON.parse(out) as {error:{text:string}}).error.text}catch{}
  // Le journal vient d'être effacé, et une adresse d'export donnerait toute la base.
  text=text.replace(/^.*Logs were written to.*$/m,'').replace(/https?:\/\/[^\s?]+\?\S+/g,'[adresse masquée]').trim();
  return 'Wrangler s’est arrêté.\n'+text+(/CLOUDFLARE_API_TOKEN|not logged in/i.test(text)?'\nConnecte d’abord cet ordinateur à Cloudflare avec « npx wrangler login », puis recommence.':'');
}
