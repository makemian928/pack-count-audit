import assert from 'node:assert/strict';
import test from 'node:test';
import {audit} from '../core/audit.mjs';
import {extract} from '../core/extract.mjs';
const offer={grouping:'retailer',offer_units:'12',multipack:'3'};
const ev={state:'read',count:4};
const lines=(text,score=94)=>['pass1','pass2'].map(mode=>({mode,text,confidence:score}));
const check=(overrides={},evidence=ev)=>audit({...offer,...overrides},evidence);
test('three four-packs, not twelve packages',()=>{
  assert.deepEqual(check(),{status:'match',expected:3,reason:'agrees'});
  assert.equal(check({multipack:'4'}).expected,3);
  assert.equal(check({multipack:'12'}).expected,3);
  assert.equal(check({multipack:''}).expected,3);
});
test('unit basis, single original package and mixed goods',()=>{
  assert.equal(check({grouping:'manufacturer',offer_units:'4'}).expected,'');
  assert.equal(check({grouping:'manufacturer',offer_units:'4',multipack:''}).status,'match');
  for(const grouping of ['manufacturer','mixed','unknown',''])assert.equal(check({grouping}).status,'review');
  assert.equal(check({offer_units:4}).status,'review');
  assert.equal(check({offer_units:13}).status,'review');
  assert.equal(check({},null).status,'review');
});
test('no coercion of ambiguous totals or malformed feed fields',()=>{
  for(const value of ['12.0','12e1','+12','-12','012','4+8',0,'1 000','9007199254740993','1,200',true,NaN,Infinity]){
    assert.equal(check({offer_units:value}).status,'review',String(value));
    assert.equal(check({multipack:value}).status,'review',String(value));
  }
});
test('extractor requires explicit count evidence and agreement',()=>{
  for(const text of ['4 PENS','Pack of 4','4-count','4 CT.','4 pieces','4pack','4 pencils','4 PCS']){
    assert.equal(extract(lines(text)).count,4,text);
  }
  assert.equal(extract(lines('4 PENS').slice(0,1)).state,'review');
  assert.equal(extract([...lines('4 PENS'),...lines('8 PENS',2)]).reason,'conflict');
  assert.equal(extract([...lines('4 PENS'),...lines('4 PENS')].map(h=>({...h,mode:'same'}))).state,'review');
});
test('weak, nested, extra, missing and dimensional claims stay unresolved',()=>{
  for(const text of ['NO. 20','S12 PENS','0.7 mm','1.5 pens','2 x 4 PENS','3 PACKS OF 2','8 PENS + 1 FREE','20 g','TWIN PACK OF 4','4 pencils and 1 eraser','1/2 PACK','Pack of 3.5','2026','Pack of ?','free 5 PENS',''])assert.equal(extract(lines(text)).state,'review',text);
  for(const c of [0,42,79,NaN,undefined,null,101]){
    assert.equal(extract(lines('12 COUNT').map(h=>({...h,confidence:c}))).state,'review');
  }
});
