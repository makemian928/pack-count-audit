import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {decode,score} from '../gpu/score.mjs';
const run={kind:'run',model:'Qwen/Qwen3-VL-4B-Instruct',revision:'ebb281ec70b05090aa6165b016eac8ec08e71b17',
  prompt_sha256:'82a343151ead8bd81e82c6a7119071643fcb1844a1f67dcfc02b260ac99d9fd9',
  do_sample:false,max_new_tokens:80,load_ms:1};
test('strict quote and count contract, no model calls',()=>{
  assert.equal(decode('{"count":4,"quote":"PACK OF 4"}').count,4);
  assert.equal(decode('{"quote":"4 pens","count":4}').count,4);
  assert.equal(decode('{"quote":"","count":null}').reason,'model_deferred');
  for(const s of [
    '{"count":4,"quote":"8 pens"}','{"count":4,"quote":"4"}','{"count":4,"quote":"4 pens free"}',
    '{"count":2,"count":4,"quote":"4 pens"}','{"count":"4","quote":"4 pens"}',
    '{"count":4,"quote":"4 pens","x":true}','Here: {"count":4,"quote":"4 pens"}','',null
  ])assert.equal(decode(s).state,'review');
});
test('only simulated transport. Never shrink the denominator on partial runs',async()=>{
  const raw=await readFile(new URL('../bench/dev/truth.jsonl',import.meta.url),'utf8');
  const [a,b]=raw.trim().split('\n').map(JSON.parse).filter(r=>r.count!==null);
  const row={image_id:a.image_id,sha256:a.sha256,ms:1,response:JSON.stringify({count:a.count,quote:a.target})};
  const err={image_id:b.image_id,sha256:b.sha256,ms:5,error:'ExampleError'};
  const simulate=(...data)=>score('dev',[run,...data].map(e=>JSON.stringify(e)).join('\n'));
  const s=await simulate(row,err);
  assert.equal(s.failed,1);assert.equal(s.missing,62);assert.equal(s.answerable,192);
  assert.equal(s.rows.correct,4);assert.equal(s.rows.missed,188);
  await assert.rejects(simulate(row,row));
  await assert.rejects(simulate({...err,sha256:'0000'}));
  await assert.rejects(simulate({...err,response:'{}'}));
});
