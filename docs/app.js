'use strict';
(()=>{
const canvas=el('world'),scene=createRelief(canvas);
const short=()=>innerWidth<=760, mobile=()=>innerWidth<=560;
const smallScreen=()=>short()||innerHeight<591;
const cfg={
  heat:{ramp:'gap',name:'Surface heat',info:'Colors show the difference between this square and rural surfaces seen on the same dates. Orange means warmer and violet means cooler. All years averages at least five summers. These are midday surface measurements. Air temperatures can differ.'},
  hard:{ramp:'built',name:'Hard surfaces',info:'The brighter and taller a square is, the greater its share of roofs, roads and other hard surfaces. The area beside Play is the total for the entire study region. The regional sum uses the unrounded USGS measurements.'},
  built:{ramp:'built',name:'Built area',info:'Lighter colors show a larger percentage of built land, including neighborhoods that contain lawns. The annual Sentinel-2 land maps end in 2025.'},
  change:{ramp:'diff',name:'Heat change',info:'Orange means the heat gap with rural land widened from 2017–19 to 2024–26. Purple means it narrowed. Each period requires observations from two or more summers.'},
  growth:{ramp:'builtChange',name:'Built area change',info:'Orange shows where more of the square was built up in 2025 than in 2017. Purple shows a decrease. Differences use percentage points (pp).'},
  groups:{ramp:'groups',name:'Land groups',info:'The same squares define each group throughout the study. New development marks places that went from mostly open in 2017–18 to heavily developed in 2024–25.'}
};
let mode=Object.hasOwn(cfg,params.get('layer'))?params.get('layer'):'heat';
let year=Number(params.get('year'))-2017;
if(!Number.isInteger(year)||year<0||year>9)year=-1;
let playing=0,selected=-1,place='',flat=false,pan=false,settingsOpen=null;
const last=()=>mode==='heat'?9:latestHard,annual=()=>['built','hard','heat'].includes(mode);
const heightIndex=()=>annual()&&year>=0?Math.min(latestHard,year):latestHard;
const heightYear=()=>D.heightYears[heightIndex()];
const hardPct=(i,k=heightIndex())=>hardMaps[k][i]*100/255;
const hardText=(i,k=heightIndex())=>pct(hardPct(i,k));
const growthPin=42*W+280;
let lastHeight=-1,changing=false,touring=false,resumeYears=false;
const state={x:233,y:163,zoom:1,yaw:-.21,tilt:.53};
const target={...state};
const initial=()=>({x:short()?229:233,y:short()?164:163,zoom:1,yaw:short()?-.15:-.21,tilt:short()?.84:.53});
const axis=el('axis'), key=el('key'), clock=el('dock'), tooltip=el('hover'), details=el('detail');
const off=()=>{tooltip.hidden=true;legendPoint(selected);geoLabel(selected)};
const guide=el('guide');
const hide=()=>{if(settingsOpen){settingsOpen.btn.setAttribute('aria-expanded','false');settingsOpen.menu.hidden=true;settingsOpen=null}};
function menu(id,button){
  const btn=el(button),menu=el(id);
  btn.onclick=()=>{
    const open=menu.hidden;hide();
    if(!open)return;
    btn.setAttribute('aria-expanded','true');menu.hidden=false;settingsOpen={btn,menu};
    if(id==='places'){el('search').value='';filterPlaces();el('search').focus()}
  };
  menu.querySelector('.close')?.addEventListener('click',()=>{hide();btn.focus()});
}
menu('layers','layerBtn');menu('places','fly');menu('settings','settingsBtn');
el('fly').setAttribute('aria-label','Fly to a place');
document.addEventListener('pointerdown',e=>{
  if(settingsOpen&&!settingsOpen.menu.contains(e.target)&&!settingsOpen.btn.contains(e.target))hide()
});
el('explanation').onclick=el('help').onclick=()=>{hide();stop();guide.showModal()};
guide.querySelector('button').onclick=()=>guide.close();
guide.addEventListener('click',e=>{const b=guide.getBoundingClientRect();if(e.target===guide&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))guide.close()});
const cityOrder=['Dallas','Fort Worth','Arlington','Denton','Plano','Frisco','McKinney','DFW Airport','Irving','Garland','Mansfield','Lewisville','Rockwall','Mesquite'];
const cities=[...D.places].sort((a,b)=>(cityOrder.indexOf(a.place)+1||100)-(cityOrder.indexOf(b.place)+1||100));
function filterPlaces(){
  const value=el('search').value.trim().toLowerCase();
  const matches=cities.filter(p=>p.place.toLowerCase().includes(value));
  const list=el('destinations');list.replaceChildren();
  for(const p of matches){
    const b=document.createElement('button');b.textContent=p.place;b.onclick=()=>gotoCity(p);list.append(b);
  }
  if(!matches.length)list.innerHTML='<p>No matching place. Try another name.</p>';
  list.scrollTop=0
}
el('search').oninput=filterPlaces;
el('search').onkeydown=e=>{if(e.key==='Enter')el('destinations').querySelector('button')?.click()};
const labels=cities.map((p,j)=>{
  const b=document.createElement('button');b.textContent=p.place;b.classList.toggle('major',j<2);
  b.onclick=()=>gotoCity(p);b.title='Fly to '+p.place;el('cities').append(b);
  return {b,i:Math.floor(p.x)+W*Math.floor(p.y),j}
});
function placeLabels(){
  let w=innerWidth,h=innerHeight;
  const bounds=clock.getBoundingClientRect().top;
  const occupied=[el('heading'),el('topTools'),el('toolRail'),key,el('hints'),details].filter(v=>v.offsetWidth).map(e=>{
    const b=e.getBoundingClientRect();return [b.left-8,b.top-7,b.right+8,b.bottom+10]
  });
  const marker=el('marker');
  if(selected>=0){
    const [cx,cy]=scene.top(selected);
    marker.hidden=cy<60||cy>bounds;
    marker.style.left=cx+'px';marker.style.top=cy+'px';
    occupied.push([cx-25,cy-58,cx+25,cy+16])
  }else marker.hidden=true;
  const maxLabels=state.zoom>=1.5||flat?20:short()?8:11;
  for(const {b,i,j} of labels){
    if(!el('names').checked||j>=maxLabels||i===selected){b.hidden=true;continue}
    const [cx,cy]=scene.top(i),big=j<2;
    const half=b.textContent.length*(big?clamp(w*.0082,8.3,14):clamp(w*.0053,6.3,9))*.54+(short()?7:13);
    const shift=big&&short()?clamp(clamp(cx,half+10,w-half-75)-cx,-half+9,half-9):0;
    const left=cx+shift-half,right=cx+shift+half,top=cy-(big?(short()?61:74):50),bottom=cy+7;
    if(left<6||right>w-6||top<(innerHeight<591?48:67)||bottom>bounds-4||
        occupied.some(([l,t,r,d])=>right>l&&left<r&&bottom>t&&top<d)){
      b.hidden=true;continue
    }
    b.hidden=false;b.style.left=(cx+shift)+'px';b.style.top=cy+'px';b.style.setProperty('--leader',(-shift)+'px');
    occupied.push([left-6,top-8,right+6,bottom+7])
  }
}
function cam(){
  const w=canvas.clientWidth,h=canvas.clientHeight,dock=clock.offsetHeight;
  let avail=h-dock,mid=avail*.56;
  if(short())mid=avail*.578;
  if(selected>=0&&smallScreen())mid=avail*(details.classList.contains('open')?.325:.535);
  const size=flat?Math.min(w*.91/450,(avail-120)/300):short()?Math.min(w/282,avail/205):Math.min(w/356,avail/174);
  let hx=w*(short()&&selected<0&&!flat?.475:.5);
  if(selected>=0&&!smallScreen())hx+=Math.min(165,w*.15);
  return {...state,scale:Math.max(.4,size)*state.zoom,hx,hy:mid,gain:flat?0:+el('height').value/100,flat}
}
let frame=0,animation=null,dragging=false,idle=0,fast=false;
function draw(){
  frame=0;
  if(touring)return;
  changing=scene.advance(performance.now());
  if(changing)schedule();
  if(animation){
    let t=clamp((performance.now()-animation.start)/animation.duration,0,1),v=t*t*(3-2*t);
    for(let k in state)state[k]=animation.from[k]+(target[k]-animation.from[k])*v;
    if(t<1)schedule();else animation=null;
  }
  scene.draw(cam(),selected,!!animation||dragging||fast);
  el('needle').style.transform='rotate('+state.yaw+'rad)';
  el('plus').disabled=state.zoom>=7.999;el('minus').disabled=state.zoom<=.501;
  placeLabels();updateScale();if(!animation&&!dragging&&!fast&&!changing)saveView();
}
function schedule(){if(!touring&&!frame)frame=requestAnimationFrame(draw)}
function motion(){
  fast=true;clearTimeout(idle);idle=setTimeout(()=>{fast=false;schedule()},130);schedule()
}
function bound(v){
  v.zoom=clamp(v.zoom,.5,8);v.x=clamp(v.x,-80,W+80);v.y=clamp(v.y,-80,H+80);
  v.tilt=flat?Math.PI/2:clamp(v.tilt,.26,1.4);
  if(flat)v.yaw=0;
  return v
}
function interrupt(){animation=null;Object.assign(target,state);off()}
function fly(v,ms=550){
  off();if(!animation)Object.assign(target,state);
  Object.assign(target,v);bound(target);
  if('yaw' in v&&!flat)target.yaw=state.yaw+Math.atan2(Math.sin(v.yaw-state.yaw),Math.cos(v.yaw-state.yaw));
  if(!reduced.matches&&ms)animation={from:{...state},start:performance.now(),duration:ms};
  else{animation=null;Object.assign(state,target)}
  schedule()
}
function choose(i,name='',zoomTo=false){
  if(i<0||i>=N)return;
  hide();selected=i;place=name;
  details.classList.remove('open');details.scrollTop=0;
  document.body.classList.add('inspecting');details.hidden=false;
  reading();
  const x=i%W+.5,y=Math.floor(i/W)+.5;
  const zoom=zoomTo?(short()?2.75:2.25):state.zoom;
  // Center the selected square with room for both the pin and the inspector.
  const padding=flat?0:scene.height(i)*cam().gain/Math.tan(state.tilt);
  fly({x:x-Math.sin(state.yaw)*padding,y:y-Math.cos(state.yaw)*padding,zoom},zoomTo?700:320)
}
function gotoCity(p){choose(Math.floor(p.x)+W*Math.floor(p.y),p.place,true)}
function deselect(){
  if(selected<0)return;
  selected=-1;place='';details.hidden=true;document.body.classList.remove('inspecting');off();schedule()
}
function heightLegend(){
  const y=heightYear(),held=mode==='heat'&&year===9;
  el('heightKey').hidden=flat||+el('height').value===0;
  el('heightYear').textContent=held?'Heights from 2025 · latest land map':'Height · '+y+' hard surfaces';
  el('heightInfo').textContent=flat?'Switch to 3D to adjust the columns.':'Taller columns mean a larger share of pavement and roofs in '+y+'.'+(held?' USGS coverage ends in 2025.':'')
}
function viewControls(){
  document.body.classList.toggle('flat-map',flat);
  const isPan=flat||pan;el('dragHint').textContent=isPan?'Drag to pan':'Drag to rotate';
  el('flat').textContent=flat?'3D':'2D';
  el('flat').title='Switch to '+el('flat').textContent;
  el('flat').setAttribute('aria-label',el('flat').title);
  el('pan').setAttribute('aria-pressed',String(isPan));el('pan').hidden=flat;
  el('north').hidden=flat;el('height').disabled=flat;
  heightLegend();
  el('gain').textContent=flat?'Flat':el('height').value+'%';
  el('columnInfo').textContent=flat?'The 2D view faces north and shows color alone.':'Height shows the share of hard surfaces in each 300 m square. USGS maps supply annual heights for 2017–25. The 2026 heat map, All years and comparison layers use 2025 heights. Motion between measurements is a visual transition.';
}
el('dismiss').onclick=deselect;
el('more').onclick=()=>{details.classList.toggle('open');reading();schedule()};
el('pan').onclick=()=>{pan=!pan;viewControls()};
el('reset').onclick=()=>{hide();deselect();flat=pan=false;el('height').value=100;viewControls();fly(initial())};
el('north').onclick=()=>fly({yaw:0},350);
el('plus').onclick=()=>fly({zoom:(animation?target:state).zoom*1.5},290);
el('minus').onclick=()=>fly({zoom:(animation?target:state).zoom/1.5},290);
let storedPose=initial();
el('flat').onclick=()=>{
  interrupt();flat=!flat;
  if(flat){storedPose={...state};state.tilt=Math.PI/2;state.yaw=0}
  else{state.yaw=storedPose.yaw;state.tilt=storedPose.tilt}
  Object.assign(target,state);viewControls();schedule()
};
el('height').oninput=()=>{viewControls();motion()};
el('names').onchange=schedule;
el('roads').onchange=()=>paint();
const pressed=new Map();
let gesture=null;
function gestureStart(){
  const pts=[...pressed.values()];if(!pts.length){gesture=null;return}
  const [a,b]=pts,px=b?(a.x+b.x)/2:a.x,py=b?(a.y+b.y)/2:a.y;
  gesture={x:px,y:py,v:{...state},dual:!!b,pan:!!b||flat||pan||a.alt,
    distance:b?Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)):1,
    lock:scene.ground(px,py),moved:!!b||a.held,started:performance.now()}
}
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0&&e.button!==2&&e.button!==1)return;
  interrupt();canvas.setPointerCapture(e.pointerId);
  pressed.set(e.pointerId,{x:e.clientX,y:e.clientY,alt:e.button!==0||e.shiftKey,held:false});
  gestureStart()
});
canvas.oncontextmenu=e=>e.preventDefault();
function shiftView(base,dx,dy){
  const m=cam(),c=Math.cos(base.yaw),s=Math.sin(base.yaw);
  const a=dx/m.scale,b=-dy/(m.scale*Math.sin(base.tilt));
  state.x=base.x-a*c+b*s;state.y=base.y+a*s+b*c
}
canvas.addEventListener('pointermove',e=>{
  const px=e.clientX,py=e.clientY;
  if(!pressed.has(e.pointerId)){
    if(!dragging&&!animation&&!changing&&e.pointerType==='mouse'&&!settingsOpen){
      const i=scene.pick(px,py);if(i<0){off();return}
      tooltip.textContent=value(i);tooltip.hidden=false;legendPoint(i);geoLabel(i);
      tooltip.style.left=clamp(px+14,6,innerWidth-tooltip.offsetWidth-12)+'px';
      tooltip.style.top=Math.max(py-40,50)+'px'
    }
    return
  }
  const g=gesture;if(!g)return;
  const a=pressed.get(e.pointerId);a.x=px;a.y=py;
  if(!g.moved&&Math.hypot(px-g.x,py-g.y)<4)return;
  dragging=g.moved=true;off();
  if(g.dual){
    const [p,q]=[...pressed.values()];if(!q)return;
    const factor=Math.hypot(p.x-q.x,p.y-q.y)/g.distance;
    state.zoom=clamp(g.v.zoom*factor,.5,8);
    const s=1-g.v.zoom/state.zoom;
    const base=g.lock?{...g.v,x:g.v.x+(g.lock[0]-g.v.x)*s,y:g.v.y+(g.lock[1]-g.v.y)*s}:g.v;
    shiftView(base,(p.x+q.x)/2-g.x,(p.y+q.y)/2-g.y)
  }else if(g.pan)shiftView(g.v,px-g.x,py-g.y);
  else{state.yaw=g.v.yaw+(px-g.x)*.006;state.tilt=g.v.tilt+(py-g.y)*.004}
  bound(state);schedule()
});
function endGesture(e){
  if(!pressed.delete(e.pointerId))return;
  if(gesture&&!gesture.moved&&!gesture.dual&&e.type==='pointerup'&&e.button===0){
    const i=scene.pick(e.clientX,e.clientY);
    if(i>=0)choose(i);else deselect()
  }
  for(const pt of pressed.values())pt.held=true;
  gestureStart();if(!pressed.size){dragging=false;schedule()}
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,endGesture);
canvas.onpointerleave=off;
el('main').addEventListener('wheel',e=>{
  if(e.target!==canvas&&!e.target.closest('#cities'))return;
  e.preventDefault();interrupt();
  const anchor=scene.ground(e.clientX,e.clientY),prev=state.zoom;
  state.zoom=clamp(prev*Math.exp(-clamp(e.deltaY*(e.deltaMode?17:1),-230,230)*.002),.5,8);
  if(anchor&&Math.abs(anchor[0]-state.x)<W&&Math.abs(anchor[1]-state.y)<H){
    state.x+=(anchor[0]-state.x)*(1-prev/state.zoom);
    state.y+=(anchor[1]-state.y)*(1-prev/state.zoom)
  }
  bound(state);motion()
},{passive:false});
canvas.addEventListener('keydown',e=>{
  const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  if(dir){
    e.preventDefault();interrupt();
    if(e.shiftKey||pan||flat)shiftView({...state},-dir[0]*48,-dir[1]*48);
    else{state.yaw+=dir[0]*.16;state.tilt+=dir[1]*.1}
    bound(state);motion()
  }else if(['+','=','-','Home','Enter'].includes(e.key)){
    e.preventDefault();
    if(e.key==='Enter'){const m=cam();choose(scene.pick(m.hx,m.hy))}
    else el(e.key==='Home'?'reset':e.key==='-'?'minus':'plus').click()
  }
});
window.addEventListener('keydown',e=>{
  if(!touring&&e.key==='Escape'&&!guide.open){
    if(settingsOpen){settingsOpen.btn.focus();hide()}else deselect()
  }
});

