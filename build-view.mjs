import {readFileSync,writeFileSync} from 'node:fs';
import {generate,scenarios} from './evidence.mjs';
const txt=file=>readFileSync(file,'utf8');
const {pin,results}=generate();
const geom=txt('portal.mjs').split('if(process.argv')[0].replace(/^import .*$/gm,'').replace(/^export /gm,'');
const proof=Object.fromEntries(Object.keys(results).map(name=>[name,{
   why:scenarios[name],sha256:results[name].sha256,
   id:JSON.parse(txt('evidence/'+name+'.verify.txt')).receiptId
}]));
const data='const pins='+JSON.stringify(pin)+',proofs='+JSON.stringify(proof)+';';
const rendered=txt('view.template').replace('/* INJECT */',()=>geom+'\n'+data);
if(process.argv.includes('--check')){
  if(txt('index.html')!==rendered)throw Error('Stale viewer');
}else writeFileSync('index.html',rendered);
