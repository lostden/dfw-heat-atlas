'use strict';
const D=window.ATLAS;
const W=450,H=300,N=W*H,clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
for (const k of ['heat','built','impervious','water','roads','counts','groups']){
  const bytes=atob(D[k]),a=new Uint8Array(bytes.length);
  for(let i=0;i<a.length;i++)a[i]=bytes.charCodeAt(i);
  D[k]=a;
}
// Each frame is a complete annual USGS map. No extrapolation beyond the last survey.
const hardMaps=D.heightYears.map((year,k)=>D.impervious.subarray(k*N,(k+1)*N));
if(!hardMaps.length||hardMaps.some(a=>a.length!==N))throw new Error('Missing annual height grid');
const latestHard=hardMaps.length-1;
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
function palette(domain,colors){
  const vals=colors.map(rgb);
  const at=v=>{
    const i=clamp(domain.findIndex(x=>x>=v),0,domain.length-1);
    if(v<=domain[0])return vals[0]; if(v>=domain.at(-1))return vals.at(-1);
    const p=(v-domain[i-1])/(domain[i]-domain[i-1]);
    return vals[i].map((x,j)=>Math.round(x*p+vals[i-1][j]*(1-p)));
  }
  const gradient='linear-gradient(90deg,'+colors.map((c,i)=>c+' '+(domain[i]-domain[0])/(domain.at(-1)-domain[0])*100+'%').join(',')+')';
  return {at,gradient}
}
const ramps={
  gap:palette([-6,-3,0,2,4,6,9],['#494d9e','#7970ba','#272038','#a12d46','#f76126','#ffa235','#fff2b4']),
  built:palette([0,25,50,75,100],['#14101e','#423151','#905461','#f37a3f','#ffe09e']),
  builtChange:palette([-60,0,60],['#9599ff','#242033','#ffad49']),
  diff:palette([-5,0,5],['#95a5ff','#282336','#ff9b3c'])
};
const colors=Object.entries(ramps).reduce((o,[k,v])=>{
  o[k]=Array.from({length:256},(_,i)=>v.at(k==='built'?i:k==='builtChange'?i-100:(i-110)/5)); return o
},{});
const groups=['Other land','Established urban','Rural reference','New development'];
const catColors=['#302a3b','#9391fa','#56af9b','#ff953e'],cg=catColors.map(rgb);
const waterRGB=[50,119,144],missRGB=[103,98,112];
const color=(type,val,i,isModel=false)=>D.water[i]>=50?waterRGB:type==='groups'?cg[val]:val===255?(isModel?[25,24,42]:missRGB):colors[type][val];
const unpack=x=>x===255?NaN:(x-110)/5;
const pct=x=>Math.round(x)+'%';
const reduced=matchMedia('(prefers-reduced-motion:reduce)');

