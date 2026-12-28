// Offline. Run with node tests/relief-smoke.cjs from the repository root.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../docs');
const sandbox=vm.createContext({window:{},atob,performance,devicePixelRatio:1,matchMedia:()=>({matches:false})});
for(const name of ['data/atlas.js','data.js','relief.js'])
  vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),sandbox,{filename:name});
const W=450,H=300,N=W*H,atlas=sandbox.window.ATLAS;
assert.deepEqual([...atlas.heightYears],Array.from({length:9},(_,i)=>2017+i));
assert.equal(atlas.impervious.length,9*N);
// Capture copies of buffer uploads and the exact vertex attributes bound for
// each draw. This checks the data sent to WebGL without running a GPU driver.
let bound,stride,uploaded;
const attributes=[];
const gl=new Proxy({
  getShaderParameter:()=>true,getProgramParameter:()=>true,
  createBuffer:()=>({}),bindBuffer:(_,buffer)=>{bound=buffer},
  bufferData:(_,data)=>{bound.data=data.slice()},
  bufferSubData:(_,offset,data)=>bound.data.set(data,offset/data.BYTES_PER_ELEMENT),
  vertexAttribPointer:slot=>{attributes[slot]=bound},
  getUniformLocation:(_,name)=>name,
  uniform1i:(name,n)=>{if(name==='stride')stride=n},
  drawArraysInstanced:(_,first,vertices,count)=>{
    uploaded=attributes[2].data;
    assert.equal(count,uploaded.length);
    assert.equal(count,N/(stride*stride));
  }
}, {get:(obj,key)=>obj[key]??(()=>0)});
const canvas={clientWidth:1280,clientHeight:800,getContext:()=>gl};
const scene=sandbox.createRelief(canvas);
const cpu=sandbox.createRelief({getContext:type=>type==='webgl2'?null:{}});
const annual=Array.from(atlas.heightYears,(_,k)=>Float32Array.from(
  atlas.impervious.subarray(k*N,(k+1)*N),(h,i)=>atlas.water[i]>=50?.02:.16+22*h/255));
