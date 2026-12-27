import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openBase,asD1} from './support/base.mjs';
import {askCode,loginScreen,checkCode,signOut,currentAccount} from '../lib/login.ts';

const minute=60_000,day=24*60*minute;
const link='https://burodepoche.test/api/login';
const paul='paul@exemple.fr',lea='lea@exemple.fr',stranger='inconnu@exemple.fr';

// Un navigateur garde ses cookies. Le courrier part dans « mails » au lieu de Brevo.
function bench({allowed=paul+', '+lea}={}){
  const sqlite=openBase(),db=asD1(sqlite),mails=[];
  const state={now:Date.UTC(2026,11,24,9),allowed,pending:[],guard:{site:'',human:async()=>true}};
  const context=()=>({db,allowed:state.allowed,now:state.now,pace:state.pace,guard:state.guard,
    send:async(to,code)=>{mails.push({to,code});return true},background:work=>state.pending.push(work)});
  function browser(ip='203.0.113.1'){
    const jar=new Map();
    const request=(path,body,headers={})=>new Request(link+path,{method:'POST',body:typeof body==='string'?body:JSON.stringify(body),headers:{
      'Content-Type':'application/json','X-App-Request':'manager','Sec-Fetch-Site':'same-origin','CF-Connecting-IP':ip,
      Cookie:[...jar].map(([k,v])=>k+'='+v).join('; '),...headers}});
    const keep=response=>{
      for(const line of response.headers.getSetCookie()){
        const [,name,value]=/^([^=]+)=([^;]*)/.exec(line);
        if(/Max-Age=0(;|$)/.test(line))jar.delete(name);else jar.set(name,value);
      }
      return response;
    };
    return {
      jar,request,
      ask:async(email,headers)=>{const r=keep(await askCode(request('/code',{email},headers),context()));await Promise.all(state.pending.splice(0));return r},
      check:async(code,headers)=>keep(await checkCode(request('/verify',{code},headers),context())),
      leave:async(body={})=>keep(await signOut(request('/logout',body),context())),
      who:()=>currentAccount(request('/who',{}),context())
    };
  }
  const enter=async(email,ip)=>{const b=browser(ip);await b.ask(email);assert.equal((await b.check(mails.at(-1).code)).status,200);return b};
  const count=table=>sqlite.prepare('SELECT COUNT(*) AS n FROM '+table).get().n;
  return {state,mails,browser,enter,count,context,dump:()=>['accounts','sessions','login_codes','limits'].map(t=>JSON.stringify(sqlite.prepare('SELECT * FROM '+t).all())).join('\n')};
}
const wrong=code=>String((Number(code)+1)%100_000_000).padStart(8,'0');

test('Les événements relient demande, échecs, session et sortie sans révéler de données personnelles',async t=>{
  const lines=[];
  t.mock.method(console,'info',line=>lines.push(JSON.parse(line)));
  const {browser,mails}=bench(),b=browser();
  await b.ask(paul);
  const challenge=b.jar.get('__Host-code'),{code}=mails[0];
  await b.check(wrong(code));
  await b.check(code);
  const token=b.jar.get('__Host-session');
  await b.leave();
  await b.ask('invalide');
  assert.deepEqual(lines.map(x=>[x.event,x.result]),[
    ['login_request','accepted'],['login_verify','denied'],['login_verify','success'],['logout','success'],['login_request','denied']
  ]);
  const [a,bad,good,out,denied]=lines;
  assert.match(a.challenge,/^[a-f0-9]{32}$/);
  assert.equal(a.challenge,bad.challenge);
  assert.equal(a.challenge,good.challenge);
  assert.match(out.session,/^[a-f0-9]{32}$/);
  assert.equal(good.session,out.session);
  assert.notEqual(a.challenge,out.session);
  assert.match(denied.request,/^[a-f0-9-]{36}$/);
  for(const secret of [challenge,token,paul,'203.0.113.1',code,wrong(code),'invalide'])assert.ok(!JSON.stringify(lines).includes(secret));
});

test('La demande et la validation ne renvoient ni adresse ni code dans le JSON',async()=>{
 const {browser,mails}=bench(),b=browser();
 const ask=await b.ask(paul);
 assert.equal(ask.status,202);
 assert.deepEqual(await ask.json(),{});
 const verify=await b.check(mails[0].code);
 assert.equal(verify.status,200);
 assert.deepEqual(await verify.json(),{});
});

