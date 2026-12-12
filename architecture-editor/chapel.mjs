import * as THREE from './vendor/three.module.min.js';
import { finishAppearance } from './finishes.mjs';
import { describeSurface } from './pbr.mjs';

// A single repeating 1.8 × 0.9 m shutter panel. Tie holes are recessed in the bump map.
let panel;
function formwork() {
  if (panel) return panel.clone();
  const canvas=document.createElement('canvas');
  canvas.width=1024;
  canvas.height=512;
  const ctx=canvas.getContext('2d');
  let seed=71;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  ctx.fillStyle='#d4d4d4';
  ctx.fillRect(0,0,1024,512);
  for (const size of [64,16,4,1]) {
    for (let y=0;y<512;y+=size) for (let x=0;x<1024;x+=size) {
      ctx.fillStyle=rand()>.5?'#fff':'#171717';
      ctx.globalAlpha=rand()*(size===1 ? .17 : .055);
      ctx.fillRect(x,y,size,size);
    }
  }
  ctx.globalAlpha=1;
  ctx.strokeStyle='#555';
  ctx.lineWidth=3;
  ctx.strokeRect(0,0,1024,512);
  ctx.strokeStyle='#ededed';
  ctx.lineWidth=1;
  ctx.strokeRect(2,2,1020,508);
  for (const x of [128,384,640,896]) for (const y of [128,384]) {
    const rim=ctx.createRadialGradient(x,y-2,3,x,y,13);
    for (const [k,c] of [[0,'#505050'],[.65,'#737373'],[.75,'#eee'],[1,'#c5c5c5']]) rim.addColorStop(k,c);
    ctx.fillStyle=rim;
    ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.fill();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.anisotropy=8;
  panel=map;
  return map.clone();
}

export function chapelLayout(state) {
  const {length,width,height,entryAngle,rows}=state;
  const rise=.98;
  const start=-length*.155, end=length*.285;
  const angle=entryAngle*Math.PI/180;
  const pierce=Math.min(-length*.028,(width-.72)/Math.tan(angle)-length/2);
  const rear=width/2-(pierce+length/2)*Math.tan(angle);
  return {rise,top:height+rise,step:(end-start)/rows,start,end,angle,pierce,rear};
}

export function makeChapel(state) {
  const house=new THREE.Group();
  const {length,width,rows,slit,height}=state;
  const {rise,top,step,start,end,angle,pierce,rear}=chapelLayout(state);
  const X=length/2,Z=width/2,t=.22;
  const crossY=top*.625;
  const transient=house.userData.transient=[];
  const material=(color,params={})=>{
    const mat=new THREE.MeshStandardMaterial({color,...params});
    transient.push(mat);
    return mat;
  };
  function finish(id,floor=false) {
    const look=finishAppearance(id);
    const mat=material(look.palette[0],{roughness:look.roughness,metalness:look.metalness});
    mat.userData.drawingColor=look.palette[0];
    if (look.style==='concrete') {
      mat.map=mat.bumpMap=formwork();
      mat.bumpScale=.022;
      mat.map.repeat.set(1/1.8,1/.9);
      mat.map.offset.set(.5,.03);
    } else {
      describeSurface(mat,id,look,1,1,floor);
      if (id==='custom:짙은 목재') mat.userData.pbr.tint='#604635';
      if (id==='custom:검게 물들인 목재') mat.userData.pbr.tint='#564943';
    }
    return mat;
  }
  const wall=finish(state.wallMaterial);
  // Approximate skylight reflected along the aperture reveals. The actual sun patch
  // is cast by the directional light through the four separate solids below.
  const spill=house.userData.spill={value:0};
  wall.onBeforeCompile=shader=>{
    shader.uniforms.spill=spill;
    shader.vertexShader='varying vec3 chapelPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nchapelPosition=(modelMatrix*vec4(position,1.0)).xyz;');
    shader.fragmentShader='varying vec3 chapelPosition; uniform float spill;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        vec3 delta = chapelPosition - vec3(${X.toFixed(4)},${crossY.toFixed(4)},0.0);
        float edge = max(0.,min(abs(delta.z),abs(delta.y))-${(slit/2).toFixed(4)});
        float dist = length(vec2(edge,delta.x));
        totalEmissiveRadiance += vec3(1.,.94,.81)*spill*(.19*exp(-dist*10.)+.045*exp(-dist*2.6));
      `);
  };
  wall.customProgramCacheKey=()=>[X,crossY,slit].join('/');
  const wood=finish(state.pewMaterial);
  const floor=finish(state.floorMaterial,true);
  const cement=state.wallMaterial==='concrete'?wall:finish('concrete');
  const steel=material('#282523',{metalness:.45,roughness:.44});
  const stone=material('#898880');
  const glass=material('#dfe7ef',{transparent:true,opacity:.22,depthWrite:false});
  glass.userData.glass=true;
  const light=material('#fffff4',{emissive:'#fff9ed',emissiveIntensity:3});
  light.userData.glass=true;
  house.userData.aperture=light;
  // Per-face UVs in metres keep shuttering and wood grain at a fixed scale after edits.
  function block(mat,x,y,z,w,h,d,fields=[],rot=0) {
    const geo=new THREE.BoxGeometry(w,h,d);
    const {position:p,normal:n,uv}=geo.attributes;
    for(let i=0;i<p.count;i++){
      const u=n.getX(i)?p.getZ(i)+z:p.getX(i)+x;
      const v=n.getY(i)?p.getZ(i)+z:p.getY(i)+y;
      uv.setXY(i,u,v);
    }
    const piece=new THREE.Mesh(geo,mat);
    piece.position.set(x,y,z);
    piece.rotation.y=rot;
    piece.userData={ownedGeometry:true,fields};
    piece.castShadow=mat!==glass && mat!==light;
    piece.receiveShadow=mat!==light;
    house.add(piece);
    return piece;
  }
  const walls=['wallMaterial','height','width','length'];
  const wallPart=(x,z,w,d,h=top,b=0)=>block(wall,x,b+h/2,z,w,h,d,walls);
  const elevated=rise+.12, ceiling=top+.12;
  block(stone,0,.05,0,length+2*t,.1,width+2*t);
  const level=(a,b,y)=>block(floor,(a+b)/2,y/2,0,b-a,y,width,['floorMaterial','rows']);
  level(-X,start,elevated);
  level(end,X,.12);
  // The chancel wall consists of four separate solids. Glass never casts a shadow.
  const half=(width-slit)/2;
  for(const side of [-1,1]) {
    const z=side*(slit+half)/2;
    for(const [lo,hi] of [[0,crossY-slit/2],[crossY+slit/2,ceiling]]) {
      block(wall,X+t/2,(lo+hi)/2,z,t,hi-lo,half,[...walls,'slit']);
    }
    block(light,X+.11,crossY,z,.012,slit,half);
  }
  block(light,X+.11,ceiling/2,0,.012,ceiling,slit);
  wallPart(0,-Z-t/2,length+2*t,t,ceiling);
  const gap=Math.min(1.24,(pierce+X)*.14);
  const door=-X+1.75;
  const side=(a,b)=>wallPart((a+b)/2,Z+t/2,b-a,t,ceiling);
  side(-X-t,door-.7);
  side(door+.7,pierce-gap);
  side(pierce+gap,X+t);
  wallPart(door,Z+t/2,1.4,t,ceiling-elevated-2.36,elevated+2.36);
  block(steel,door,elevated+1.18,Z+.09,1.4,2.36,.07);
  block(glass,pierce,ceiling/2,Z+.1,2*gap,ceiling,.024);
  for (const x of [pierce-gap,pierce,pierce+gap]) block(steel,x,ceiling/2,Z+.09,.045,ceiling,.07);
  const slot=Math.min(.42,Z-Math.abs(rear)-.07);
  for (const [a,b] of [[-Z,rear-slot],[rear+slot,Z]]) wallPart(-X-t/2,(a+b)/2,t,b-a,ceiling);
  block(glass,-X-.08,ceiling/2,rear,.02,ceiling,2*slot);
  const portal=Math.min(5.35,height-.36);
  const cut=-X+2.1;
  const dx=.8*Math.cos(angle);
  function partition(a,b,low=0) {
    const x=(a+b)/2, high=ceiling-.17;
    block(wall,x,(low+high)/2,Z+(x-pierce)*Math.tan(angle),(b-a)/Math.cos(angle),high-low,.19,
      ['wallMaterial','entryAngle'],-angle);
  }
  partition(-X-1.25,cut-dx);
  partition(cut-dx,cut+dx,elevated+portal);
  partition(cut+dx,pierce+2.5);
  for(let i=0;i<6;i++){
    const h=elevated*(i+1)/6;
    block(cement,door,h/2,Z+.4+(5-i)*.34,1.9,h,.345);
  }
  const slab=block(cement,0,ceiling+.12,0,length+2*t,.24,width+2*t,['height','length','width']);
  slab.userData.roof=true;
  // Split pews leave a central aisle. Shorten the entry side to clear the oblique wall.
  for (let i=0;i<rows;i++) {
    const a=start+i*step,y=.12+rise*(rows-i)/rows;
    level(a,a+step,y);
    const x=a+step*.49;
    for(const sign of [-1,1]){
      const outer=Z-.19-(sign>0?Math.max(0,(pierce-x+.36)*Math.tan(angle)+.12):0);
      const span=outer-.58;
      if (span<.45) continue;
      const z=sign*(outer+.58)/2;
      const plank=(u,v,w,h,d,off=0,mat=wood)=>block(mat,x+u,y+v,z+off,w,h,d,['pewMaterial','rows']);
      plank(0,.425,.41,.055,span);
      const back=plank(-.221,.66,.046,.43,span);
      back.rotation.z=.09;
      plank(-.244,.885,.071,.035,span+.018);
      for(const offset of [-span*.41,span*.41]){
        plank(0,.198,.335,.396,.05,offset);
        plank(-.2,.585,.056,.52,.046,offset,steel);
      }
    }
  }
  block(wood,X-1.7,.95,0,.66,.065,1.73);
  for(const z of [-.69,.69]) block(wood,X-1.7,.52,z,.48,.8,.07);
  block(wood,X-2.25,.72,-Z*.64,.53,1.2,.6);
  block(wood,X-2.25,1.36,-Z*.64,.61,.065,.68).rotation.z=.14;
  house.userData.interiorLights=[
    {at:[X-2,ceiling-.7,0],toward:[X-1.6,.1,0],color:'#ffe3bc',power:100,shadow:true},
    {at:[0,ceiling-1,0],color:'#ffcd91',power:28},
    {at:[-X+2,ceiling-1,1],color:'#ffce93',power:18}
  ];
  const bounce=new THREE.PointLight('#fff1e1',9,length,.95);
  bounce.position.set(-length*.14,top*.7,0);
  house.add(bounce);
  house.userData.bounce=bounce;
  return house;
}
