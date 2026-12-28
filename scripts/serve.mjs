import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {extname} from 'node:path';
import {audit} from '../core/audit.mjs';
import {extract} from '../core/extract.mjs';
const root=new URL('../',import.meta.url);
const files=new Map([['/','web/index.html'],['/app.mjs','web/app.mjs'],['/app.css','web/app.css'],['/icon.svg','web/icon.svg'],
  ['/sample','examples/try-it.html'],
  ['/vendor/worker.min.js','node_modules/tesseract.js/dist/worker.min.js'],
  ['/vendor/tesseract.min.js','node_modules/tesseract.js/dist/tesseract.min.js'],
  ['/vendor/eng.traineddata.gz','node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz']]);
for(const name of ['tesseract-core-lstm.wasm.js','tesseract-core-simd-lstm.wasm.js'])
  files.set('/vendor/'+name,'node_modules/tesseract.js-core/'+name);
for(const name of ['audit','extract','read','badges','lines','csv'])files.set('/core/'+name+'.mjs','core/'+name+'.mjs');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.gz':'application/gzip'};
const samples=[
  ['dev','71ad018ebed5','ST-04','Studio fineliners','retailer',12,'12'],
  ['holdout','0ba0debad208','FL-05','Field gel pens','retailer',15,'3'],
  ['holdout','ef9f10e63d50','FO-03','Folio assorted set','retailer',24,'3'],
  ['dev','aef1916bbf7c','AR-08','Archive graphite','manufacturer',8,'8'],
  ['holdout','92276ffdb216','FO-05','Folio pencils','retailer',16,'3'],
  ['dev','4bf66e4466f9','ST-03','Studio fineliners','retailer',12,''],
  ['holdout','061b217bf9c0','FL-24','Field gel pens','retailer',48,'2'],
  ['dev','c3cb800c98b7','AR-10','Archive promotion','mixed',12,'3']
];
async function buildExamples(){
  const readings=new Map();
  for(const name of ['dev','holdout']){
    const text=await readFile(new URL('bench/'+name+'/readings.jsonl',root),'utf8');
    for(const row of text.trim().split('\n').map(JSON.parse))readings.set(row.image_id,row.lines);
  }
  return samples.map(([split,id,sku,name,grouping,offer_units,multipack])=>{
    const path='/labels/'+id+'.png';
    files.set(path,'bench/'+split+'/images/'+id+'.png');
    const evidence=extract(readings.get(id)),offer={sku,name,grouping,offer_units:String(offer_units),multipack,evidence,src:path};
    return {...offer,initial:audit(offer,evidence).status};
  });
}
export async function localServer(){
  const data=JSON.stringify(await buildExamples());
  return createServer(async(req,res)=>{
    const {port}=res.socket.address();
    const local='127.0.0.1:'+port;
    const code=status=>{res.writeHead(status);res.end();};
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'none'; base-uri 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; connect-src 'self' blob:; img-src 'self' data: blob:; worker-src 'self'; frame-ancestors 'none'; form-action 'none'");
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('Cache-Control','no-store');
    if(req.headers.host!==local||req.headers.origin&&req.headers.origin!=='http://'+local)return code(403);
    if(!['GET','HEAD'].includes(req.method))return code(405);
    if(req.url==='/examples.json'){res.setHeader('Content-Type','application/json');res.end(data);return;}
    const f=files.get(req.url);
    if(!f)return code(404);
    if(req.url==='/sample')res.setHeader('Content-Security-Policy',"default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'");
    try{
      const buffer=await readFile(new URL(f,root));
      res.setHeader('Content-Type',mime[extname(f)]);
      res.setHeader('Content-Length',buffer.length);
      res.end(buffer);
    }catch{return code(404);}
  });
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const port=Number(process.argv[2]||4317);
  if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Choose a local port from 1024 to 65535.');
  const server=await localServer();
  server.listen(port,'127.0.0.1',()=>console.log('Pack Count Audit    http://127.0.0.1:'+port+'/'));
}
