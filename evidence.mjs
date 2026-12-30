import {cases,mesh,diagnose} from './portal.mjs';
import {createHash} from 'node:crypto';
import {createKnowledgeImageV5} from '@knolo/core';
const hash=data=>createHash('sha256').update(data).digest('hex');
export const scenarios={
 offset101:'Two 1200 mm doors, B shifted +101. Their common opening is only 1099 mm. Move B left by one millimetre to reach the inclusive threshold in offset100.',
 offset100:'B shifted +100. The 1100 mm common aperture admits a unique centre at X=50. Both safety pads just touch. A PASS is not a guarantee at the world origin.',
 left120:'A negative shift is still displacement. Moving B left by 120 shortens the shared aperture by 120, even though both individual modules pass.',
 overhead:'The underside of B_H is at Z=2049. It intersects the top of the reserved envelope by one millimetre. Widening the jambs alone will not help.',
 trimpost:'A central 50 mm post splits the opening into two 575 mm strips. Their sum is 1150, but neither strip is traversable. Do not add disjoint lanes.',
 edgepost:'Moving the same 50 mm post to the left edge leaves a contiguous 1150 mm lane. The removed width alone cannot predict traversability.',
 twoways:'Two disjoint centre bands survive. Averaging their centres points straight at the pillar; choose a band before picking the path.'
};
export const policy={version:1,default:'deny',rules:['query','read'].map(action=>({effect:'allow',action,principal:'mcp:reader',kind:'chunk'}))};
export function generate(){
  const files=new Map(), results={};
  const docs={
    assumptions:'Seamkit sweep contract | Game proxies only, not human clearance or safety guidance. Coordinates are millimetres, Z up. Sweep a rigid 1000 wide, 2000 tall upright proxy straight along Y through [-180,180]. Reserve 50 on each side and 50 overhead. Stay inside X=[-1500,1500] at a single X centre, feet at Z=0. Exact contact between reserved envelope and box is allowed. No turns, steps, rotations or animation.',
    procedure:'Seamkit interval method | Every cuboid overlapping the open height slab (0,2050) blocks its X interval on a straight Y sweep. Merge the blocked intervals, intersect the free runs with the corridor, then erode each run by 550 mm on each side. Retain zero-length centre intervals. A disjoint pair of gaps cannot carry one wide body. Use portal.mjs and record the asset digest before citing.',
    boundaries:'Seamkit scope | OBJ input is the restricted box dialect described in README. Reject ambiguous meshes rather than infer boxes from arbitrary geometry. Report UNSUPPORTED for unsupported records. An empty search result on this pack is not a clearance verdict. Validate novel geometry locally. A receipt can show what data was retrieved, not that an export or a game engine matches it.'
  };
  for(const [name,solids] of Object.entries(cases)){
    const obj=mesh(solids),file='fixtures/'+name+'.obj',result=diagnose(obj);
    if(result.status==='UNSUPPORTED')throw Error(name+': '+result.reason);
    files.set(file,obj);
    results[name]={sha256:hash(obj),...result};
    const lanes=result.lanes.length?JSON.stringify(result.lanes):'none';
    docs[name]=[
      'Case '+name+' | '+result.status+' | widest common gap '+result.best+' mm | requires 1100 mm',
      'Margin '+result.margin+' mm. Centre intervals (mm, inclusive): '+lanes+'.',
      scenarios[name],
      'Straight Y sweep, constant X, Z 0..2050 mm, contact allowed. Synthetic game collision proxies.',
      'Evidence: '+file+' sha256 '+hash(obj),
      'Recheck: node portal.mjs evidence/'+file
    ].join('\n');
  }
  files.set('results.json',JSON.stringify(results,null,2)+'\n');
  const objects=Object.entries(docs).map(([id,s])=>{
    files.set('cards/'+id+'.txt',s+'\n');
    return {kind:'chunk',bytes:new TextEncoder().encode(s+'\n'),meta:{namespace:'seamkit',path:'cards/'+id+'.txt'}};
  });
  const im=createKnowledgeImageV5({policy,objects});
  const pin={sha256:hash(im.bytes),stateRoot:im.stateRoot};
  files.set('seamkit.v5',im.bytes);files.set('policy.json',JSON.stringify(policy,null,2)+'\n');
  files.set('pin.json',JSON.stringify(pin,null,2)+'\n');
  return {files,pin,results};
}
