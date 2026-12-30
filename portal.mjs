// Z up. Sweep a rigid, upright game proxy straight through Y at constant X.
// Units and the test corridor are supplied by the fixture, never inferred from OBJ.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

export const spec = Object.freeze({left:-1500,right:1500,width:1000,height:2000,pad:50,head:50});
const quad=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
const distinct=arr=>[...new Set(arr)].sort((a,b)=>a-b);
const check=(test,msg)=>{if(!test)throw new Error(msg)};

// Emit separate watertight boxes. A and B occupy opposite depth intervals.
export function wall(name,x,y,h=2250){
  return [[name+'_L',-1500,x-600,y,y+180,0,h],
          [name+'_R',x+600,1500,y,y+180,0,h],
          [name+'_H',-1500,1500,y,y+180,h,2700]];
}
export const cases={
  offset101:[...wall('A',0,-180),...wall('B',101,0)],
  offset100:[...wall('A',0,-180),...wall('B',100,0)],
  left120:[...wall('A',0,-180),...wall('B',-120,0)],
  overhead:[...wall('A',0,-180),...wall('B',0,0,2049)],
  trimpost:[...wall('A',0,-180),...wall('B',0,0),['Trim',-25,25,-10,10,0,850]],
  edgepost:[...wall('A',0,-180),...wall('B',0,0),['Trim',-600,-550,-10,10,0,850]],
  twoways:[['West',-1500,-1250,-180,180,0,2700],['East',1250,1500,-180,180,0,2700],
           ['Middle',-100,100,-180,180,0,2700]]
};
function corners(a,b,c,d,e,f){
  return [e,f].flatMap(z=>[[a,c,z],[b,c,z],[b,d,z],[a,d,z]]);
}
export function mesh(boxes){
  const lines=['# SeamKit | Z up | 1 unit = 1 mm | game fixtures only'];
  boxes.forEach(([name,...bounds],i)=>{
    lines.push('o '+name,...corners(...bounds).map(p=>'v '+p.join(' ')),
      ...quad.map(q=>'f '+q.map(j=>8*i+j+1).join(' ')));
  });
  return lines.join('\n')+'\n';
}
export function parse(text){
  const solids=[],names=new Set();
  let object;
  function finish(){
    if(!object)return;
    const {name,v,f}=object;
    check(v.length===8&&f.length===6,name+' needs eight vertices and six quads');
    const axes=[0,1,2].map(i=>distinct(v.map(p=>p[i])));
    check(axes.every(a=>a.length===2)&&new Set(v.map(p=>p.join())).size===8,name+' is not an axis-aligned box');
    const sides=new Set();
    for(const face of f){
      const points=face.map(j=>v[j]);
      check(new Set(face).size===4&&points.every(Boolean),name+' has invalid indices');
      const axis=[0,1,2].find(k=>points.every(p=>p[k]===points[0][k]));
      check(axis!==undefined&&points.every((p,i)=>p.filter((n,k)=>n!==points[(i+1)%4][k]).length===1),name+' has an invalid quad');
      sides.add(axis+':'+points[0][axis]);
    }
    check(sides.size===6,name+' has missing faces');
    const [x,y,z]=axes;
    check(y[0]>=-180&&y[1]<=180,name+' is outside sweep depth');
    solids.push({name,x,y,z});
  }
  for(const raw of text.split(/\r?\n/)){
    const line=raw.split('#')[0].trim();if(!line)continue;
    const [op,...a]=line.split(/\s+/);
    if(op==='o'){
      finish();
      check(a.length===1&&!names.has(a[0]),'Missing or repeated object name');
      names.add(a[0]);object={name:a[0],v:[],f:[]};continue;
    }
    check(object&&(op==='v'||op==='f'),'Unsupported or misplaced OBJ record: '+op);
    check(a.every(s=>/^-?\d+(?:\.0+)?$/.test(s)&&Math.abs(Number(s))<=1e7),'Whole millimetres and plain indices required');
    if(op==='v'){check(a.length===3,'Expected XYZ');object.v.push(a.map(Number))}
    else {check(a.length===4&&object.v.length===8,'Expected quad after vertices');object.f.push(a.map(s=>Number(s)-8*solids.length-1))}
  }
  finish();check(solids.length>0,'No solids');return solids;
}

export function inspect(solids){
  const {left,right,width,pad,height,head}=spec,half=width/2+pad;
  const active=solids.filter(s=>s.z[1]>0&&s.z[0]<height+head&&s.x[1]>left&&s.x[0]<right)
      .sort((a,b)=>a.x[0]-b.x[0]||b.x[1]-a.x[1]||(a.name<b.name?-1:1));
  const gaps=[];
  let cursor=left,before='limit';
  function gap(stop,after){
    if(stop>cursor)gaps.push({range:[cursor,stop],width:stop-cursor,edges:[before,after]});
  }
  for(const {x:[a,b],name} of active){
    gap(Math.min(right,a),name);
    if(b>cursor){cursor=b;before=name}
    if(cursor>=right)break;
  }
  gap(right,'limit');
  const lanes=gaps.filter(g=>g.width>=2*half).map(g=>[g.range[0]+half,g.range[1]-half]);
  const best=Math.max(0,...gaps.map(g=>g.width));
  return {status:lanes.length?'PASS':'BLOCKED',required:2*half,best,margin:best-2*half,lanes,gaps};
}
export function diagnose(text){
  try{return inspect(parse(text))}
  catch(error){return {status:'UNSUPPORTED',reason:error.message}}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv[2]) {
    const result=diagnose(readFileSync(process.argv[2],'utf8'));
    console.log(JSON.stringify(result,null,2));
    if(result.status==='UNSUPPORTED')process.exitCode=2;
  }else for(const [id,solids] of Object.entries(cases)){
    const a=diagnose(mesh(solids));console.log(id,a.status,a.best,JSON.stringify(a.lanes));
  }
}
