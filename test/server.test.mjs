import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localServer} from '../scripts/serve.mjs';

async function call(url,headers={},method='GET'){
  const listener=(await localServer()).listeners('request')[0];
  const req={url,headers:{host:'127.0.0.1:4317',...headers},method,socket:{address:()=>({port:4317})}};
  const copy={code:200,headers:{}};
  await listener(req,{
    socket:req.socket,
    writeHead:c=>copy.code=c,
    setHeader:(name,v)=>copy.headers[name]=v,
    end:body=>copy.body=body
  });
  return copy;
}
test('local demo serves only specific assets with a local-only network policy',async()=>{
  const page=await call('/');
  assert.equal(page.code,200);
  assert.match(String(page.body),/Pack Count Audit/);
  assert.match(page.headers['Content-Security-Policy'],/connect-src 'self' blob:/);
  assert.equal((await call('/examples.json',{},'POST')).code,405);
  assert.equal((await call('/',{host:'example.com'})).code,403);
  assert.equal((await call('/',{origin:'https://example.com'})).code,403);
  for(const u of ['/PROTOCOL.md','/bench/holdout/truth.jsonl','/vendor/../package-lock.json','/labels/','/examples.json?other','/scripts/serve.mjs'])
    assert.equal((await call(u)).code,404);
});
test('example decisions and package images can be inspected without reading truth files',async()=>{
  const samples=JSON.parse((await call('/examples.json')).body);
  assert.equal(samples.length,8);
  assert.deepEqual(samples.map(r=>r.initial),['change','match','review','change','review','change','match','review']);
  assert.equal(samples[0].evidence.count,4);
  for(const sample of samples){
    const res=await call(sample.src);
    assert.equal(res.headers['Content-Type'],'image/png');
    assert.equal(res.body.toString('ascii',1,4),'PNG');
  }
});
