import {readFile,writeFile} from 'node:fs/promises';
import {runExample} from './demo.mjs';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url);
const read=async file=>readFile(new URL(file,root),'utf8');
export async function portable(){
  const offers=await runExample();
  const urls=[
    'dev/images/71ad018ebed5','dev/images/aef1916bbf7c','holdout/images/92276ffdb216',
    'holdout/images/061b217bf9c0','holdout/images/ef9f10e63d50','dev/images/c3cb800c98b7'
  ];
  const images=await Promise.all(urls.map(async u=>{
    const buffer=await readFile(new URL('bench/'+u+'.png',root));
    return 'data:image/png;base64,'+buffer.toString('base64');
  }));
  const template=await read('web/portable.html');
  const script=(await read('core/audit.mjs')).replace(/^export /gm,'');
  const data=JSON.stringify(offers).replaceAll('<','\\u003c');
  return template.replace('/*RULES*/',()=>script)
    .replace('/*DATA*/[]',()=>data)
    .replace('/*IMAGES*/[]',()=>JSON.stringify(images));
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const html=await portable();
  await writeFile(new URL('../examples/try-it.html',import.meta.url),html);
  console.log('Built the self-contained sample. Bytes:',Buffer.byteLength(html));
}
