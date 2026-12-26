import {crc32,deflateSync} from 'node:zlib';

// De vraies petites images d'une seule couleur, fabriquées ici : aucun fichier d'image dans le projet.
const chunk=(type,data)=>{
  const size=Buffer.alloc(4),body=Buffer.concat([Buffer.from(type,'latin1'),data]),sum=Buffer.alloc(4);
  size.writeUInt32BE(data.length);sum.writeUInt32BE(crc32(body));
  return Buffer.concat([size,body,sum]);
};
export function png(width=48,height=24,color=[15,79,209]){
  const header=Buffer.alloc(13);
  header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header.set([8,2],8);
  const row=Buffer.concat([Buffer.from([0]),...Array.from({length:width},()=>Buffer.from(color))]);
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n','latin1'),chunk('IHDR',header),chunk('IDAT',deflateSync(Buffer.concat(Array.from({length:height},()=>row)))),chunk('IEND',Buffer.alloc(0))]);
}
export const jpeg=Buffer.from('/9j/4AAQSkZJRgABAQAAAAAAAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCAAYADADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCVAXqdAAAAAAAAAAf/2Q==','base64');
export const picture=(bytes,type='png')=>'data:image/'+type+';base64,'+Buffer.from(bytes).toString('base64');
