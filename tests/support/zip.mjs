import assert from 'node:assert/strict';
import {crc32} from 'node:zlib';

// Relit un dossier ZIP octet par octet, sans le code de l'application : la table de la fin, puis chaque fichier à sa place.
export function unzip(bytes){
  const b=Buffer.from(bytes),end=b.length-22,files=new Map();
  assert.equal(b.readUInt32LE(end),0x06054b50,'le dossier se termine par sa table');
  const count=b.readUInt16LE(end+10),start=b.readUInt32LE(end+16);
  assert.deepEqual([b.readUInt16LE(end+8),start+b.readUInt32LE(end+12)],[count,end],'la table annonce ce qu’elle contient');
  let at=start,next=0;
  for(let i=0;i<count;i++){
    assert.equal(b.readUInt32LE(at),0x02014b50);
    const length=b.readUInt16LE(at+28),name=b.toString('utf8',at+46,at+46+length),size=b.readUInt32LE(at+24),from=b.readUInt32LE(at+42);
    assert.equal(from,next,name+' suit le fichier d’avant');
    assert.equal(b.readUInt32LE(from),0x04034b50);
    assert.deepEqual(b.subarray(from+4,from+30),b.subarray(at+6,at+32),name+' : ses deux en-têtes disent la même chose');
    assert.equal(b.toString('utf8',from+30,from+30+length),name);
    assert.ok(b.readUInt16LE(at+8)&0x800,name+' : son nom est annoncé en UTF-8');
    const data=b.subarray(from+30+length,from+30+length+size),time=b.readUInt16LE(at+12),day=b.readUInt16LE(at+14);
    assert.equal(crc32(data),b.readUInt32LE(at+16),name+' est entier');
    assert.ok(!files.has(name),name+' est deux fois dans le dossier');
    files.set(name,Object.assign(data,{at:[(day>>9)+1980,day>>5&15,day&31,time>>11,time>>5&63]}));
    next=from+30+length+size;at+=46+length;
  }
  assert.deepEqual([next,at],[start,end]);
  return files;
}

// Un tableau, comme un tableur l'ouvre : le point-virgule sépare, les guillemets entourent.
export function cells(data){
  const text=data.toString('utf8');
  assert.equal(text[0],'\ufeff','sans cette marque, Excel abîme les accents');
  const rows=[[]];
  for(const [,quoted,plain,after] of text.slice(1).matchAll(/(?:"((?:[^"]|"")*)"|([^;"\r\n]*))(;|\r\n|$)/g)){
    rows.at(-1).push(quoted===undefined?plain:quoted.replaceAll('""','"'));
    if(after==='')break;
    if(after!==';')rows.push([]);
  }
  return rows;
}
