// Select an evidence card by input bytes. A filename alone has no authority.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {cases,diagnose,mesh} from './portal.mjs';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const known = new Map(Object.entries(cases).map(([id,boxes])=>[digest(mesh(boxes)),id]));

export function match(bytes) {
  const sha256 = digest(bytes);
  const geometry = diagnose(bytes.toString('utf8'));
  const result = {sha256,geometry,evidence:null};
  const id = known.get(sha256);
  if (!id || geometry.status === 'UNSUPPORTED') return result;
  const path = 'evidence/cards/'+id+'.txt';
  const card = readFileSync(new URL(path,import.meta.url),'utf8');
  const lines = card.split(/\r?\n/);
  const headline = 'Case '+id+' | '+geometry.status+' | widest common gap '+geometry.best+' mm | requires '+geometry.required+' mm';
  if (lines[0] !== headline || !lines.includes('Evidence: fixtures/'+id+'.obj sha256 '+sha256)) {
    throw new Error('Card and measurement disagree for '+id);
  }
  result.evidence = {id,card:path,query:'"Case '+id+'"',receipt:'evidence/'+id+'.receipt.json'};
  return result;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) {
    console.error('Usage: node match.mjs FILE.obj [MORE.obj ...]');
    process.exitCode = 2;
  }
  for (const file of process.argv.slice(2)) {
    try {
      const result = match(readFileSync(file));
      console.log(JSON.stringify({file,...result}));
      if (!result.evidence) process.exitCode = Math.max(process.exitCode || 0,1);
      if (result.geometry.status === 'UNSUPPORTED') process.exitCode = 2;
    } catch (err) {
      console.error(JSON.stringify({file,error:err.message}));
      process.exitCode = 2;
    }
  }
}
