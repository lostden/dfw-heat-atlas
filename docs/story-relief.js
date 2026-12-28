'use strict';
// The guided camera uses the explorer's live WebGL canvas, CPU fallback,
// 2025 survey, elevation scale and projection. Only the framing and colors change.
function storyCamera(scene,openPlace){
  const canvas=el('world'),marks=el('pins');
  const pins=['Fort Worth','Dallas','Arlington','Frisco','Denton','McKinney','DFW Airport'].map(name=>{
    const p=D.places.find(v=>v.place===name);
    if(!p)return;
    const label=document.createElement('span'),link=document.createElement('a');
    link.href='index.html?place='+encodeURIComponent(name);
    link.setAttribute('aria-label','Explore '+name+' on the 3D map');
    link.textContent=name;
    link.addEventListener('click',e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      e.preventDefault();openPlace(p)
    });
    label.appendChild(link);marks.appendChild(label);
    const major=name==='Fort Worth'||name==='Dallas';
    if(major)label.className='major';
    return {label,major,i:Math.floor(p.y)*W+Math.floor(p.x),name}
  }).filter(Boolean);
  let layer=-1;
  function reset(){
    layer=-1;
    scene.setHeightYear(latestHard,0)
  }
  function render(progress,chapter,dx,dy){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const small=w<740,first=Math.min(1,progress),second=Math.max(0,progress-1);
    const scale=small?w/272:Math.max(w/375,h/218);
    const camera={
      x:222+48*first-5*second,y:186-86*first-6*second,
      hx:w*((small?.46:.612)+.012*dx),hy:h*((small?.696:.615)+.006*dy),
      scale:scale*(1+.38*first-.16*second),gain:1,flat:false,
      yaw:-.355+.50*first-.53*second+dx*.045,tilt:.47+.32*first-.25*second+.015*dy
    };
    if(layer!==chapter){
      if(chapter===0)scene.setColors('gap',i=>D.heat[i],true,0);
      if(chapter===1)scene.setColors('built',i=>D.built[8*N+i],true,1);
      if(chapter===2)scene.setColors('groups',i=>D.groups[i],true,2);
      layer=chapter
    }
    scene.draw(camera,-1,false);
    const occupied=[];
    const copy=document.querySelector('.chapter:not([hidden])').getBoundingClientRect();
    const key=document.querySelector('.stage-bottom').getBoundingClientRect();
    const back=el('backToMap').getBoundingClientRect();
    for(const {label,major,i,name} of pins){
      const [x,y]=scene.top(i);
      const half=name==='Fort Worth'?68:name==='DFW Airport'?55:47;
      const top=y-(major?69:45);
      const visible=top>65&&y<key.top-8&&x>half&&x<w-half&&
        (x>copy.right+half||top>copy.bottom+8)&&
        (x+half<back.left-8||top>back.bottom+6)&&
        (!small||major||name==='Frisco')&&
        !occupied.some(a=>Math.abs(a[0]-x)<103&&Math.abs(a[1]-y)<64);
      label.hidden=!visible;
      if(visible){label.style.left=x+'px';label.style.top=y+'px';occupied.push([x,y])}
    }
  }
  return {reset,render}
}