assert(annual[0].some((z,i)=>z!==annual[8][i]));
let heights=annual[8];
let seed=1547;
function rand(){seed=Math.imul(1664525,seed)+1013904223|0;return (seed>>>0)/2**32}
// Independent reference. Eye, ray through pixel, interval where ray is inside
// each grid square and its vertical extent. Smallest positive entry is visible.
function closest(v,px,py){
  const L=v.flat?50000:560,c=Math.cos(v.yaw),s=Math.sin(v.yaw),a=Math.cos(v.tilt),b=Math.sin(v.tilt);
  const ox=v.x+s*L*a,oy=v.y+c*L*a,oz=L*b;
  const r=(px-v.hx)/v.scale,up=(v.hy-py)/v.scale;
  const dx=c*r-s*(up*b+L*a),dy=-s*r-c*(up*b+L*a),dz=up*a-L*b;
  if(dz>=0)return -1;
  const minx=Math.min(ox+dx*(-oz/dz),ox+dx*((22.2*v.gain-oz)/dz)),
        maxx=Math.max(ox+dx*(-oz/dz),ox+dx*((22.2*v.gain-oz)/dz)),
        miny=Math.min(oy+dy*(-oz/dz),oy+dy*((22.2*v.gain-oz)/dz)),
        maxy=Math.max(oy+dy*(-oz/dz),oy+dy*((22.2*v.gain-oz)/dz));
  let idx=-1,best=Infinity;
  for(let y=Math.max(0,Math.floor(miny));y<=Math.min(H-1,Math.floor(maxy));y++){
    for(let x=Math.max(0,Math.floor(minx));x<=Math.min(W-1,Math.floor(maxx));x++){
      const i=y*W+x;
      const x0=(x-ox)/dx,x1=(x+1-ox)/dx,y0=(y-oy)/dy,y1=(y+1-oy)/dy;
      const enter=Math.max(0,Math.min(x0,x1),Math.min(y0,y1),(heights[i]*v.gain-oz)/dz);
      const exit=Math.min(-oz/dz,Math.max(x0,x1),Math.max(y0,y1));
      if(enter<=exit+1e-12&&enter<best){best=enter;idx=i}
    }
  }
  return idx;
}
const base={x:233,y:163,hx:640,hy:390,scale:3.6,yaw:-.21,tilt:.53,gain:1,flat:false};
const angles=[{flat:true,tilt:Math.PI/2,yaw:0,gain:0,scale:2},{},{yaw:0},{yaw:Math.PI/2,tilt:.76},{yaw:Math.PI,tilt:1.4},{yaw:-1.8,tilt:.26,gain:2},{yaw:2.13,tilt:1,gain:0},{yaw:-.62,tilt:.93,gain:1.4,x:389,y:221,scale:13}];
let mismatch=0,total=0,worst=0,obscured=0,states=0,heightChecks=0,bufferChecks=0;
function verifyGeometry(expected){
  heights=expected;
  states++;
  for(let i=0;i<N;i++){
    if(cpu.height(i)!==expected[i]||scene.height(i)!==expected[i])
      assert.fail('CPU height mismatch in state '+states+' at '+i);
    heightChecks++;
  }
  for(const fast of [true,false]){
    scene.draw(base,-1,fast);
    assert.equal(stride,fast?2:1);
    const columns=W/stride;
    for(let j=0;j<uploaded.length;j++){
      const i=Math.floor(j/columns)*stride*W+(j%columns)*stride;
      if(uploaded[j]!==expected[i])assert.fail('WebGL height mismatch in state '+states+' at '+i);
      bufferChecks++;
    }
  }
}
function verifyPicks(label){
const before=obscured;
for(const options of angles){
  const v={...base,...options};
  scene.draw(v,-1,false);
  const verify=(px,py)=>{
    const picked=scene.pick(px,py),expect=closest(v,px,py);
    if(picked!==expect&&++mismatch<4)console.error({v,px,py,picked,expect});
    total++;
    return expect;
  };
  for(let j=0;j<1000;j++){
    const i=Math.floor(rand()*N),x=i%W+.5,y=Math.floor(i/W)+.5,z=heights[i]*v.gain;
    const [px,py]=scene.top(i);
    for(const h of [0,z]){
      const [sx,sy]=scene.project(x,y,h);
      const [gx,gy]=scene.ground(sx,sy,h);
      worst=Math.max(worst,Math.hypot(gx-x,gy-y));
    }
    const hit=verify(px,py);
    assert.notEqual(hit,-1);
    if(hit!==i)obscured++;
    if(v.gain===0)assert.equal(hit,i);
    verify(rand()*canvas.clientWidth,rand()*canvas.clientHeight);
  }
}
console.log(label,'occluded',obscured-before,'of',angles.length*1000);
}
function change(year,ms=0,t=0){
  for(const renderer of [cpu,scene])renderer.setHeightYear(year-2017,ms,t);
}
function tick(now,moving,expected){
  for(const renderer of [cpu,scene])assert.equal(renderer.advance(now),moving);
  verifyGeometry(expected);
}
function mix(a,b,u){
  const f=3*u**2-2*u**3;
  return Float32Array.from(a,(v,i)=>v*(1-f)+b[i]*f);
}
// Default to the last complete survey. Exercise every instant year change.
verifyGeometry(annual[8]);
for(const year of atlas.heightYears){
  change(year);
  tick(0,false,annual[year-2017]);
  verifyPicks(year);
}
// Start a transition, reverse direction, then interrupt it again. A new
// segment must start at the preceding displayed geometry with no jump.
change(2017,400,100);
tick(100,true,annual[8]);
const quarter=mix(annual[8],annual[0],.25);
tick(200,true,quarter);
verifyPicks('25% of 2025 -> 2017');
change(2025,200,200);
tick(200,true,quarter);
const reverse=mix(quarter,annual[8],.5);
tick(300,true,reverse);
verifyPicks('50% of reverse');
change(2019,80,300);
tick(300,true,reverse);
change(2019,80,310); // Re-requesting a destination must not restart its clock.
tick(360,true,mix(reverse,annual[2],.75));
tick(380,false,annual[2]);
tick(400,false,annual[2]);
change(2025,100,400);
tick(450,true,mix(annual[2],annual[8],.5));
change(2025,0,450); // Snap a running tween to its own destination.
tick(450,false,annual[8]);
console.log({states,heightChecks,bufferChecks,total,obscured,worst,mismatch});
assert(worst<1e-8);
assert.equal(mismatch,0);
