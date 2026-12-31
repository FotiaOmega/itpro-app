import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {nightly,schedule} from '../scripts/offsite/schedule.ts';

// Une copie de secours chaque nuit, sans rien taper. Le Planificateur de tâches n'existe que sous Windows : ses commandes sont imitées ici, le script est le vrai.
const file=resolve('scripts/copie-planifiee.ps1');
test('Sous Windows, la tâche est créée par le script du projet',async()=>{
  const calls=[],words=await schedule({project:'C:\\projet',folder:'D:\\Mes copies',platform:'win32',run:async(...call)=>{calls.push(call)}});
  assert.equal(calls.length,1);
  const [[program,args]]=calls;
  assert.equal(program,'powershell.exe');
  assert.deepEqual(args.slice(-5),[join('C:\\projet','scripts','copie-planifiee.ps1'),'-Dossier','D:\\Mes copies','-Heure',nightly]);
  assert.match(words,/chaque nuit à 3 h 40/);assert.match(words,/journal\.txt/);assert.match(words,/Planificateur de tâches/);
});
test('Une copie qui signale un problème ne se planifie pas : elle le répéterait chaque nuit',async()=>{
  for(const platform of ['win32','linux'])assert.match(await schedule({project:'/projet',folder:'/copies',problems:['Journal abîmé.'],platform,run:async()=>assert.fail('rien ne se lance')}),/^Rien n’est planifié/);
});
test('Ailleurs, la commande donne la ligne à ajouter, sans rien changer',async()=>{
  const words=await schedule({project:'/home/léa/projet',folder:"/disque/l'atelier",platform:'linux',run:async()=>assert.fail('rien ne se lance')});
  assert.match(words,/crontab -e/);
  assert.ok(words.includes(`40 3 * * * cd '/home/léa/projet' && npm run -s copie '/disque/l'\\''atelier' >> '/disque/l'\\''atelier/journal.txt' 2>&1`),words);
});
test('Le script garde ses accents sous Windows, qui lit sinon un fichier dans un autre alphabet',()=>{
  assert.deepEqual([...readFileSync(file).subarray(0,3)],[0xef,0xbb,0xbf]);
});

// Sous Linux seulement : ailleurs, « le bureau » serait celui de la personne qui lance les tests.
const shell=process.platform!=='linux'?'joué sous Linux seulement':spawnSync('pwsh',['-Version']).status===0||'PowerShell absent';
function powershell(t,before,{folder='Mes copies',more=''}={}){
  const home=mkdtempSync(join(tmpdir(),'arwetowa-planifier-')),desk=join(home,'Desktop'),copies=join(home,folder);
  t.after(()=>rmSync(home,{recursive:true,force:true}));mkdirSync(desk);
  const play=(stubs,options=more,into=copies)=>spawnSync('pwsh',['-NoProfile','-NonInteractive','-Command',`${stubs};& '${file}' -Dossier '${into}' ${options};exit $LASTEXITCODE`],{encoding:'utf8',env:{...process.env,HOME:home,XDG_CONFIG_HOME:join(home,'.config')}});
  if(before)mkdirSync(copies);
  return {desk,copies,play};
}
// Ce que chaque commande de Windows reçoit, écrit sur une ligne.
const windows=['New-ScheduledTaskAction','New-ScheduledTaskTrigger','New-ScheduledTaskSettingsSet','Register-ScheduledTask'].map(name=>`function ${name}{'${name} '+($args -join ' | ')|Out-Host;'${name}'}`).join(';');
test('La tâche passe chaque nuit, ou dès que l’ordinateur s’allume, et seulement avec du réseau',{skip:shell!==true&&shell},t=>{
  const {copies,play}=powershell(t,true),{status,stdout,stderr}=play(windows,'-Heure 03:40'),line=name=>stdout.split('\n').find(text=>text.startsWith(name+' '))??'';
  assert.equal(status,0,stderr);
  assert.ok(line('New-ScheduledTaskAction').includes(`-File "${file}" -Dossier "${copies}"`),stdout);assert.match(line('New-ScheduledTaskAction'),/-WorkingDirectory/);
  assert.match(line('New-ScheduledTaskTrigger'),/-Daily.*-At.*03:40/);
  for(const word of ['-StartWhenAvailable','-RunOnlyIfNetworkAvailable','-AllowStartIfOnBatteries'])assert.ok(line('New-ScheduledTaskSettingsSet').includes(word),word);
  assert.match(line('Register-ScheduledTask'),/Arwetowa - copie de secours/);assert.match(line('Register-ScheduledTask'),/-Force/);
  assert.deepEqual(readdirSync(copies),[],'aucune copie ne part à ce moment');
  // Un disque entier : une seule barre avant le guillemet le ferait disparaître, et Windows lirait un autre dossier.
  assert.ok(play(windows,'-Heure 03:40','D:\\').stdout.includes('-Dossier "D:\\\\"'));
});
test('Une copie réussie se note dans le journal, sans rien d’autre',{skip:shell!==true&&shell},t=>{
  const {desk,copies,play}=powershell(t,true),good="function npm.cmd{\"npm $args\";'Copie faite : été';$global:LASTEXITCODE=0}";
  for(let i=0;i<2;i++)assert.equal(play(good).status,0);
  const journal=readFileSync(join(copies,'journal.txt'),'utf8');
  assert.equal(journal.match(/Copie faite : été/g).length,2);assert.ok(journal.includes('npm run -s copie '+copies));
  assert.deepEqual(readdirSync(desk),[]);
});
test('Une copie ratée se voit sur le bureau, jusqu’à la prochaine réussite',{skip:shell!==true&&shell},t=>{
  const {desk,copies,play}=powershell(t,true),bad="function npm.cmd{'La base en ligne ne répond pas.';$global:LASTEXITCODE=1}",good="function npm.cmd{'Copie faite';$global:LASTEXITCODE=0}";
  assert.equal(play(bad).status,1);
  const [name]=readdirSync(desk),text=readFileSync(join(desk,name),'utf8');
  assert.match(name,/Arwetowa/);assert.match(text,/ne répond pas/);assert.ok(text.includes(copies));
  assert.equal(play(good).status,0);assert.deepEqual(readdirSync(desk),[]);
  // Node absent, ou disque débranché : ce n'est jamais une réussite.
  assert.equal(play('').status,1);assert.equal(readdirSync(desk).length,1);
  const gone=powershell(t,false);
  assert.equal(gone.play(bad).status,1);assert.equal(readdirSync(gone.desk).length,1);assert.ok(!existsSync(gone.copies));
});
test('Le journal ne grossit pas sans fin',{skip:shell!==true&&shell},t=>{
  const {copies,play}=powershell(t,true);writeFileSync(join(copies,'journal.txt'),Array.from({length:3000},(_,i)=>'ligne '+i).join('\r\n'));
  play("function npm.cmd{'Copie faite';$global:LASTEXITCODE=0}");
  const lines=readFileSync(join(copies,'journal.txt'),'utf8').trim().split(/\r?\n/);
  assert.ok(lines.length<450&&lines.includes('ligne 2999')&&lines.at(-1)==='Copie faite',lines.length+' lignes');
});
