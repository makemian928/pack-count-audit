import {readFile} from 'node:fs/promises';
import {audit,reasons} from '../core/audit.mjs';
import {extract} from '../core/extract.mjs';
import {readCSV,reportCSV} from '../core/csv.mjs';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url);
const sample=new Map([
  ['ST-04','71ad018ebed5'],['AR-08','aef1916bbf7c'],['FO-05','92276ffdb216'],
  ['FL-24','061b217bf9c0'],['FO-03','ef9f10e63d50'],['AR-10','c3cb800c98b7']
]);
export async function runExample(){
  const offers=readCSV(await readFile(new URL('examples/offers.csv',root),'utf8'));
  const labelData=new Map();
  for(const split of ['dev','holdout']){
    const readings=await readFile(new URL('bench/'+split+'/readings.jsonl',root),'utf8');
    for(const raw of readings.trim().split('\n')){
      const row=JSON.parse(raw);
      labelData.set(row.image_id,row.lines);
    }
  }
  for(const offer of offers){
    const lines=labelData.get(sample.get(offer.sku));
    if(!lines)throw Error('Missing example');
    offer.evidence=extract(lines);
  }
  return offers;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const rows=await runExample();
  if(process.argv.includes('--csv'))process.stdout.write(reportCSV(rows));
  else for(const offer of rows){
    const {status,expected,reason}=audit(offer,offer.evidence);
    const verdict=status==='change'?expected===''?'omit field':'set to '+expected:status;
    console.log(offer.sku, (offer.evidence.quote||'—').padEnd(13), verdict.padEnd(12), reasons[reason]);
  }
}
