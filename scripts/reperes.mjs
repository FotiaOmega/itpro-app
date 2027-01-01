// Prépare « app/reperes.json », les modèles qui repèrent un visage et une plaque d'immatriculation sur une photo (« app/spotting.ts »).
// Ils viennent d'OpenCV, logiciel libre. À relancer seulement pour changer de modèle :
//   pip download --no-deps "opencv-python-headless<5", ouvrir le paquet, puis node scripts/reperes.mjs <dossier cv2/data>
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const folder=process.argv[2];
if(!folder)throw Error('Donne le dossier des modèles d’OpenCV (cv2/data).');
const numbers=text=>text.trim().split(/\s+/).map(Number),short=n=>Number(n.toPrecision(7)),between=(text,tag)=>[...text.matchAll(new RegExp('<'+tag+'>([^]*?)</'+tag+'>','g'))].map(m=>m[1]);
function model(file){
  const text=readFileSync(join(folder,file),'utf8').replace(/<!--[^]*?-->/g,''),size=tag=>Number(text.match(new RegExp('<'+tag+'>(\\d+)</'+tag+'>'))[1]),[stages,features]=[text.split('<stages>')[1].split('</stages>')[0],text.split('<features>')[1].split('</features>')[0]];
  return {w:size('width'),h:size('height'),
    // Une forme : droite (0) ou inclinée (1), puis ses rectangles, chacun avec son poids.
    f:features.split('<rects>').slice(1).map(one=>[+/<tilted>1/.test(one),...between(one.split('</rects>')[0],'_').flatMap(numbers)]),
    // Une étape : son seuil, puis ses arbres. Un arbre : ses questions (suite si petit, suite si grand, forme, seuil), puis ses réponses.
    s:stages.split('<stageThreshold>').slice(1).map(stage=>[short(parseFloat(stage)),between(stage,'internalNodes').map((nodes,i)=>[numbers(nodes).map(short),numbers(between(stage,'leafValues')[i]).map(short)])])};
}
const models={visage:model('haarcascade_frontalface_alt2.xml'),plaque:model('haarcascade_russian_plate_number.xml')};
writeFileSync(new URL('../app/reperes.json',import.meta.url),JSON.stringify(models)+'\n');
for(const [name,{w,h,f,s}] of Object.entries(models))console.log(name+' : '+w+' × '+h+', '+f.length+' formes, '+s.length+' étapes, '+s.reduce((sum,[,trees])=>sum+trees.length,0)+' arbres');
