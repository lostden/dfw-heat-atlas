'use strict';
const el=id=>document.getElementById(id),all=s=>Array.from(document.querySelectorAll(s));
const params=new URLSearchParams(location.search);
let F=params.get('unit')==='F';
try{if(!params.has('unit')) F=localStorage.getItem('dfw-unit')==='F'}catch{}
const format=(x,sign=true,abs=false)=>{
  if(!Number.isFinite(x))return 'No reading';
  const u=F?x*1.8+(abs?32:0):x;
  return (u>=.05&&sign?'+':u<-.05?'−':'')+Math.abs(u).toFixed(1)+'°'+(F?'F':'C')
};
const isAtlas=document.body.classList.contains('map-page');
const page=location.pathname.split('/').pop().replace(/\.html$/,'')||'index';
const headerEl=document.querySelector('header');
headerEl.innerHTML=`
  <a class="skip" href="#main">Skip to content</a>
  <a class="wordmark" href="index.html" aria-label="Heat Atlas home"><img src="assets/sun.svg" alt="">Heat Atlas</a>
  <nav aria-label="Main">${['index','findings','methods'].map((key,i)=>'<a href="'+key+'.html"'+(key===page?' class="active" aria-current="page"':'')+'>'+['Story &amp; 3D Map','Findings','Methods'][i]+'</a>').join('')}</nav>
  <div class="shell-end">
    <button class="unit" id="units"><span>°C</span><span>°F</span></button>
    ${isAtlas?'<button id="expand" aria-label="Full screen" title="Full screen"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M8 3H3V8M16 3H21V8M8 21H3V16M16 21H21V16"/></svg></button>':''}
  </div>`;
function applyUnits(){
  all('[data-gap]').forEach(v=>v.textContent=format(+v.dataset.gap));
  all('[data-abs]').forEach(v=>v.textContent=format(+v.dataset.abs,false));
  all('[data-temp]').forEach(v=>v.textContent=format(+v.dataset.temp,false,true));
  el('units').classList.toggle('f',F);
  el('units').setAttribute('aria-label','Switch to '+(F?'Celsius':'Fahrenheit'));
  window.dispatchEvent(new Event('unitchange'));
}
el('units').onclick=()=>{F=!F;try{localStorage.setItem('dfw-unit',F?'F':'C')}catch{}applyUnits()};
applyUnits();
if(isAtlas){
  const btn=el('expand');
  const immersive=on=>{document.body.classList.toggle('expanded',on);btn.title=on?'Exit full screen':'Full screen';btn.setAttribute('aria-label',btn.title);btn.querySelector('path').setAttribute('d',on?'M3 8H8V3M21 8H16V3M3 16H8V21M21 16H16V21':'M8 3H3V8M16 3H21V8M8 21H3V16M16 21H21V16')};
  btn.onclick=async()=>{
    if(document.fullscreenElement){await document.exitFullscreen();return}
    if(document.body.classList.contains('expanded')){immersive(false);return}
    try{await document.documentElement.requestFullscreen()}catch{immersive(true)}
  };
  document.addEventListener('fullscreenchange',()=>immersive(!!document.fullscreenElement));
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.fullscreenElement)immersive(false)});
}

