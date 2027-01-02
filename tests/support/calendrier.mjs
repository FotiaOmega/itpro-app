// Lance tous les tests comme si on était un autre jour, et ne montre que ce qui échoue. Un test doit passer n'importe quel jour :
// un délai repoussé au lundi en faisait échouer un chaque samedi et chaque dimanche.
//   node tests/support/calendrier.mjs                     les jours ci-dessous, trois minutes chacun
//   node tests/support/calendrier.mjs 2027-05-01T10:00    un seul, à l'heure de cet ordinateur
import {spawnSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,join} from 'node:path';

const root=dirname(dirname(dirname(fileURLToPath(import.meta.url)))),clock=pathToFileURL(join(root,'tests','support','horloge.mjs')).href;
// Un samedi, un dimanche, des fins de mois tard le soir, les deux changements d'heure, un jour férié, la fin d'une année et un 29 février.
const days=['2027-01-02T10:30','2027-01-03T10:30','2027-01-31T23:40','2027-02-28T12:00','2027-03-28T03:30','2027-05-01T10:00','2027-10-31T02:30','2027-12-31T23:50','2028-01-01T00:10','2028-02-29T11:00'];
const files=readdirSync(join(root,'tests')).filter(f=>f.endsWith('.mjs')).map(f=>join('tests',f));
let wrong=0;
for(const day of process.argv.length>2?process.argv.slice(2):days){
  const {stdout}=spawnSync(process.execPath,['--no-warnings','--import','tsx','--test',...files],{cwd:root,encoding:'utf8',maxBuffer:1e9,env:{...process.env,DECALAGE:String(Date.parse(day)-Date.now()),NODE_OPTIONS:'--no-warnings --import '+clock}});
  const failed=stdout.split('\n').filter(line=>/^not ok/.test(line)),passed=/^# pass (\d+)/m.exec(stdout)?.[1]??'0';
  wrong+=failed.length;console.log(day+' : '+passed+' réussis, '+failed.length+' en échec');for(const line of failed)console.log('  '+line);
}
process.exit(wrong?1:0);
