// « npm run dev ». Wrangler ne lit dans « .dev.vars » que les clés obligatoires de « wrangler.jsonc » (« secrets.required ») : un réglage facultatif,
// comme une caisse simulée, n'arriverait jamais au serveur, et rien ne le dirait. Ce script les ajoute à une configuration jetable, hors du projet.
import {spawn} from 'node:child_process';
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';

// Les réglages facultatifs, tels que « app/env.d.ts » les nomme.
export const optional=['ABONNEMENTS','PAIEMENT','STRIPE_CLE','STRIPE_SIGNATURE','CAISSE','CAISSE_STRIPE_CLE','CAISSE_STRIPE_SIGNATURE','DOMAINES','DOMAINE_ZONE','DOMAINE_JETON','DOMAINE_CIBLE','CLE_DOUBLE_VERIFICATION','SIMULATIONS','QUOTAS','EXTENSIONS','NOTIFICATIONS_CLE','SMS_OUVERT','AR24_JETON','AR24_CLE','ANTHROPIC_CLE','ANTHROPIC_MODELE','GOOGLE_JETON','PLATEFORME_URL','PLATEFORME_CONNEXION','PLATEFORME_CLIENT','PLATEFORME_SECRET','CARTE','INDICE_PRIX','APPELS','VISIO_CLE','VISIO_JETON'];
export const chosen=text=>Object.fromEntries(text.split(/\r?\n/).map(line=>line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/)).filter(m=>m&&optional.includes(m[1])&&m[2]).map(([,name,value])=>[name,value.replace(/^(["'])(.*)\1$/,'$2')]));
// La même configuration, avec ces réglages en plus. Le programme se cherche alors depuis le projet, et la version d'essai en ligne n'a rien à faire ici.
export function withSettings(source,extra,root){
  const {config,error}=ts.parseConfigFileTextToJson('wrangler.jsonc',source);
  if(error)throw Error('Configuration illisible : wrangler.jsonc');
  const {env,...rest}=config;void env;
  return JSON.stringify({...rest,$schema:undefined,main:join(root,config.main),vars:{...config.vars,...extra}},null,1);
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const root=fileURLToPath(new URL('..',import.meta.url)),secrets=join(root,'.dev.vars'),text=existsSync(secrets)?readFileSync(secrets,'utf8'):'',extra=chosen(text),names=Object.keys(extra),env={...process.env};
  let folder='';
  if(names.length){
    folder=mkdtempSync(join(tmpdir(),'arwetowa-dev-'));
    writeFileSync(join(folder,'wrangler.jsonc'),withSettings(readFileSync(join(root,'wrangler.jsonc'),'utf8'),extra,root));writeFileSync(join(folder,'.dev.vars'),text,{mode:0o600});
    env.CLOUDFLARE_VITE_WRANGLER_CONFIG_PATH=join(folder,'wrangler.jsonc');
    console.log('Réglages facultatifs pris dans .dev.vars : '+names.join(', '));
  }
  const server=spawn(process.execPath,[join(root,'node_modules/vinext/dist/cli.js'),'dev','--port','5173',...process.argv.slice(2)],{cwd:root,env,stdio:'inherit'});
  const clean=()=>{if(folder)rmSync(folder,{recursive:true,force:true});folder=''};
  for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.kill(signal));
  server.on('exit',code=>{clean();process.exit(code??0)});process.on('exit',clean);
}
