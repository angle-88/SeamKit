import test from 'node:test';
import assert from 'node:assert/strict';
import {parse,mesh,wall,inspect,diagnose,cases} from './portal.mjs';
import {match} from './match.mjs';
import {readFileSync} from 'node:fs';
test('match all saved fixtures by content alone',()=>{
  for(const id of Object.keys(cases)){
    const bytes=readFileSync(new URL('./evidence/fixtures/'+id+'.obj',import.meta.url));
    const result=match(bytes);
    assert.equal(result.evidence.id,id);
    assert.equal(result.evidence.query,'"Case '+id+'"');
    assert.equal(result.geometry.status,diagnose(bytes.toString()).status);
  }
});
test('new bytes, identical geometry: no citation',()=>{
  const original=mesh(cases.offset101);
  const edited=match(Buffer.from(original+'\n'));
  assert.deepEqual(edited.geometry,diagnose(original));
  assert.equal(edited.evidence,null);
});
test('unlisted offset and malformed mesh both withhold evidence',()=>{
  const fresh=match(Buffer.from(mesh([...wall('A',0,-180),...wall('B',102,0)])));
  assert.equal(fresh.geometry.margin,-2);
  assert.equal(fresh.evidence,null);
  const broken=match(Buffer.from('o bad\nf 1 2\n'));
  assert.equal(broken.geometry.status,'UNSUPPORTED');
  assert.equal(broken.evidence,null);
});

const expected={
  offset101:[1099,[]],offset100:[1100,[[50,50]]],left120:[1080,[]],overhead:[0,[]],
  trimpost:[575,[]],edgepost:[1150,[[0,50]]],twoways:[1150,[[-700,-650],[650,700]]]
};
for(const [name,[width,lanes]] of Object.entries(expected)){
  test(name,()=>{
    const s=parse(mesh(cases[name])), r=inspect(s);
    assert.deepEqual(r.lanes,lanes);assert.equal(r.best,width);
    assert.equal(r.status,lanes.length?'PASS':'BLOCKED');
    assert.deepEqual(inspect([...s].reverse()),r);
  });
}
test('fixture order independent and seam singletons survive a full sweep',()=>{
  // Independent discrete oracle. Check each potential centre against every box.
  for(let shift=-225;shift<=225;shift++){
    const s=parse(mesh([...wall('A',0,-180),...wall('B',shift,0)]));
    const {lanes}=inspect(s);
    const discrete=[];
    for(let x=-950;x<=950;x++){
      const touches=s.some(q=>q.z[0]<2050&&q.z[1]>0&&q.x[0]<x+550&&q.x[1]>x-550);
      if(!touches)discrete.push(x);
    }
    assert.deepEqual(lanes.flatMap(([a,b])=>Array.from({length:b-a+1},(_,i)=>a+i)),discrete);
    assert.equal(discrete.length,Math.max(0,101-Math.abs(shift)));
  }
});
test('check both margins, not just gap width',()=>{
  const only=diagnose(mesh(wall('A',0,-180,2050)));
  assert.deepEqual(only.lanes,[[-50,50]]);
  assert.equal(diagnose(mesh(wall('A',0,-180,2049))).status,'BLOCKED');
});
test('reject incomplete, skewed, malformed or unsupported meshes',()=>{
  const t=mesh(cases.offset100);
  for(const f of ['',t.slice(0,t.lastIndexOf('f ')),t.replace('v -1500','v -1499'),
   t.replace('f 1 4 3 2','f 1 3 4 2'),t.replace('f 1 4 3 2','f 5 6 7 8'),
   t.replace('f 1 4 3 2','f 1 4 3 9'),t.replace('-180','-181'),t.replace('o A_R','o A_L'),
   t.replace('v -1500','v -1499.7'),t+'vt 0 0\n']){
    assert.equal(diagnose(f).status,'UNSUPPORTED');
  }
});
