// Le logo vectoriel de l’application est la source de tous les formats.
// iOS applique son propre masque. Les déclinaisons PNG sont opaques et carrées.
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

const svg = await readFile(new URL('../public/favicon.svg', import.meta.url), 'utf8');
const artwork = Buffer.from(svg.replace(/ rx="16"/,''));
// Android découpe l’icône en rond ou en carré arrondi : le dessin est réduit et recentré pour tenir dans le cercle de sécurité.
const maskable = Buffer.from(String(artwork).replace(/(<path[\s\S]*)<\/svg>/, '<g transform="translate(6.4 6.4) scale(.8)">$1</g></svg>'));
for (const [file, size, source = artwork] of [
  ['apple-touch-icon.png', 180],
  ['icon-180.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['icon-maskable-512.png', 512, maskable]
]) {
  const img = await sharp(source, {density: 1152})
    .resize(size, size).flatten({background:'#0b5c58'}).removeAlpha().png().toFile('public/'+file);
  if (img.channels !== 3 || img.width !== size || img.height !== size) throw Error('Format PNG non valide');
}