// One source of truth for colors, hover values and the selected column.
function datum(i){
  switch(mode){
    case 'heat':return D.heat[(year<0?0:year+4)*N+i];
    case 'hard':return Math.round(hardPct(i));
    case 'built':return D.built[year*N+i];
    case 'change':return D.heat[3*N+i];
    case 'growth':return 100+D.built[8*N+i]-D.built[i];
    case 'groups':return D.groups[i]
  }
}
function value(i){
  if(D.water[i]>=50)return 'Water';
  const q=datum(i);
  if(mode==='groups')return groups[q];
  if(mode==='built'||mode==='hard')return pct(q);
  if(mode==='growth')return (q>100?'+':'')+(q-100)+' pp';
  return format(unpack(q))
}
// The selected value is clipped only for the scale marker, never the reading.
function legendPoint(i){
  const m=el('rampMark');
  if(i<0||D.water[i]>=50||mode==='groups'){m.hidden=true;return}
  const v=datum(i);if(v===255){m.hidden=true;return}
  const f=mode==='heat'?(unpack(v)+6)/15:mode==='change'?(unpack(v)+5)/10:(mode==='built'||mode==='hard')?v/100:(v-40)/120;
  m.hidden=false;m.style.left=100*clamp(f,0,1)+'%'
}
function geoLabel(i){
  const cx=i>=0?i%W+.5:clamp(state.x,0,W),cy=i>=0?Math.floor(i/W)+.5:clamp(state.y,0,H);
  const x=Math.min(29,Math.floor(cx/15)),y=Math.min(19,Math.floor(cy/15));
  const fx=cx/15-x,fy=cy/15-y;
  const line=(k,row)=>D.locations[row][x][k]*(1-fx)+D.locations[row][x+1][k]*fx;
  const coord=k=>Math.abs(line(k,y)*(1-fy)+line(k,y+1)*fy).toFixed(3);
  el('coordinates').textContent=coord(1)+'° N  '+coord(0)+'° W'
}
function updateScale(){
  const m=cam(),km=[.5,1,2,5,10,20,50].filter(x=>x*m.scale/.3<=(short()?75:113)).at(-1)||.5;
  if(tooltip.hidden)geoLabel(selected);
  if(tooltip.hidden&&selected<0&&(state.x<0||state.y<0||state.x>W||state.y>H))el('coordinates').textContent='';
  const r=el('distance');
  r.textContent=km<1?'500 m':km+' km';r.style.width=(km*m.scale/.3)+'px';
  r.title='Distance at the map center'
}
function viewURL(){
  const url=new URL(location.href),q=url.searchParams;
  for(const k of ['view','flat','height','noroads','nolabels','cell','place','layer','year','unit'])q.delete(k);
  if(mode!=='heat')q.set('layer',mode);
  if(year>=0&&annual())q.set('year',2017+year);
  if(place)q.set('place',place);else if(selected>=0)q.set('cell',selected);
  if(F||params.has('unit'))q.set('unit',F?'F':'C');
  if(flat)q.set('flat','1');
  if(el('height').value!=='100')q.set('height',el('height').value);
  if(!el('names').checked)q.set('nolabels','1');
  if(!el('roads').checked)q.set('noroads','1');
  const origin=initial();
  if(selected>=0||flat||['noroads','nolabels','height'].some(k=>q.has(k))||Object.keys(state).some(k=>Math.abs(state[k]-origin[k])>.0001)){
    q.set('view',[state.x,state.y,state.zoom,state.yaw,state.tilt].map(x=>+x.toFixed(5)).join(','))
  }
  return url.href
}
function saveView(){
  if(touring||location.protocol==='file:')return;
  const next=viewURL();if(location.href!==next)try{history.replaceState(null,'',next)}catch{}
}
el('copyLink').onclick=async()=>{
  const share=new URL(viewURL());share.searchParams.set('unit',F?'F':'C');const url=share.href,btn=el('copyLink');
  try{await navigator.clipboard.writeText(url);btn.textContent='Link copied';setTimeout(()=>btn.textContent='Copy link to this view',1800)}
  catch{el('manualLink').value=url;el('manualLink').hidden=false;el('manualLink').select()}
};
function updateKey(){
  const t=cfg[mode].ramp;
  const season=year>=0?year+2017:'2017–26';
  const title={heat:'Heat vs. rural land · '+season,built:'Built share · '+season,hard:'Hard surfaces · '+season,change:'Heat gap · change',growth:'Built share · change',groups:'Land groups'};
  el('keyName').textContent=title[mode];
  el('layerInfo').textContent=cfg[mode].info;
  const ticks=el('ticks');
  ticks.classList.toggle('discrete',mode==='groups');el('ramp').hidden=mode==='groups';
  if(mode==='groups'){
    ticks.innerHTML=groups.map((s,j)=>'<span><i style="background:'+catColors[j]+'"></i>'+s+'</span>').join('');return
  }
  const deg=v=>(v>0?'+':v<0?'−':'')+(Math.round(Math.abs(v)*(F?1.8:1)*10)/10)+'°'+(F?'F':'C');
  const values={heat:[deg(-6),deg(0),deg(9)],built:['0%','50%','100%'],hard:['0%','50%','100%'],growth:['−60 pp','0','+60 pp'],change:[deg(-5),deg(0),deg(5)]};
  el('ramp').style.background=ramps[t].gradient;
  ticks.innerHTML=values[mode].map((v,j)=>'<span>'+((mode==='built'||mode==='hard'||j===1)?'':j===0?'≤ ':'≥ ')+v+'</span>').join('');
  ticks.children[1].style.left=mode==='heat'?'40%':'50%';legendPoint(selected)
}
const pair=(k,v)=>'<div><span>'+k+'</span><b>'+v+'</b></div>';
function reading(){
  if(selected<0)return;
  const i=selected,wet=D.water[i]>=50,share=mode==='built'||mode==='growth',hard=mode==='hard';
  const season=year>=0?year+2017:'2017–26';
  el('cellID').textContent='300 m cell · '+(i%W+1)+' / '+(Math.floor(i/W)+1);
  el('cellTitle').textContent=place||(i===growthPin?'US 380 near Prosper':'Selected square');
  const q=value(i);
  el('value').textContent=q;el('value').classList.toggle('long',q.length>9);
  const sub={heat:'Heat vs. rural land · '+season,built:'Built share · '+season,hard:'Hard surfaces · '+season,change:'Heat gap · 2017–19 to 2024–26',growth:'Built share · 2017 to 2025',groups:'Comparison group'};
  el('valueLabel').textContent=wet?'At least 50% water':sub[mode];
  el('cellHeight').hidden=wet||hard;
  el('cellHeight').textContent=heightYear()+' hard surfaces · '+hardText(i);
  const open=details.classList.contains('open');
  el('more').hidden=wet;el('more').textContent=open?'Hide history':'History';
  el('more').setAttribute('aria-expanded',String(open));el('history').hidden=wet;
  const city=cities.find(p=>p.place===place);el('near').hidden=!city||wet;
  if(city){
    const early=share?pct(city.built_2017_pct):format(city.early_C),late=share?pct(city.built_2025_pct):format(city.late_C);
    const label=share?'Built share · 2017 to 2025':'Heat gap · 2017–19 to 2024–26';
    el('near').innerHTML='<b>Within 3 km of '+place+'</b><br>'+label+'<br>'+early+' → '+late+(share?'':' · '+city.matched_cells+' squares')
  }
  if(wet)return;
  const vals=Array.from({length:share||hard?9:10},(_,k)=>hard?hardPct(i,k):share?D.built[k*N+i]:unpack(D.heat[(4+k)*N+i]));
  const v=vals.filter(Number.isFinite),lo=Math.min(0,...v),hi=Math.max(1,...v);
  const profile=el('spark');profile.replaceChildren();
  el('sparkLabel').textContent=hard?'Annual hard surfaces':share?'Annual built share':'Annual heat gap';
  profile.style.gridTemplateColumns='repeat('+vals.length+',1fr)';
  vals.forEach((q,k)=>{
    const bar=document.createElement('button'),size=50/(hi-lo),base=21-lo*size;
    bar.setAttribute('aria-label',bar.title=(2017+k)+' · '+(share||hard?pct(q):format(q)));
    bar.classList.toggle('current',annual()&&year===k);
    if(Number.isFinite(q))bar.innerHTML='<b style="height:'+Math.max(Math.abs(q)*size,2)+'px;bottom:'+Math.min(base,base+q*size)+'px;background:'+(q<0?'#9996ff':'#e47748')+'"></b>';
    else bar.innerHTML='<b style="height:2px;bottom:'+base+'px;background:#62606f"></b>';
    bar.innerHTML+='<i>'+(17+k)+'</i>';bar.onclick=()=>{stop();mode=hard?'hard':share?'built':'heat';year=k;paint()};
    profile.appendChild(bar)
  });
  el('pairs').innerHTML=(hard?pair('2017 hard surfaces',hardText(i,0))+pair('2025 hard surfaces',hardText(i,latestHard)):'')+pair('2017–19 heat gap',format(unpack(D.heat[N+i])))+pair('2024–26 heat gap',format(unpack(D.heat[2*N+i])))+pair('2017 built share',pct(D.built[i]))+pair('2025 built share',pct(D.built[8*N+i]));
  el('cellNote').textContent=hard?'USGS estimates of roofs, pavement and other hard surfaces. Built areas can also include lawns.':mode==='heat'&&year>=0?D.counts[year*N+i]+' of '+D.annual[year].scenes+' dates available here.':share?'The last land map is from 2025.':mode==='change'?'The comparison requires two summers in each period.':v.length+' summers with a reading in this square.'
}
let oldLimit=-1;
function updateTime(){
  el('play').hidden=axis.hidden=!annual();
  el('hardTotal').hidden=mode!=='hard';
  if(mode==='hard')el('hardTotal').innerHTML='<b>'+Math.round(D.land[year].impervious_km2).toLocaleString('en-US')+' km²</b><span>DFW hard surfaces</span>';
  heightLegend();
  el('allYears').hidden=mode!=='heat';el('compare').hidden=annual();
  if(!annual()){
    const text={change:'Change in the heat gap from 2017–19 to 2024–26',growth:'Change in built share from 2017 to 2025',groups:'Fixed comparison groups from 2017–25 land cover'};
    el('compare').innerHTML='<span>'+text[mode]+'</span><a href="'+(mode==='groups'?'methods.html">How groups are defined':'findings.html">See findings')+' ↗</a>';
    return
  }
  if(last()!==oldLimit){
    el('points').replaceChildren();el('summerBtns').replaceChildren();
    for(let j=0;j<=last();j++){
      let btn=document.createElement('button'),point=document.createElement('i');
      btn.innerHTML='<span>20</span><em>’</em>'+(17+j);
      btn.setAttribute('aria-label','Show '+(2017+j));btn.style.left=point.style.left=(j/last()*100)+'%';
      btn.onclick=()=>{stop();year=j;paint()};
      el('points').append(point);el('summerBtns').append(btn)
    }
    oldLimit=last()
  }
  el('allYears').setAttribute('aria-pressed',String(year===-1));
  el('year').max=2017+last();el('year').value=2017+Math.max(year,0);
  el('year').setAttribute('aria-valuetext',year<0?'All years':String(2017+year));
  axis.style.setProperty('--pos',Math.max(0,year/last())*100+'%');
  [...el('points').children].forEach((p,j)=>{
    p.className=j===year?'now':j<year?'past':'';
    el('summerBtns').children[j].setAttribute('aria-pressed',String(j===year))
  });
}
function paint(duration=420){
  if(mode==='built'||mode==='hard')year=year<0?latestHard:Math.min(latestHard,year);
  const k=heightIndex();
  if(k!==lastHeight||duration===0){
    const ms=flat||reduced.matches||lastHeight<0||+el('height').value===0?0:duration;
    scene.setHeightYear(k,ms);
    lastHeight=k;
  }
  el('layerName').textContent=cfg[mode].name;
  for(const b of el('layers').children)b.setAttribute('aria-pressed',String(mode===b.dataset.layer));
  scene.setColors(cfg[mode].ramp,datum,el('roads').checked);
  off();updateKey();updateTime();reading();schedule();
}
function stop(){
  if(!playing)return;
  clearInterval(playing);playing=0;
  el('play').setAttribute('aria-label',el('play').title='Play years');
  el('play').innerHTML=playIcon
}
const playIcon=el('play').innerHTML;
function startYears(fromStart=false,resume=false){
  if(playing)stop();
  el('play').setAttribute('aria-label',el('play').title='Pause years');
  el('play').innerHTML='<svg viewBox="0 0 20 20"><path d="M4 3h4v14H4zM12 3h4v14h-4z"/></svg>';
  if(!resume){
    if(fromStart||year<0||year===last())year=0;else year++;
    paint(year===0?0:750);
  }
  if(year===last()){el('play').innerHTML=playIcon;el('play').setAttribute('aria-label',el('play').title='Play years');return}
  playing=setInterval(()=>{year++;paint(780);if(year===last())stop()},1500)
}
el('play').onclick=()=>{if(playing)stop();else startYears()};
el('watchGrowth').onclick=()=>{
  stop();hide();interrupt();flat=false;pan=false;mode='hard';year=0;
  el('height').value=100;viewControls();startYears(true);
  choose(growthPin);
  // Keep one fixed viewpoint as construction fills in south of US 380.
  const yaw=1.15,tilt=.90,pad=7/Math.tan(tilt);
  fly({x:growthPin%W+.5-Math.sin(yaw)*pad,y:Math.floor(growthPin/W)+.5-Math.cos(yaw)*pad,
       zoom:short()?7.8:5.9,yaw,tilt},850);
};
el('allYears').onclick=()=>{stop();year=-1;paint()};
el('year').oninput=e=>{stop();year=Number(e.target.value)-2017;paint(210)};
el('year').onclick=e=>{if(year===-1){year=0;paint()}};
for(const b of el('layers').children)b.onclick=()=>{stop();hide();mode=b.dataset.layer;paint()};
window.addEventListener('resize',schedule);window.addEventListener('unitchange',()=>{if(!touring){updateKey();reading();off();schedule()}});
window.addEventListener('pagehide',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
new ResizeObserver(schedule).observe(canvas);document.fonts.ready.then(schedule);
Object.assign(state,initial());Object.assign(target,state);
const saved=params.get('view')?.split(',').map(Number);
const hasSaved=saved?.length===5&&saved.every(Number.isFinite);
if(hasSaved){
  const [x,y,zoom,yaw,tilt]=saved;
  flat=params.has('flat');
  Object.assign(state,bound({x,y,zoom,yaw,tilt}));
  if(params.has('height')&&Number.isFinite(+params.get('height')))el('height').value=clamp(+params.get('height'),0,200);
  el('names').checked=!params.has('nolabels');el('roads').checked=!params.has('noroads');
  Object.assign(target,state)
}
viewControls();paint();
const dest=cities.find(p=>p.place===params.get('place'));
const pin=params.has('cell')?Number(params.get('cell')):-1;
if(hasSaved&&(dest||Number.isInteger(pin)&&pin>=0&&pin<N)){
  selected=dest?Math.floor(dest.x)+W*Math.floor(dest.y):pin;place=dest?.place||'';
  details.hidden=false;document.body.classList.add('inspecting');reading();off()
}else if(dest)gotoCity(dest);
else if(Number.isInteger(pin)&&pin>=0&&pin<N)choose(pin);
// The story temporarily borrows the scene. The map's camera, selection,
// layers, animation state and display options remain in the explorer.
setupStory(scene,{
  suspend(){
    resumeYears=!!playing;stop();hide();off();
    if(guide.open)guide.close();
    if(animation)Object.assign(state,target);
    saveView();touring=true;
    animation=null;dragging=fast=false;gesture=null;pressed.clear();
    clearTimeout(idle);cancelAnimationFrame(frame);frame=0;
  },
  restore({place:destination,layer}){
    touring=false;changing=false;
    if(layer||destination){
      deselect();
      flat=pan=false;
      if(+el('height').value===0)el('height').value=100;
      if(layer){mode=layer;year=layer==='built'?latestHard:-1}
      if(destination){mode='heat';year=-1}
      Object.assign(state,initial());Object.assign(target,state);
    }
    viewControls();paint(0);
    if(destination)gotoCity(destination);
    if(!destination&&!layer&&resumeYears)startYears(false,true);
    resumeYears=false;
  }
});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();stop()});
canvas.addEventListener('webglcontextrestored',()=>location.reload());
})();
