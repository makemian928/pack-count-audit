import assert from 'node:assert/strict';
import test from 'node:test';
import {scenarios,decisions,metrics} from '../scripts/score.mjs';

const good={state:'read',count:4};
const unknown={state:'review',count:null,reason:'weak'};
test('distinguish incorrect reassurance, missed suggestions and safe refusals',()=>{
  assert.deepEqual(scenarios(4).map(s=>s.oracle.expected),[3,3,3,'',null,null]);
  assert.ok(scenarios(null).every(s=>s.oracle.status==='review'));
  assert.deepEqual(decisions(4,good).map(r=>r.result),['correct','correct','correct','correct','safe_review','safe_review']);
  assert.equal(decisions(4,unknown).filter(r=>r.result==='missed').length,4);
  assert.equal(decisions(null,good).filter(r=>r.result==='harmful').length,4);
  assert.equal(decisions(4,{state:'read',count:2})[0].result,'harmful');
});
test('eligibility determines coverage denominator even when unsupported actions occur',()=>{
  const predicted=[[4,good],[null,good],[8,unknown],[null,unknown]].map(([count,evidence])=>({
    count,evidence,rows:decisions(count,evidence)
  }));
  const m=metrics(predicted);
  assert.equal(m.answerable,8);
  assert.equal(m.coverage,0.5);
  assert.equal(m.harmful_images,1);
  assert.deepEqual(m.rows,{correct:4,harmful:4,missed:4,safe_review:12});
});