test('Configuration incomplète du service de connexion, sans envoi ni ouverture de session',async()=>{
 const {browser,context,mails,count}=bench(),b=browser();
 for(const missing of [{send:null},{guard:null},{send:null,guard:null}]){
  const res=await askCode(b.request('/code',{email:paul}),{...context(),...missing});
  assert.equal(res.status,503);
  assert.deepEqual(await res.json(),{message:'Connexion momentanément indisponible. Réessaie dans un instant.'});
  assert.deepEqual(res.headers.getSetCookie(),[]);
 }
 assert.equal(mails.length,0);
 for(const table of ['login_codes','sessions','limits'])assert.equal(count(table),0);
});
// Même contrat que la limite de débit de Cloudflare : un compteur par clé, sur une minute.
function pacer(max){const keys=new Map();return {keys,async limit({key}){keys.set(key,(keys.get(key)??0)+1);return {success:keys.get(key)<=max}}}}

test('Le code reçu par e-mail ouvre une session, gardée dans un cookie illisible par la page',async()=>{
  const {browser,mails}=bench(),b=browser();
  const asked=await b.ask('  Paul@Exemple.fr ');
  assert.equal(asked.status,202);
  assert.equal(mails.length,1);assert.equal(mails[0].to,paul);assert.match(mails[0].code,/^\d{8}$/);
  assert.equal(await b.who(),null);
  const opened=await b.check(mails[0].code);
  assert.equal(opened.status,200);
  const account=await b.who();
  assert.equal(account.email,paul);assert.equal(account.company,null);
  for(const response of [asked,opened]){
    const cookies=response.headers.getSetCookie();
    assert.ok(cookies.length);
    for(const line of cookies){
      assert.match(line,/^__Host-/);
      for(const part of ['Path=/','Secure','HttpOnly','SameSite=Strict'])assert.ok(line.split('; ').includes(part),part);
    }
    assert.match(response.headers.get('cache-control'),/no-store/);
    // « no-referrer » ferait envoyer « Origin: null » à Safari, et l'application refuserait ses propres pages.
    assert.equal(response.headers.get('referrer-policy'),'same-origin');
    assert.doesNotMatch(await response.text(),new RegExp(mails[0].code));
  }
});

test('Revenir plus tard avec la même adresse retrouve le même compte',async()=>{
  const {enter,state,count}=bench();
  const first=await (await enter(paul)).who();
  state.now+=2*minute;
  const second=await (await enter(paul)).who();
  assert.ok(first.account);assert.equal(first.account,second.account);
  assert.equal(count('accounts'),1);assert.equal(count('sessions'),2);
});

test('Une adresse sans accès reçoit la même réponse, mais aucun e-mail et aucune entrée',async()=>{
  const {browser,mails,count,dump}=bench();
  const known=await browser('203.0.113.1').ask(paul),b=browser('203.0.113.2'),refused=await b.ask(stranger);
  assert.equal(refused.status,known.status);assert.equal(await refused.text(),await known.text());
  const shape=r=>r.headers.getSetCookie().map(line=>line.replace(/=[0-9a-f]{64}/,'=…'));
  assert.deepEqual(shape(refused),shape(known));
  assert.deepEqual(mails.map(m=>m.to),[paul]);
  assert.equal((await b.check('00000000')).status,401);
  assert.equal(await b.who(),null);assert.equal(count('accounts'),0);
  assert.doesNotMatch(dump(),/inconnu/);
});

test('Liste vide ou absente : personne ne reçoit de code',async()=>{
  for(const allowed of [undefined,'',' , ',null]){
    const {browser,mails,state}=bench();state.allowed=allowed;
    assert.equal((await browser().ask(paul)).status,202);
    assert.equal(mails.length,0);
  }
});

test('Une adresse retirée de la liste perd l’accès aussitôt, session ouverte comprise',async()=>{
  const {enter,state,browser,mails}=bench();
  const open=await enter(paul),late=browser('203.0.113.9');
  await late.ask(lea);const code=mails.at(-1).code;
  state.allowed='';
  assert.equal(await open.who(),null);
  assert.equal((await late.check(code)).status,401);
  state.allowed=paul;
  assert.equal((await open.who()).email,paul);
});

test('Le code ne vaut que dans le navigateur qui l’a demandé',async()=>{
  const {browser,mails}=bench(),mine=browser(),other=browser('203.0.113.2');
  await mine.ask(paul);
  const {code}=mails[0];
  assert.equal((await other.check(code)).status,401);
  await other.ask(lea);
  assert.equal((await other.check(code)).status,401);
  assert.equal((await mine.check(code)).status,200);
});

