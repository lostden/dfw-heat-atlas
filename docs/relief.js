'use strict';
// Coordinates are 300 m grid units. A column is an extrusion of annual
// impervious fraction. The same perspective transform drives rendering,
// geographic labels, panning and picking, including the sides of columns.
function createRelief(canvas){
  const z=new Float32Array(N), rgba=new Uint8Array(N*4);
  // Use one scale for the entire series. A cell with 50% impervious
  // cover rises halfway from the base plane to the top of the scale.
  const heights=hardMaps.map(m=>Float32Array.from(m,(v,i)=>D.water[i]>=50?.02:.16+22*v/255));
  const origin=new Float32Array(N);
  let dest=heights[latestHard],revision=0,tween=null;
  z.set(dest);
  function setHeightYear(index,ms=0,now=performance.now()){
    if(dest===heights[index]&&(ms||!tween))return;
    dest=heights[index];
    if(ms<=0){z.set(dest);tween=null;revision++;return}
    // Continue from the last displayed geometry, even on a fast scrub or reversal.
    origin.set(z);tween={start:now,ms};
  }
  function advance(now){
    if(!tween)return false;
    const u=clamp((now-tween.start)/tween.ms,0,1);
    if(u===1){z.set(dest);tween=null}
    else{
      const t=u*u*(3-2*u);
      for(let i=0;i<N;i++)z[i]=origin[i]+(dest[i]-origin[i])*t
    }
    revision++;return !!tween
  }
  let cam,cw,ch,dirty=true;
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
  function setColors(t,sample,roads,storyStep=-1){
    for(let i=0;i<N;i++){
      const k=4*i, v=sample(i);
      let c=color(t,v,i,storyStep>=0);
      let road=roads&&D.water[i]<50?D.roads[i]/255:0;
      // Keep land classes distinct even under strong relief shading.
      let light=t==='groups'?1:v===255?.84:.89+.30*Math.min(1,dest[i]/14);
      if(storyStep===0)light=.64+.64*Math.min(1,dest[i]/11);
      if(storyStep===1)light=.7+dest[i]*.055;
      if(storyStep===2){
        const changed=v===3;
        c=changed?[255,164,54]:[54,43,86];
        light=changed?1.45:.48+dest[i]/20;
        road*=.55
      }
      rgba[k]=Math.min(255,c[0]*light+road*96);
      rgba[k+1]=Math.min(255,c[1]*light+road*85);
      rgba[k+2]=Math.min(255,c[2]*light+road*60);
      rgba[k+3]=D.water[i]>=50?255:0;
    }
    dirty=true;
  }
  function project(x,y,h=0){
    const m=cam, u=x-m.x,v=m.y-y,d=v*m.c-u*m.s,r=u*m.c+v*m.s;
    const f=m.scale*m.lens/(m.lens+d*m.ce-h*m.se);
    return [m.hx+r*f,m.hy-(d*m.se+h*m.ce)*f,f,d]
  }
  function ground(px,py,h=0){
    const m=cam,b=(m.hy-py)/m.scale;
    if(m.lens*m.se-b*m.ce<.01)return null;
    const d=(b*m.lens-h*(m.ce*m.lens+b*m.se))/(m.lens*m.se-b*m.ce);
    const r=(px-m.hx)/m.scale*(m.lens+d*m.ce-h*m.se)/m.lens;
    return [m.x+m.c*r-m.s*d,m.y-m.s*r-m.c*d]
  }
  function pick(px,py){
    if(!cam)return -1;
    const max=22.2*cam.gain, a=ground(px,py,max),b=ground(px,py);
    if(!a||!b)return -1;
    // Traverse the viewing ray from the tallest possible roof to ground.
    const dx=b[0]-a[0],dy=b[1]-a[1],sx=Math.sign(dx),sy=Math.sign(dy);
    let x=Math.floor(a[0]),y=Math.floor(a[1]),t=0;
    let tx=sx?(x+(sx>0?1:0)-a[0])/dx:Infinity,ty=sy?(y+(sy>0?1:0)-a[1])/dy:Infinity;
    for(let j=0;t<=1&&j<1800;j++){
      if(x>=0&&x<W&&y>=0&&y<H){
        const i=y*W+x;
        if(z[i]*cam.gain>=max*(1-Math.min(1,tx,ty))-1e-6)return i
      }
      if(tx<ty){t=tx;tx+=Math.abs(1/dx);x+=sx}
      else{t=ty;ty+=Math.abs(1/dy);y+=sy}
    }
    return -1
  }
  function gpu(){
    const vs=`#version 300 es
    precision highp float;
    layout(location=0) in vec3 vertex;
    layout(location=1) in float side;
    layout(location=2) in float elevation;
    layout(location=3) in vec4 shade;
    uniform vec4 center, basis, screen;
    uniform float gain, selected;
    uniform int stride;
    out vec3 uv;out vec2 xy;out vec4 tone;out float fog;
    flat out float face;
    void main(){
      int id=gl_InstanceID;
      int stepX=(450+stride-1)/stride;
      vec2 cell=vec2((id%stepX)*stride,(id/stepX)*stride);
      vec2 p=cell+vertex.xy*float(stride);
      vec2 delta=(p-center.xy)*vec2(1,-1);
      float r=dot(delta,basis.xy),d=dot(delta,vec2(-basis.y,basis.x));
      float z=vertex.z*elevation*gain;
      float D=center.w+d*basis.z-z*basis.w;
      vec2 q=vec2(r,d*basis.w+basis.z*z)*center.z;
      gl_Position=vec4((screen.xy*2.-1.)*D+q*center.w*2./screen.zw,(D-center.w)*.22,D);
      uv=vertex;xy=p;face=side;tone=shade;
      if(cell.y*450.+cell.x==selected)tone=vec4(1.,.995,.91,0.);
      fog=clamp(d/250.,0.,1.);
    }`;
    const fs=`#version 300 es
    precision highp float;
    in vec3 uv;in vec2 xy;in vec4 tone;in float fog;flat in float face;
    uniform float flatness;
    out vec4 frag;
    void main(){
      vec3 c=tone.rgb;
      if(face<.5){
        vec2 margins=min(uv.xy,1.-uv.xy);
        float edge=1.-smoothstep(0.,.056,min(margins.x,margins.y));
        c*=1.-edge*.19*(1.-flatness);
      }else{
        float facing=face<1.5?.84:.59;
        c*=mix(.18,facing,pow(uv.z,1.25));
        c+=vec3(.088,.036,.012)*smoothstep(.94,1.,uv.z);
      }
      if(tone.a>.5)c=vec3(.074,.245,.354)+.014*sin(xy.x*.7+xy.y*1.7);
      float edge=min(min(xy.x,450.-xy.x),min(xy.y,300.-xy.y));
      float a=mix(.42+.58*smoothstep(0.,18.,edge),1.,flatness);
      c=mix(c,vec3(.091,.068,.15),fog*.57*(1.-flatness));
      frag=vec4(c*a,a);
    }`;
    const prog=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(prog,shader)
    }
    gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
    const geom=[];
    function quad(a,b,c,d,f){for(const v of [a,b,c,a,c,d])geom.push(...v,f)}
    quad([0,0,1],[0,1,1],[1,1,1],[1,0,1],0);
    quad([0,1,0],[1,1,0],[1,1,1],[0,1,1],1);
    quad([1,0,0],[0,0,0],[0,0,1],[1,0,1],1);
    quad([0,0,0],[0,1,0],[0,1,1],[0,0,1],2);
    quad([1,1,0],[1,0,0],[1,0,1],[1,1,1],2);
    function buffer(data,dynamic=false){
      let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);
      gl.bufferData(gl.ARRAY_BUFFER,data,dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);return b
    }
    buffer(new Float32Array(geom));
    for(let a=0;a<4;a++){gl.enableVertexAttribArray(a);gl.vertexAttribDivisor(a,a<2?0:1)}
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);gl.vertexAttribPointer(1,1,gl.FLOAT,false,16,12);
    const arrays=[1,2].map(step=>{
      const data=new Float32Array(N/(step*step)),paint=new Uint8Array(data.length*4);
      return {data,paint,zbuf:buffer(data,true),pbuf:buffer(paint,true),stale:true,revision:-1}
    });
    const U={};
    for(const k of ['center','basis','screen','gain','flatness','selected','stride'])U[k]=gl.getUniformLocation(prog,k);
    return (sel,fast)=>{
      const m=cam,step=fast&&m.scale<8?2:1,arr=arrays[step-1];
      if(dirty)for(const b of arrays)b.stale=true;
      gl.bindBuffer(gl.ARRAY_BUFFER,arr.zbuf);
      if(arr.revision!==revision){
        if(step===2){
          for(let i=0;i<arr.data.length;i++)arr.data[i]=z[Math.floor(i/225)*900+i%225*2]
        }
        gl.bufferSubData(gl.ARRAY_BUFFER,0,step===2?arr.data:z);
        arr.revision=revision
      }
      gl.vertexAttribPointer(2,1,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ARRAY_BUFFER,arr.pbuf);gl.vertexAttribPointer(3,4,gl.UNSIGNED_BYTE,true,0,0);
      if(arr.stale){
        if(step===2){
          for(let j=0;j<arr.data.length;j++){
            const k=4*(Math.floor(j/225)*900+j%225*2);
            for(let l=0;l<4;l++)arr.paint[j*4+l]=rgba[k+l]
          }
        }
        gl.bufferSubData(gl.ARRAY_BUFFER,0,step===2?arr.paint:rgba);arr.stale=false;
      }
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(U.center,m.x,m.y,m.scale,m.lens);
      gl.uniform4f(U.basis,m.c,m.s,m.ce,m.se);
      gl.uniform4f(U.screen,m.hx/cw,1-m.hy/ch,cw,ch);
      gl.uniform1f(U.gain,m.gain);gl.uniform1f(U.flatness,m.flat?1:0);
      gl.uniform1f(U.selected,sel);gl.uniform1i(U.stride,step);
      gl.drawArraysInstanced(gl.TRIANGLES,0,m.gain===0?6:30,arr.data.length);
    }
  }
  function fallback(){
    const ctx=canvas.getContext('2d');
    // Painter's order follows the camera for all four quadrants.
    return (selected,fast)=>{
      const im=ctx.createImageData(canvas.width,canvas.height),dst=im.data,dpi=canvas.width/cw;
      const step=fast&&cam.scale<8?2:1;
      for(let r=0;r<H;r+=step)for(let l=0;l<W;l+=step){
        const x=cam.s<0?W-l-step:l,y=cam.c>0?r:H-r-step,i=y*W+x,h=z[i]*cam.gain;
        const p=project(x+step/2,y+step/2,h),px=p[0]*dpi,py=p[1]*dpi,w=p[2]*dpi*step*.61;
        if(px<-w||px>=im.width+w||py-w>im.height)continue;
        const x1=Math.max(0,Math.floor(px-w)),x2=Math.min(im.width,Math.ceil(px+w));
        const mid=py+w*cam.se,bottom=Math.min(im.height,Math.ceil(project(x+step/2,y+step/2)[1]*dpi+w*cam.se));
        for(let yy=Math.max(0,Math.floor(py-w*cam.se));yy<bottom;yy++){
          const shade=yy<mid?1:.2+.61*(bottom-yy)/(bottom-mid+1);
          for(let xx=x1;xx<x2;xx++){
            let k=(yy*im.width+xx)*4;
            for(let b=0;b<3;b++)dst[k+b]=(i===selected?255:rgba[i*4+b])*shade;
            dst[k+3]=255
          }
        }
      }
      ctx.putImageData(im,0,0);
    }
  }
  let render=gl?gpu():fallback();
  function draw(v,sel,fast){
    cw=canvas.clientWidth;ch=canvas.clientHeight;if(!cw||!ch)return;
    const dpi=Math.min(devicePixelRatio,gl?1.65:1.1);
    if(canvas.width!==Math.round(cw*dpi)||canvas.height!==Math.round(ch*dpi)){
      canvas.width=Math.round(cw*dpi);canvas.height=Math.round(ch*dpi)
    }
    cam={...v,c:Math.cos(v.yaw),s:Math.sin(v.yaw),ce:Math.cos(v.tilt),se:Math.sin(v.tilt),lens:v.flat?50000:560};
    render(sel,fast);dirty=false
  }
  return {draw,setColors,setHeightYear,advance,project,ground,pick,height:i=>z[i],top:i=>project(i%W+.5,Math.floor(i/W)+.5,z[i]*cam.gain)}
}
