// Rassemble les licences des logiciels libres livrés au navigateur : elles demandent d'accompagner chaque copie.
// À relancer quand une dépendance arrive ou part : node scripts/licences.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const names = ['react', 'react-dom', 'react-server-dom-webpack', 'scheduler', 'next', 'vinext', 'zod', 'lucide-react',
  'pdf-lib', '@pdf-lib/standard-fonts', '@pdf-lib/upng', '@pdf-lib/fontkit', 'pako', 'tslib', 'ical.js', 'uqr', 'jsqr'];
// Où trouver le code source, quand la licence demande de le dire.
const sources = { 'ical.js': 'https://github.com/kewisch/ical.js', 'Police DejaVu Sans Condensed': 'https://dejavu-fonts.github.io', 'OpenCV (modèles de repérage)': 'https://github.com/opencv/opencv/tree/4.x/data/haarcascades' };
// Un paquet sans fichier de licence, et ce qui ne vient pas d'un paquet : leur texte est dans scripts/licences.
const own = { '@pdf-lib/fontkit': 'fontkit.txt', 'Police DejaVu Sans Condensed': 'dejavu.txt', 'OpenCV (modèles de repérage)': 'opencv.txt' };
names.push('Police DejaVu Sans Condensed', 'OpenCV (modèles de repérage)');
const line = '='.repeat(72);
const parts = names.map(name => {
  const folder = new URL(own[name] ? 'licences/' : '../node_modules/' + name + '/', import.meta.url);
  const file = own[name] ?? readdirSync(folder).find(entry => /^licen[cs]e/i.test(entry));
  if (!file) throw new Error('Licence introuvable : ' + name);
  const text = readFileSync(new URL(file, folder), 'utf8').replaceAll('\r\n', '\n').trim();
  return [line, name, sources[name] ? 'Code source : ' + sources[name] : '', line, '', text, ''].filter((x, i) => x || i > 2).join('\n');
});
// La police des titres est rangée dans le projet, avec sa licence.
parts.push([line, 'Bricolage Grotesque (police)', 'Code source : https://github.com/ateliertriay/bricolage', line, '', readFileSync(new URL('../app/fonts/OFL.txt', import.meta.url), 'utf8').trim(), ''].join('\n'));
writeFileSync(new URL('../public/licences.txt', import.meta.url),
  'Logiciels libres utilisés par Arwetowa\n\n' + parts.join('\n') + '\n');
console.log(parts.length + ' licences dans public/licences.txt');
