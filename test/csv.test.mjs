import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readCSV,exampleCSV,reportCSV} from '../core/csv.mjs';
const head="sku,grouping,offer_units,multipack\n";
test("quotes, BOM, sparse last column and duplicate checks",()=>{
  assert.equal(readCSV(exampleCSV()).length,3);
  assert.equal(readCSV('\ufeff'+head+'"Gel, ""A""",retailer,12,')[0].sku,'Gel, "A"');
  for(const bad of ["","2,retailer,4","a,retailer,3,4,5","2,retailer,3,\n2,retailer,3,","2,single,4,1",'"A\nB",retailer,1,1','"x"y,retailer,1,1','"x,retailer,1,1','"",retailer,1,']){
    assert.throws(()=>readCSV(head+bad),bad);
  }
});
test("export quarantines spreadsheet formulas and disambiguates blank outcomes",()=>{
  const items=readCSV(head+"=TEST,retailer,12,12\n +X,manufacturer,4,4\n-2,mixed,3,");
  for(const r of items)r.evidence={state:"read",count:4,quote:"@TEST"};
  const lines=reportCSV(items).split("\r\n");
  assert.ok(lines[1].includes("\"'=TEST\"")&&lines[1].includes("\"'@TEST\"")&&lines[1].includes('"change","3"'));
  assert.ok(lines[2].includes("\"'+X\"")&&lines[2].includes('"omit",""'));
  assert.ok(lines[3].includes("\"'-2\"")&&lines[3].includes('"review",""'));
});
