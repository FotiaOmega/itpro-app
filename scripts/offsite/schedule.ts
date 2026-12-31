import {execFile} from 'node:child_process';
import {join} from 'node:path';
import {promisify} from 'node:util';

// Une copie chaque nuit, sans rien taper. L'ordinateur de Guillaume la lance lui-même : aucune autre machine ne voit la base en clair (D-096).
export const nightly='03:40';
type Run=(program:string,args:string[])=>Promise<unknown>;
const quoted=(text:string)=>"'"+text.replaceAll("'","'\\''")+"'";
export async function schedule({project,folder,problems=[],platform=process.platform,run=promisify(execFile)}:{project:string;folder:string;problems?:string[];platform?:string;run?:Run}):Promise<string>{
  if(problems.length)return 'Rien n’est planifié : règle d’abord ce qui est écrit au-dessus, puis relance cette commande.';
  const [hour,minute]=nightly.split(':').map(Number);
  if(platform!=='win32')return [`Pour une copie chaque nuit à ${hour} h ${minute}, tape « crontab -e », puis ajoute cette ligne :`,
    `${minute} ${hour} * * * cd ${quoted(project)} && npm run -s copie ${quoted(folder)} >> ${quoted(folder+'/journal.txt')} 2>&1`].join('\n');
  await run('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',join(project,'scripts','copie-planifiee.ps1'),'-Dossier',folder,'-Heure',nightly]);
  return [`C’est réglé : une copie se fait chaque nuit à ${hour} h ${minute}, ou dès que l’ordinateur s’allume, si ta session Windows est ouverte.`,
    'Le détail est dans journal.txt, à côté des copies. Si l’une échoue, un fichier apparaît sur ton bureau et y reste jusqu’à la prochaine réussite.',
    'Pour l’arrêter : Planificateur de tâches, « Arwetowa - copie de secours », puis Désactiver.'].join('\n');
}