test('Cinq essais au plus : ensuite même le bon code est refusé',async()=>{
  const {browser,mails}=bench();
  const patient=browser();await patient.ask(paul);const first=mails[0].code;
  for(let i=0;i<4;i++)assert.equal((await patient.check(wrong(first))).status,401);
  assert.equal((await patient.check(first)).status,200);
  const guesser=browser('203.0.113.2');await guesser.ask(lea);const second=mails[1].code;
  for(let i=0;i<5;i++)assert.equal((await guesser.check(wrong(second))).status,401);
  assert.equal((await guesser.check(second)).status,401);
});

test('Un code ne sert qu’une fois, même envoyé deux fois au même instant',async()=>{
  const {browser,mails,count,context}=bench(),b=browser();
  await b.ask(paul);
  const {code}=mails[0],twice=[b.request('/verify',{code}),b.request('/verify',{code})];
  const results=await Promise.all(twice.map(r=>checkCode(r,context())));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,401]);
  assert.equal(count('sessions'),1);assert.equal(count('login_codes'),0);
});

test('Le code expire après dix minutes et la session après trente jours',async()=>{
  const {browser,mails,state,enter,count}=bench();
  const slow=browser();await slow.ask(paul);
  state.now+=10*minute;
  assert.equal((await slow.check(mails[0].code)).status,401);
  const b=await enter(lea);
  state.now+=30*day-1;assert.equal((await b.who()).email,lea);
  state.now+=1;assert.equal(await b.who(),null);
  // Rien de périmé ne s'accumule : la demande suivante fait le ménage.
  await browser().ask(paul);
  assert.equal(count('sessions'),0);assert.equal(count('login_codes'),1);
});

test('Demandes répétées : un e-mail par minute, quatre par quart d’heure et par adresse',async()=>{
  const {browser,mails,state}=bench(),b=browser();
  await b.ask(paul);
  const kept=new Map(b.jar);
  // Double clic : réponse identique, et le premier code reste utilisable.
  assert.equal((await b.ask(paul)).status,202);
  assert.equal(mails.length,1);assert.deepEqual(b.jar,kept);
  // Une autre adresse n'est pas bloquée.
  await b.ask(lea);assert.equal(mails.length,2);
  for(let i=0;i<5;i++){state.now+=minute;assert.equal((await b.ask(paul)).status,202)}
  assert.equal(mails.filter(m=>m.to===paul).length,4);
  state.now+=15*minute;await b.ask(paul);
  assert.equal(mails.filter(m=>m.to===paul).length,5);
});

test('Un même poste est arrêté à la treizième demande, sans pénaliser les autres',async()=>{
  const {browser,mails,state}=bench(),noisy=browser('198.51.100.7');
  for(let i=0;i<12;i++)assert.equal((await noisy.ask('essai'+i+'@exemple.fr')).status,202);
  const stopped=await noisy.ask(paul);
  assert.equal(stopped.headers.get('Retry-After'),'900');
  assert.equal(stopped.status,429);assert.match((await stopped.json()).message,/minutes/);
  assert.equal(mails.length,0);
  assert.equal((await browser('198.51.100.8').ask(paul)).status,202);assert.equal(mails.length,1);
  state.now+=15*minute;
  assert.equal((await noisy.ask(lea)).status,202);assert.equal(mails.length,2);
});

test('En IPv6, changer d’adresse sans changer de connexion ne remet pas le compteur à zéro',async()=>{
  const {browser,count}=bench();
  // Le même réseau, écrit de trois façons, puis le réseau du voisin.
  for(let i=0;i<12;i++)assert.equal((await browser('2001:db8:1:2:'+i+'::1').ask('essai'+i+'@exemple.fr')).status,202);
  assert.equal((await browser('2001:DB8:1:2:ffff:ffff:ffff:ffff').ask(paul)).status,429);
  assert.equal((await browser('2001:0db8:0001:0002::9').ask(paul)).status,429);
  assert.equal((await browser('2001:db8:1:3::1').ask(paul)).status,202);
  // Des zéros raccourcis au début du réseau : deux connexions restent deux connexions.
  const before=count('limits');
  await browser('2001:db8::1').ask('a@exemple.fr');await browser('2001:db8:0:0:5::1').ask('b@exemple.fr');
  assert.equal(count('limits')-before,1+2*2);
  // Une adresse IPv4 écrite à la façon d'IPv6 est la même que l'adresse simple.
  for(let i=0;i<12;i++)await browser('198.51.100.7').ask('autre'+i+'@exemple.fr');
  assert.equal((await browser('::ffff:198.51.100.7').ask(paul)).status,429);
  assert.equal((await browser('::ffff:198.51.100.8').ask(paul)).status,202);
});

