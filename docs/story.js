'use strict';

function setupStory(scene,actions){
  const reader=el('storyReader'), canvas=el('world'), tools=el('mapTools');
  const trigger=el('readStory'), explain=el('explain'), back=el('backToMap');
  const chapters=all('.chapter'), markers=all('.markers button');
  const camera=storyCamera(scene,p=>close({place:p}));
  const notes=[
    'Colors show the average midday surface temperature difference from rural land across at least five summers. Orange means warmer and purple means cooler.',
    'Colors show the share of each square mapped as built up in 2025. Developed neighborhoods can include lawns and other permeable ground.',
    'Gold marks squares that went from at most 20% built in 2017–18 to at least 70% in 2024–25, using two-year averages.'
  ];
  const hashes=['#story','#story-2','#story-3'];
  let step=-1, frame=0, dx=0,dy=0,active=false,previous=0,extent=0;
  const originalLabel=canvas.getAttribute('aria-label');

  function legend(){
    if(!active||step<0)return;
    const built=step===1;
    el('relief-label').textContent=['Mean heat gap · 2017–26','Built-up share · 2025','New development'][step];
    document.querySelector('.key3').classList.toggle('new-land',step===2);
    document.querySelector('.stripe').style.background=ramps[built?'built':'gap'].gradient;
    el('lo').textContent=built?'0%':'≤ '+format(-6);
    el('hi').textContent=built?'100%':'≥ '+format(9);
    el('scene-note').textContent=notes[step];
    canvas.setAttribute('aria-label','3D view of Dallas–Fort Worth. Height shows the share of hard surfaces in 2025. '+notes[step]);
  }
  function toggleNote(open){
    el('key-note').hidden=!open;
    explain.setAttribute('aria-expanded',String(open));
  }
  function address(hash,push=false){
    if(location.hash===hash)return;
    const url=new URL(location.href);url.hash=hash;
    try{history[push?'pushState':'replaceState'](null,'',url.href)}
    catch{location.hash=hash}
  }
  function render(){
    frame=0;if(!active)return;
    const range=Math.max(1,reader.scrollHeight-reader.clientHeight);
    if(extent&&range!==extent)reader.scrollTop=range*previous/2;
    extent=range;
    const pos=2*clamp(reader.scrollTop/range,0,1);
    previous=pos;
    const current=Math.round(pos);
    if(step!==current){
      step=current;
      toggleNote(false);
      chapters.forEach((chapter,index)=>{
        chapter.hidden=step!==index;
        if(step===index)markers[index].setAttribute('aria-current','step');
        else markers[index].removeAttribute('aria-current')
      });
      el('prompt').textContent=['Scroll to explore','Follow the heat','Start over'][step];
      el('advance').setAttribute('aria-label',['Next chapter, urban growth','Next chapter, the widening gap','Start over'][step]);
      el('advance').classList.toggle('restart',step===2);
      legend();address(hashes[step])
    }
    const start=Math.floor(pos), t=pos-start;
    camera.render(reduced.matches?step:start+t*t*(3-2*t),step,dx,dy)
  }
  function schedule(){if(active&&!frame)frame=requestAnimationFrame(render)}
  function jump(index,smooth=true){
    reader.scrollTo({top:index*(reader.scrollHeight-reader.clientHeight)/2,
       behavior:smooth&&!reduced.matches?'smooth':'instant'});
    schedule()
  }
  function open(index,fromLink=false){
    if(active){jump(index,false);return}
    actions.suspend();
    active=true;step=-1;dx=dy=0;extent=0;
    tools.hidden=true;reader.hidden=false;canvas.tabIndex=-1;
    document.body.classList.add('story');
    trigger.setAttribute('aria-expanded','true');
    if(!fromLink)address(hashes[index],true);
    camera.reset();
    reader.scrollTop=index*(reader.scrollHeight-reader.clientHeight)/2;
    render();
    reader.focus({preventScroll:true})
  }
  function close(intent={},fromHistory=false){
    if(!active)return;
    active=false;
    cancelAnimationFrame(frame);frame=0;toggleNote(false);
    reader.hidden=true;tools.hidden=false;canvas.tabIndex=0;
    canvas.setAttribute('aria-label',originalLabel);
    document.body.classList.remove('story');trigger.setAttribute('aria-expanded','false');
    if(!fromHistory)address('');
    actions.restore(intent);
    if(intent.place||intent.layer)canvas.focus({preventScroll:true});
    else trigger.focus({preventScroll:true})
  }
  function route(){
    const index=hashes.indexOf(location.hash);
    if(index>=0)open(index,true);else if(active)close({},true)
  }
  trigger.onclick=()=>open(Math.max(step,0));
  back.onclick=()=>close();
  // The active navigation link never reloads a view or discards a selection.
  document.querySelector('nav a.active')?.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    if(active)close();else open(Math.max(step,0))
  });
  all('[data-explore]').forEach(a=>a.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();close({layer:a.dataset.explore})
  }));
  markers.forEach((b,index)=>b.onclick=()=>jump(index));
  el('advance').onclick=()=>jump((step+1)%3);
  explain.onclick=()=>toggleNote(el('key-note').hidden);
  addEventListener('keydown',event=>{
    if(!active||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    if(event.key==='Escape'){
      if(!el('key-note').hidden)toggleNote(false);else close();
      event.preventDefault();return
    }
    if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
      event.preventDefault();
      jump(clamp(step+(event.key==='ArrowRight'?1:-1),0,2))
    }
  });
  reader.addEventListener('pointermove',e=>{
    if(reduced.matches||e.pointerType!=='mouse'||e.target.closest('a,button'))return;
    dx=(e.clientX/innerWidth-.5)*1.35;dy=(e.clientY/innerHeight-.5)*1.35;schedule()
  });
  reader.addEventListener('click',e=>{
    if(!e.target.closest('#key-note,#explain'))toggleNote(false)
  });
  reader.addEventListener('scroll',schedule,{passive:true});
  addEventListener('unitchange',()=>{legend();schedule()});
  addEventListener('resize',schedule);
  addEventListener('hashchange',route);
  addEventListener('pageshow',schedule);
  document.fonts.ready.then(schedule);
  route()
}
