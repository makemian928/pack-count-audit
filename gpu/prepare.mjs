// Package pixels and opaque IDs, excluding truth, filenames from merchants and listing data.
// This script has no remote API client and never deploys a job.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {loadSplit} from '../scripts/score.mjs';
import {pathToFileURL} from 'node:url';

export async function pack(split,dir){
  const {root,readings}=await loadSplit(split);
  await mkdir(dir,{recursive:false});
  const manifest=[];
  for(const id of [...readings.keys()].sort()){
    const file=id+'.png';
    const data=await readFile(new URL('images/'+file,root));
    const sha256=createHash('sha256').update(data).digest('hex');
    if(readings.get(id).sha256!==sha256)throw Error('Input changed');
    await writeFile(new URL(file,dir),data,{flag:'wx'});
    manifest.push({image_id:id,sha256});
  }
  await writeFile(new URL('manifest.json',dir),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
  return manifest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const split=process.argv[2];
  if(!['dev','holdout'].includes(split))throw Error('Expected dev or holdout');
  const output=new URL('../out/',import.meta.url);
  await mkdir(output,{recursive:true});
  const items=await pack(split,new URL(split+'/',output));
  console.log(split,items.length,'images ready for a separate, offline runner.');
}
