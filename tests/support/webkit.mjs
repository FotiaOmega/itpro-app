// Pilote le moteur de Safari (WebKitGTK) par le protocole WebDriver, sans rien ajouter au projet.
// Sous Linux : sudo apt install webkit2gtk-driver xvfb openssl
import {execFileSync,spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {request} from 'node:http';
import {createServer} from 'node:https';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {freePort,until} from '../navigateur/outils.mjs';

const has=name=>{try{execFileSync('which',[name],{stdio:'ignore'});return true}catch{return false}};
export const missing=()=>['WebKitWebDriver','Xvfb','openssl'].filter(name=>!has(name));

// Safari refuse un cookie protégé sur « http://localhost », là où Chromium l'accepte. Une porte en HTTPS se met donc devant le serveur d'essai.
// Son certificat ne vit que le temps de l'essai. « cut » coupe le réseau pour de vrai : les demandes en cours tombent aussi. « lose » ne perd que les adresses choisies.
export async function secureDoor(inner){
  const folder=mkdtempSync(join(tmpdir(),'arwetowa-porte-')),key=join(folder,'cle.pem'),cert=join(folder,'certificat.pem'),sockets=new Set();let open=true,lost;
  try{
    execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost','-keyout',key,'-out',cert],{stdio:'ignore'});
    const door=createServer({key:readFileSync(key),cert:readFileSync(cert)},(ask,answer)=>{
      if(!open||lost?.test(ask.url))return void ask.socket.destroy();
      const relay=request({host:'127.0.0.1',port:inner,method:ask.method,path:ask.url,headers:ask.headers},from=>{answer.writeHead(from.statusCode,from.headers);from.pipe(answer)});
      relay.on('error',()=>answer.destroy());ask.pipe(relay);
    });
    door.on('connection',socket=>{sockets.add(socket);socket.on('close',()=>sockets.delete(socket))});
    await new Promise(ready=>door.listen(0,'127.0.0.1',ready));
    const drop=()=>{for(const socket of sockets)socket.destroy()};
    return {base:'https://localhost:'+door.address().port,cut(){open=false;drop()},restore(){open=true;lost=undefined},lose(which){lost=which},close(){drop();door.close()}};
  }finally{rmSync(folder,{recursive:true,force:true})}
}

// Une page dans ce moteur, à la taille d'un téléphone. Les gestes sont ceux du système : un appui, des touches, un doigt.
export async function webkitPage({width=447,height=900}={}){
  const started=[],stop=()=>{for(const one of started.reverse())one.kill()};
  try{
    // L'écran virtuel choisit un numéro libre et le dit.
    const screen=spawn('Xvfb',['-displayfd','3','-screen','0','1600x1400x24'],{stdio:['ignore','ignore','ignore','pipe']});started.push(screen);
    let number='';screen.stdio[3].on('data',text=>{number+=text});await until(()=>/\d+\n/.test(number),'écran virtuel');
    const port=await freePort(),env={...process.env,DISPLAY:':'+number.trim(),WEBKIT_DISABLE_COMPOSITING_MODE:'1',LANG:'fr_FR.UTF-8',LANGUAGE:'fr',TZ:'Europe/Paris'};
    started.push(spawn('WebKitWebDriver',['--port='+port],{env,stdio:'ignore'}));
    const call=async(method,path,body)=>{
      const answer=await fetch('http://127.0.0.1:'+port+path,{method,...(body&&{body:JSON.stringify(body)})}),{value}=await answer.json();
      if(value?.error)throw Error(value.error+' : '+String(value.message).slice(0,300));
      return value;
    };
    await until(()=>call('GET','/status').then(()=>true,()=>false),'pilote du moteur');
    const {sessionId,capabilities}=await call('POST','/session',{capabilities:{alwaysMatch:{acceptInsecureCerts:true}}}),here='/session/'+sessionId;
    const run=(work,...args)=>call('POST',here+'/execute/sync',{script:'return ('+work+')(...arguments)',args});
    const page={
      version:capabilities.browserName+' '+capabilities.browserVersion,run,
      go:url=>call('POST',here+'/url',{url}),
      // Pour ce qui prend du temps dans la page : une demande, une image, la base de l'appareil.
      async later(work,...args){
        const answer=await call('POST',here+'/execute/async',{script:'const done=arguments[arguments.length-1];Promise.resolve(('+work+')(...[...arguments].slice(0,-1))).then(value=>done({value}),error=>done({error:String(error)}))',args});
        if(answer.error)throw Error(answer.error);
        return answer.value;
      },
      cookie:({name,value})=>call('POST',here+'/cookie',{cookie:{name,value,path:'/',secure:true,httpOnly:true,sameSite:'Strict'}}),
      until:(work,what,...args)=>until(()=>run(work,...args).catch(()=>null),what),
      // Attend une commande, l'amène au milieu de l'écran, puis agit dessus. « find » la cherche dans la page et la rend.
      async spot(find,what,...args){
        await page.until('(...args)=>{const el=('+find+')(...args);if(!el)return false;document.querySelectorAll("[data-essai]").forEach(one=>one.removeAttribute("data-essai"));el.setAttribute("data-essai","");el.scrollIntoView({block:"center"});return true}',what,...args);
        const [id]=Object.values(await call('POST',here+'/element',{using:'css selector',value:'[data-essai]'})),at=here+'/element/'+id;
        return {click:()=>call('POST',at+'/click',{}),type:text=>call('POST',at+'/value',{text})};
      },
      gesture:actions=>call('POST',here+'/actions',{actions}),
      picture:async()=>Buffer.from(await call('GET',here+'/screenshot'),'base64'),
      async close(){await call('DELETE',here).catch(()=>{});stop()}
    };
    await call('POST',here+'/window/rect',{width,height});
    return page;
  }catch(error){stop();throw error}
}