test('La sixième demande de la minute est refusée sans toucher à la base',async()=>{
  const {browser,mails,state,dump}=bench();state.pace=pacer(5);
  const noisy=browser('198.51.100.7');
  for(let i=0;i<5;i++)assert.equal((await noisy.ask('essai'+i+'@exemple.fr')).status,202);
  const before=dump(),stopped=await noisy.ask(paul);
  assert.equal(stopped.headers.get('Retry-After'),'60');
  assert.equal(stopped.status,429);assert.match((await stopped.json()).message,/une minute/);
  assert.equal(dump(),before);assert.equal(mails.length,0);
  assert.equal((await browser('198.51.100.8').ask(paul)).status,202);
  // Cloudflare compte sur une empreinte : l'adresse internet n'est écrite nulle part de plus.
  for(const key of state.pace.keys.keys())assert.match(key,/^[0-9a-f]{64}$/);
  // Une demande venue d'un autre site ne consomme rien.
  const used=[...state.pace.keys.values()].join();
  await noisy.ask(paul,{'Sec-Fetch-Site':'cross-site'});
  assert.equal([...state.pace.keys.values()].join(),used);
});

test('Des essais de code en rafale s’arrêtent avant la base, et le bon code reste valable',async()=>{
  const {browser,mails,state,dump}=bench(),b=browser();
  await b.ask(paul);const {code}=mails[0];
  state.pace=pacer(3);
  for(let i=0;i<3;i++)assert.equal((await b.check(wrong(code))).status,401);
  const before=dump(),stopped=await b.check(code);
  assert.equal(stopped.headers.get('Retry-After'),'60');
  assert.equal(stopped.status,429);assert.match((await stopped.json()).message,/une minute/);
  assert.equal(dump(),before);
  state.pace=pacer(3);
  assert.equal((await b.check(code)).status,200);
});

test('L’écran de connexion lit la clé publique, et rien d’autre',async()=>{
  const human=async()=>true;
  for(const [guard,site] of [[{site:'cle',human,secret:'x'},'cle'],[{site:'',human},''],[null,'']])assert.deepEqual(await loginScreen(guard).json(),{site});
});

test('Sans la vérification contre les robots, aucun e-mail ne part et rien n’est écrit',async()=>{
  const {browser,mails,state,dump,context}=bench(),b=browser('198.51.100.7'),seen=[],before=dump();
  state.guard={site:'cle',async human(token,request){seen.push([token,new URL(request.url).pathname]);if(token==='panne')throw Error('réseau');return token==='bon'}};
  const ask=human=>askCode(b.request('/code',{email:paul,...(human&&{human})}),context());
  for(const token of ['',null,'mauvais']){
    const refused=await ask(token);
    assert.equal(refused.status,403);assert.match((await refused.json()).message,/vérification de sécurité/i);
    assert.deepEqual(refused.headers.getSetCookie(),[]);
  }
  assert.equal((await ask('panne')).status,503);
  assert.equal(dump(),before);assert.equal(mails.length,0);
  assert.equal((await ask('bon')).status,202);
  assert.equal(mails.length,1);assert.deepEqual(seen.at(-1),['bon','/api/login/code']);
  // Une rafale s'arrête à la limite de débit : elle ne coûte aucune vérification.
  state.pace=pacer(0);const checks=seen.length;
  assert.equal((await ask('bon')).status,429);assert.equal(seen.length,checks);
  // En ligne, sans clés, la connexion est fermée.
  state.pace=undefined;
  for(const guard of [null,undefined]){state.guard=guard;assert.equal((await ask('bon')).status,503)}
  assert.equal(mails.length,1);
});

test('La limite de débit en panne n’empêche pas de se connecter',async()=>{
  const {enter,state}=bench();state.pace={async limit(){throw Error('panne')}};
  assert.equal((await (await enter(paul)).who()).email,paul);
});

