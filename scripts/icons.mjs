// Le logo vectoriel de l’application est la source de tous les formats.
// iOS applique son propre masque. Les déclinaisons PNG sont opaques et carrées.
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

const svg = await readFile(new URL('../public/favicon.svg', import.meta.url), 'utf8');
const artwork = Buffer.from(svg.replace(/ rx="16"/,''));
for (const [file, size] of [
  ['apple-touch-icon.png', 180],
  ['icon-180.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['ITPRO68-1024.png', 1024]
]) {
  const img = await sharp(artwork, {density: 1152})
    .resize(size, size).flatten({background:'#115cef'}).removeAlpha().png().toFile('public/'+file);
  if (img.channels !== 3 || img.width !== size || img.height !== size) throw Error('Format PNG non valide');
}
