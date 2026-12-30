import {spawn,spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mkdirSync,writeFileSync,readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {generate,policy} from './evidence.mjs';
import {createKnowledgeImageV5} from '@knolo/core';
import assert from 'node:assert/strict';
process.chdir(dirname(fileURLToPath(import.meta.url)));
const base=resolve('evidence'), save=process.argv.includes('--record');
const {files,pin,results}=generate();
for(const [file,data] of files){
  const p=resolve(base,file);
  if(save){mkdirSync(dirname(p),{recursive:true});writeFileSync(p,data)}
  assert.ok(readFileSync(p).equals(Buffer.from(data)),'Changed evidence: '+file);
}
const tmp=mkdtempSync(resolve('.seam-test-')),config=resolve(tmp,'mcp.json'),auditDir=resolve(tmp,'audit');
const live=resolve(base,'seamkit.v5'), mount={id:'seamkit',path:live,...pin,policyPath:resolve(base,'policy.json'),agents:['mcp'],principal:'mcp:reader'};
const env={...process.env,HOME:tmp,USERPROFILE:tmp,KNOLO_HOME:tmp};
mkdirSync(auditDir);
writeFileSync(config,JSON.stringify({agentId:'mcp',sessionId:'seamkit-test',auditDir,mounts:[mount]}));
function cli(...args){
 const p=spawnSync(process.execPath,['node_modules/@knolo/cli/bin/knolo.mjs',...args],{encoding:'utf8',env,timeout:12000});
 if(p.status!==0)throw Error(p.stderr||p.stdout||p.error?.message);
 return p.stdout;
}
const proc=spawn(process.execPath,['node_modules/@knolo/mcp/bin/knolo-mcp.mjs','--config',config],{env,stdio:['pipe','pipe','inherit']});
const channel=createInterface({input:proc.stdout});
let seq=0;const pending=new Map();
channel.on('line',line=>{const m=JSON.parse(line);if(pending.has(m.id))pending.get(m.id)(m)});
proc.on('exit',code=>{for(const done of [...pending.values()])done({error:'MCP closed: '+code})});
function request(method,params){
 const id=++seq;
 return new Promise((ok,fail)=>{
   const tick=setTimeout(()=>{pending.delete(id);fail(Error('MCP timeout'))},12000);
   pending.set(id,m=>{clearTimeout(tick);pending.delete(id);
     if(m.error||m.result?.isError)fail(Error(JSON.stringify(m)));else ok(m.result)});
   proc.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');
 });
}
try{
 await request('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'seamkit',version:'1.0.0'}});
 proc.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
 const q=async query=>(await request('tools/call',{name:'knolo_search',arguments:{query,imageIds:['seamkit'],limit:5}})).structuredContent;
 for(const key of Object.keys(results)){
   const query='"Case '+key+'"', expected=results[key],found=await q(query);
   assert.equal(found.hits.length,1,query);
   const hit=found.hits[0];
   assert.ok(hit.excerpt.startsWith('Case '+key+' | '+expected.status+' | widest common gap '+expected.best+' mm'));
   assert.ok(hit.excerpt.includes(expected.sha256));assert.equal(hit.stateRoot,pin.stateRoot);
   const dst=resolve(tmp,key+'.receipt.json');
   cli('receipt','export',hit.receiptId,'--config',config,'--out',dst,'--redact');
   const receipt=resolve(base,key+'.receipt.json');
   if(save)writeFileSync(receipt,readFileSync(dst));
   for(const bundle of [dst,receipt]){
     const output=cli('receipt','verify',bundle,'--pack',live);
     const cite=cli('receipt','cite',bundle,'--pack',live);
     assert.ok(cite.includes('knolo-verified-answer-v1')&&cite.includes(pin.stateRoot));
     if(bundle===receipt){
       if(save){
         writeFileSync(resolve(base,key+'.verify.txt'),output);
         writeFileSync(resolve(base,key+'.cite.json'),cite);
       }
       assert.equal(readFileSync(resolve(base,key+'.cite.json'),'utf8'),cite);
       assert.equal(readFileSync(resolve(base,key+'.verify.txt'),'utf8'),output);
       const recorded=readFileSync(receipt,'utf8');
       assert.ok(recorded.includes(hit.objectId)&&recorded.includes(hit.resultRoot)&&recorded.includes(hit.planRoot),'Stored evidence object differs for '+key);
     }
   }
   console.log('Verified',query,expected.status,expected.best);
 }
 // A perfectly valid but different pack, signed off by no one. Do not reuse a receipt.
 const other=resolve(tmp,'other.v5');
 writeFileSync(other,createKnowledgeImageV5({policy,objects:[{kind:'chunk',
   bytes:readFileSync(resolve(base,'cards','offset100.txt')),meta:{namespace:'seamkit'}
 }]}).bytes);
 const mismatch=spawnSync(process.execPath,['node_modules/@knolo/cli/bin/knolo.mjs','receipt','verify',resolve(base,'offset101.receipt.json'),'--pack',other],{encoding:'utf8',timeout:12000,env});
 assert.ok(mismatch.status>0,'Verification must fail with a wrong pack');
 console.log('A valid but different image was rejected.');
 const miss=await q('"Case offset102"');
 assert.equal(miss.hits.length,0,'Unknown geometry must not inherit a verdict');
 console.log('Unknown case offset102 returned no evidence.');
}finally{
 proc.stdin.end();channel.close();proc.kill();
 rmSync(tmp,{recursive:true,force:true});
}
