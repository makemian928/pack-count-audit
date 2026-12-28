import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {loadSplit,metrics,decisions} from '../scripts/score.mjs';
const revisions=new Map([
  ['Qwen/Qwen3-VL-4B-Instruct','ebb281ec70b05090aa6165b016eac8ec08e71b17'],
  ['Qwen/Qwen3-VL-8B-Instruct','0c351dd01ed87e9c1b53cbc748cba10e6187ff3b']
]);
const promptHash='82a343151ead8bd81e82c6a7119071643fcb1844a1f67dcfc02b260ac99d9fd9';
const refused=reason=>({state:'review',reason,count:null});
export function decode(text){
  if(typeof text!=='string'||text.length>360)return refused('invalid_response');
  // Require both keys exactly once, with no prose, escapes, decorations or extra keys.
  const a=/^\{\s*"count"\s*:\s*(null|[1-9]\d{0,5})\s*,\s*"quote"\s*:\s*"([A-Za-z0-9 -]{0,38})"\s*\}$/;
  const b=/^\{\s*"quote"\s*:\s*"([A-Za-z0-9 -]{0,38})"\s*,\s*"count"\s*:\s*(null|[1-9]\d{0,5})\s*\}$/;
  if(!a.test(text.trim())&&!b.test(text.trim()))return refused('invalid_response');
  const {count,quote}=JSON.parse(text);
  if(count===null&&quote==='')return refused('model_deferred');
  const cue=quote.trim().match(/^(?:pack\s+of\s+([1-9]\d{0,5})|([1-9]\d{0,5})\s*[-]?\s*(?:count|pens?|pencils?))$/i);
  if(!cue||Number(cue[1]||cue[2])!==count)return refused('unsupported_quote');
  return {state:'read',count,quote};
}
export async function score(split,raw){
  const {truth}=await loadSplit(split);
  const [run,...rows]=raw.trim().split('\n').map(JSON.parse);
  if(run.kind!=='run'||!revisions.has(run.model)||revisions.get(run.model)!==run.revision||
     run.prompt_sha256!==promptHash||run.do_sample!==false||run.max_new_tokens!==80||
     !Number.isSafeInteger(run.load_ms)||run.load_ms<0)throw Error('Unexpected inference settings');
  const seen=new Map();
  const actual=new Map(truth.map(t=>[t.image_id,t.sha256]));
  for(const r of rows){
    if(!actual.has(r.image_id)||r.sha256!==actual.get(r.image_id)||seen.has(r.image_id)||
       !Number.isSafeInteger(r.ms)||r.ms<0||('error' in r)===('response' in r))
      throw Error('Invalid, duplicate or mismatched row');
    seen.set(r.image_id,r);
  }
  const cases=truth.map(({image_id,count,target})=>{
    const row=seen.get(image_id);
    const evidence=!row?refused('missing_result'):'error' in row?refused('runner_failure'):decode(row.response);
    // Ground truth is available only to this scorer. Never change decisions using target.
    const faithful=evidence.state!=='read'?null:evidence.quote===target;
    return {image_id,count,evidence,faithful,rows:decisions(count,evidence)};
  });
  const times=rows.map(r=>r.ms).sort((a,b)=>a-b);
  const q=p=>times.length?times[Math.ceil(p*times.length)-1]:null;
  return {model:run.model,revision:run.revision,expected:truth.length,returned:rows.length,
    failed:rows.filter(r=>'error' in r).length,missing:truth.length-rows.length,
    verbatim_mismatch:cases.filter(p=>p.faithful===false).length,
    load_ms:run.load_ms,latency_ms_including_errors:{p50:q(.5),p95:q(.95)},...metrics(cases)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const path=process.argv[3];
  if(!path)throw Error('Expected split and local JSONL file');
  console.log(JSON.stringify(await score(process.argv[2],await readFile(path,'utf8')),null,2));
}
