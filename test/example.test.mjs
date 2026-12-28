import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {portable} from '../scripts/portable.mjs';
import {runExample} from '../scripts/demo.mjs';
import {reportCSV} from '../core/csv.mjs';
test('printed CSV example and portable demo agree with local decisions',async()=>{
  const rows=await runExample();
  const reference=await readFile(new URL('../examples/review.csv',import.meta.url),'utf8');
  assert.equal(reference,reportCSV(rows));
  const html=await portable();
  const saved=await readFile(new URL('../examples/try-it.html',import.meta.url),'utf8');
  assert.equal(html,saved);
  assert.equal(html.match(/data:image\/png;base64,/g).length,6);
  assert.match(html,/connect-src 'none'/);
  assert.ok(!html.match(/https?:\/\//));
});
