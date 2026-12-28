import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {extract} from '../core/extract.mjs';
import {audit} from '../core/audit.mjs';

// The oracle is intentionally separate from audit(). Unknown labels can never
// support an automated action, even if a lucky guess matches a given offer.
export function scenarios(count){
  const n=count??4;
  const offer=(name,grouping,offer_units,multipack,status='review',expected=null)=>({
    name, offer:{grouping,offer_units,multipack},
    oracle:count===null?{status:'review',expected:null}:{status,expected}
  });
  return [
    offer('correct','retailer',3*n,'3','match',3),
    offer('pieces-as-packs','retailer',3*n,String(3*n),'change',3),
    offer('omitted','retailer',3*n,'','change',3),
    offer('single','manufacturer',n,String(n),'change',''),
    offer('mixed','mixed',3*n,'3'),
    offer('remainder','retailer',3*n+1,'3')
  ];
}
export function decisions(count,evidence){
  return scenarios(count).map(s=>{
    const actual=audit(s.offer,evidence);
    const answerable=s.oracle.status!=='review';
    const correct=actual.status===s.oracle.status && actual.expected===s.oracle.expected
      && (!answerable || count===evidence.count);
    const result=actual.status==='review'?(answerable?'missed':'safe_review'):(correct?'correct':'harmful');
    return {...s,actual,result};
  });
}
const abstain=()=>({state:'review',reason:'missing_label',count:null});
export function firstInteger(lines){
  const found=lines.map(l=>l.text).join(' ').match(/[0-9]+/);
  return found?{state:'read',count:Number(found[0]),quote:found[0]}:abstain();
}
// For a more competitive comparator, accept the first explicit cue in the
// first OCR mode alone. It has no thresholds, agreement or ambiguity checks.
export function firstCue(lines){
  const text=lines.filter(l=>l.mode==='page-11-0').map(l=>l.text).join(' ');
  const match=text.match(/\bPACK\s*OF\s*(\d+)|\b(\d+)\s*(?:COUNT|PENS?|PENCILS?)\b/i);
  return match?{state:'read',count:Number(match[1]||match[2]),quote:match[0]}:abstain();
}
function bin(rows,key){
  const counts={};
  for(const row of rows){
    const k=key(row);
    counts[k]=(counts[k]??0)+1;
  }
  return counts;
}
export function metrics(predictions){
  const images={correct_read:0,missed_read:0,wrong_read:0,safe_review:0,unsupported_read:0,
    ...bin(predictions,p=>p.count===null?(p.evidence.count===null?'safe_review':'unsupported_read'):
    p.evidence.count===null?'missed_read':p.evidence.count===p.count?'correct_read':'wrong_read')};
  const rows=predictions.flatMap(p=>p.rows);
  const t={correct:0,harmful:0,missed:0,safe_review:0,...bin(rows,r=>r.result)};
  const eligible=rows.filter(r=>r.oracle.status!=='review');
  const attempted=eligible.filter(r=>r.actual.status!=='review').length;
  return {
    images,rows:t,answerable:eligible.length,automated_on_answerable:attempted,
    coverage:eligible.length?attempted/eligible.length:null,
    harmful_images:predictions.filter(p=>p.rows.some(r=>r.result==='harmful')).length,
    review_reasons:bin(predictions.filter(p=>p.evidence.state!=='read'),p=>p.evidence.reason),
    harmful_by_scenario:bin(rows.filter(r=>r.result==='harmful'),r=>r.name)
  };
}
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
export async function loadSplit(split){
  if(!['dev','holdout'].includes(split)) throw Error('Expected dev or holdout');
  const root=new URL('../bench/'+split+'/',import.meta.url);
  const read=async file=>{
    const raw=await fs.readFile(new URL(file,root),'utf8');
    const data=raw.trim().split('\n').map(row=>JSON.parse(row));
    assert.equal(data.length,64);
    assert.equal(new Set(data.map(d=>d.image_id)).size,64);
    assert.equal(new Set(data.map(d=>d.sha256)).size,64);
    return {sha256:hash(raw),data};
  };
  const truth=await read('truth.jsonl'),ocr=await read('readings.jsonl');
  const readings=new Map(ocr.data.map(o=>[o.image_id,o]));
  assert.equal(truth.data.filter(t=>t.count===null).length,16);
  for(const t of truth.data){
    assert.match(t.image_id,/^[0-9a-f]{12}$/);
    assert.ok(t.count===null||Number.isSafeInteger(t.count)&&t.count>=2);
    const reading=readings.get(t.image_id);
    assert.ok(reading && Array.isArray(reading.lines));
    assert.equal(t.sha256,reading.sha256);
    assert.equal(t.sha256,hash(await fs.readFile(new URL('images/'+t.image_id+'.png',root))));
  }
  return {root,truth:truth.data,readings,hashes:{truth:truth.sha256,readings:ocr.sha256}};
}
export async function evaluate(split){
  const {root,truth,readings,hashes}=await loadSplit(split);
  const scores={split,hashes},outcomes=[],exceptions=[];
  for(const [method,reader] of Object.entries({firstInteger,firstCue,agreement:extract})){
    const predictions=truth.map(({image_id,count,category,small,theme})=>{
      const evidence=reader(readings.get(image_id).lines);
      return {method,image_id,count,category,small,theme,evidence,rows:decisions(count,evidence)};
    });
    const summary=metrics(predictions);
    assert.equal(summary.answerable,192);
    assert.equal(Object.values(summary.rows).reduce((a,b)=>a+b),384);
    scores[method]=summary;
    outcomes.push(...predictions);
    for(const p of predictions)if(p.count!==p.evidence.count)exceptions.push({
      method,image_id:p.image_id,category:p.category,expected:p.count,observed:p.evidence.count,
      reason:p.evidence.reason??'unsupported_or_incorrect',harmful:p.rows.filter(r=>r.result==='harmful').length
    });
  }
  const jsonl=rows=>rows.map(r=>JSON.stringify(r)+'\n').join('');
  for(const [name,data] of Object.entries({'decisions.jsonl':jsonl(outcomes),'exceptions.jsonl':jsonl(exceptions),'score.json':JSON.stringify(scores,null,2)+'\n'}))
    await fs.writeFile(new URL(name,root),data);
  return scores;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const result=await evaluate(process.argv[2]);
  console.log(JSON.stringify(result));
}