test('La base ne contient ni code, ni jeton, ni adresse IP',async()=>{
  const {browser,mails,dump}=bench(),b=browser('198.51.100.7');
  await b.ask(paul);const waiting=dump();
  await b.check(mails[0].code);const open=dump();
  for(const secret of [mails[0].code,...b.jar.values(),'198.51.100.7'])for(const text of [waiting,open])assert.equal(text.includes(secret),false);
});

test('Se déconnecter ferme cet appareil, ou tous ceux du compte',async()=>{
  const {enter,state}=bench();
  const phone=await enter(paul);state.now+=2*minute;
  const laptop=await enter(paul),colleague=await enter(lea);
  const old=new Map(phone.jar);
  assert.equal((await phone.leave()).status,200);
  assert.equal(phone.jar.size,0);
  for(const [k,v] of old)phone.jar.set(k,v);
  assert.equal(await phone.who(),null);
  assert.equal((await laptop.who()).email,paul);
  state.now+=2*minute;
  const tablet=await enter(paul);
  assert.equal((await tablet.leave({everywhere:true})).status,200);
  assert.equal(await laptop.who(),null);assert.equal(await tablet.who(),null);
  assert.equal((await colleague.who()).email,lea);
});

test('Demandes étrangères ou mal formées refusées, sans e-mail ni compteur',async()=>{
  const {browser,mails,context,count}=bench(),b=browser();
  for(const [headers,status] of [
    [{'Sec-Fetch-Site':'cross-site'},403],[{'Sec-Fetch-Site':'same-site'},403],[{'X-App-Request':''},403],
    [{'Content-Type':'text/plain'},415]
  ]){
    assert.equal((await b.ask(paul,headers)).status,status);
    assert.equal((await b.check('12345678',headers)).status,status);
    assert.equal((await signOut(b.request('/logout',{},headers),context())).status,status);
  }
  const old=new Request(link+'/code',{method:'POST',body:JSON.stringify({email:paul}),headers:{'Content-Type':'application/json','X-App-Request':'manager',Origin:'https://autre.test'}});
  assert.equal((await askCode(old,context())).status,403);
  for(const email of ['','paul','paul@','@exemple.fr','paul@exemple','a b@exemple.fr','paul@exemple.fr,lea@exemple.fr','x'.repeat(250)+'@exemple.fr',null,['paul@exemple.fr']])
    assert.equal((await b.ask(email)).status,422);
  assert.equal((await askCode(b.request('/code','{'),context())).status,400);
  assert.equal((await askCode(b.request('/code',{email:paul,extra:'x'.repeat(3000)}),context())).status,413);
  await b.ask(paul);
  for(const code of ['1234567','123456789','abcdefgh','',12345678,null])assert.equal((await b.check(code)).status,422);
  assert.equal((await b.check(mails[0].code)).status,200);
  assert.equal(count('login_codes'),0);assert.equal(mails.length,1);
});

test('Sans service d’envoi, la demande est refusée avant toute écriture',async()=>{
  const {browser,context,count}=bench(),b=browser();
  const answer=await askCode(b.request('/code',{email:paul}),{...context(),send:null});
  assert.equal(answer.status,503);assert.deepEqual(answer.headers.getSetCookie(),[]);
  for(const table of ['limits','login_codes'])assert.equal(count(table),0);
});

test('Un envoi raté se voit dans le journal, sans l’adresse ni le code',async t=>{
  const log=t.mock.method(console,'error',()=>{});
  const {browser,context}=bench(),b=browser(),work=[];
  const answer=await askCode(b.request('/code',{email:paul}),{...context(),send:async()=>false,background:w=>work.push(w)});
  await Promise.all(work);
  assert.equal(answer.status,202);
  assert.equal(log.mock.callCount(),1);
  assert.deepEqual(JSON.parse(log.mock.calls[0].arguments[0]),{event:'login_mail_failed'});
});

test('Base indisponible : refus propre, sans détail technique',async()=>{
  const {browser,context}=bench(),b=browser(),broken={prepare(){throw Error('détail confidentiel')},batch(){throw Error('détail confidentiel')}};
  b.jar.set('__Host-session','a'.repeat(64));b.jar.set('__Host-code','b'.repeat(64));
  for(const answer of [await askCode(b.request('/code',{email:paul}),{...context(),db:broken}),
    await checkCode(b.request('/verify',{code:'12345678'}),{...context(),db:broken}),
    await signOut(b.request('/logout',{}),{...context(),db:broken})]){
    assert.equal(answer.status,503);assert.doesNotMatch(await answer.text(),/confidentiel/);
  }
});
