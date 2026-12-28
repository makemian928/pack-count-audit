import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {loadSplit,decisions,metrics,firstInteger,firstCue} from './score.mjs';
import {extract} from '../core/extract.mjs';
const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');
const manifest=await read('bench/frozen.sha256');
const hash=data=>createHash('sha256').update(data).digest('hex');
assert.equal(hash(manifest),'defdbf3e54ec1f0f51a67ffd2e3c8c298a640d62fdaad7d379a82499afc2bc34');
for(const row of manifest.trim().split('\n')){
  const [sha256,file]=row.split('  ');
  assert.equal(hash(await read(file)),sha256,file);
}
const known=new Set();
for(const split of ['dev','holdout']){
  const {truth,readings,hashes}=await loadSplit(split);
  for(const item of truth){
    assert.ok(!known.has(item.sha256));
    known.add(item.sha256);
  }
  const scores=JSON.parse(await read('bench/'+split+'/score.json'));
  assert.deepEqual(scores.hashes,hashes);
  const predictions=[];
  const exceptions=[];
  for(const [method,reader] of Object.entries({firstInteger,firstCue,agreement:extract})){
    const rows=truth.map(({image_id,count,category,small,theme})=>{
      const evidence=reader(readings.get(image_id).lines);
      return {method,image_id,count,category,small,theme,evidence,rows:decisions(count,evidence)};
    });
    assert.deepEqual(metrics(rows),scores[method]);
    predictions.push(...rows);
    for(const p of rows)if(p.count!==p.evidence.count)exceptions.push({
      method,image_id:p.image_id,category:p.category,expected:p.count,observed:p.evidence.count,
      reason:p.evidence.reason??'unsupported_or_incorrect',harmful:p.rows.filter(r=>r.result==='harmful').length
    });
  }
  for(const [file,expected] of [['decisions',predictions],['exceptions',exceptions]]){
    const data=await read('bench/'+split+'/'+file+'.jsonl');
    assert.deepEqual(data.trim().split('\n').map(JSON.parse),expected);
  }
  console.log(split,truth.length,'unique images, decisions and exceptions verified. Agreement:',scores.agreement.rows);
}
console.log('Verified the saved results using stored OCR. Re-run scripts/read.mjs separately for fresh OCR.');
