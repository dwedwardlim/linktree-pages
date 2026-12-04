"use strict";
const pick = list => list[Math.floor(Math.random()*list.length)];
const colors = ["#ff653b","#d5fa47","#ff5ea1","#44e2db"];
const names = ["DRUMS","BASS","GUITAR","KEYS"];
const players = names.map((name,i)=>{
  const el = document.createElement("div");
  el.className="player";
  el.style.setProperty("--ink",colors[i]);
  el.innerHTML='<div class="art"></div><span class="label">'+name+'</span>';
  band.append(el);
  const lane=document.createElement("div");
  lane.className="lane";
  lane.style.setProperty("--ink",colors[i]);
  roll.insertBefore(lane,cursor);
  return {el,lane};
});
const progressions=[[0,8,5,10],[0,0,8,10],[0,5,3,10],[0,10,8,5]];
const third = degree => [0,5].includes(degree)?3:4;
const patterns=[
  [[0,7,10],[0,6,8],[0,8,11],[0,3,10]],
  [[0,3,7,12,14],[0,5,9,14],[0,3,6,10,13]],
  [[2,6,11,14],[1,5,10],[3,7,12],[2,5,8,14]],
  [[0,10],[2,12],[1,8]]
];
function improvise(role,key){
  const path=pick(progressions), rhythm=pick(patterns[role]);
  const shift=role<2?0:pick([-2,0,2,3]);
  const motif=rhythm.map(()=>pick([0,1,2,3]));
  const bars=path.map(degree=>{
    const root=key+degree+shift;
    const tones=[0,third(degree),7,12];
    const events=[];
    function add(x,p,length,v){
      events.push({x,p,length,v:v*(.88+.12*Math.random())});
    }
    rhythm.forEach((x,j)=>{
      if(role===0) add(x,0,1,.95);
      if(role===1) add(x,root+(j?pick([0,0,7,12]):0),j?1.6:2.7,j?.8:1);
      if(role===2) add(x,root+24+tones[motif[j]],pick([1,2,2.6]),.85);
      if(role===3){
        add(x,root+12+third(degree),j?3:5,.7);
        add(x,root+19,j?3:5,.65);
      }
    });
    if(!role){
      [4,12].forEach(x=>add(x,1,1,1));
      for(let x=0;x<16;x+=2) add(x,2,.65,x%4?.55:.8);
    }
    return events;
  });
  return {role,bars,key,offset:[0,1.25,.65,1.75][role]*(.7+.5*Math.random())};
}
// Each player proposes edits from the same previous score.
function respond(agent,after){
  const {role,key}=agent;
  const peers=after.agents;
  const bars=agent.bars.map(events=>events.map(n=>({...n,changed:false})));
  const moves=[];
  bars.forEach((notes,b)=>{
    const [drums,bass,guitar,keys]=peers.map(a=>a.bars[b]);
    const root=bass[0].p;
    const chord=[0,third(root-key),7];
    const kicks=drums.filter(n=>!n.p);
    function propose(group,field,value,weight){
      if(group[0][field]!==value) moves.push({group,field,value,weight:weight+Math.random()*.6,b});
    }
    if(role<2){
      // The drummer follows the early bass accent, the bassist the later kick.
      if(!role && bass[1].x<kicks[2].x) propose([notes[1]],"x",bass[1].x,2);
      if(role===1){
        const target=kicks[2].x;
        const nearest=notes.slice(2).sort((a,d)=>Math.abs(a.x-target)-Math.abs(d.x-target))[0];
        propose([nearest],"x",target,2);
      }
    } else {
      const other=role===2?keys:guitar;
      for(const n of notes){
        const valid=p=>chord.includes((p-root+48)%12);
        if(valid(n.p)) continue;
        const options=Array.from({length:15},(_,i)=>n.p+i-7).filter(p=>
          valid(p)&&!notes.some(m=>m!==n&&m.x===n.x&&m.p===p));
        const cost=p=>Math.abs(n.p-p)+other.filter(m=>Math.abs(m.x-n.x)<3&&m.p===p).length*2;
        options.sort((a,d)=>cost(a)-cost(d));
        propose([n],"p",options[0],n.x<6?3:2);
      }
      if(role===3){
        const choices=[8,10,12,14].filter(x=>!guitar.some(n=>n.x===x));
        if(guitar.some(n=>n.x===notes[2].x)&&choices.length)
          propose(notes.slice(2),"x",pick(choices),1);
      }
    }
  });
  moves.sort((a,b)=>b.weight-a.weight);
  const used=new Set();
  for(const move of moves){
    if(used.has(move.b)) continue;
    for(const n of move.group){ n[move.field]=move.value; n.changed=true; }
    used.add(move.b);
    if(used.size===2) break;
  }
  // Keep the established groove alive with occasional variations.
  if(!moves.length && Math.random()<.55){
    const b=pick([0,1,2,3]), notes=bars[b];
    const n=pick(role===1?notes.slice(1):notes);
    if(role===1||role===2){
      const root=peers[1].bars[b][0].p;
      const pitches=[0,third(root-key),7,12].map(t=>root+t+(role===2?24:0));
      n.p=pick(pitches.filter(p=>p!==n.p));
    } else n.v=n.v>.65?.5:.85;
    n.changed=true;
  }
  const leader=peers[role===2?1:0].offset;
  return {...agent,bars,settled:!moves.length,offset:agent.offset*.52+leader*.48};
}
let bpm, unit, current, audio, bus, noise, frame, running=false;
function score(agents,round,start){
  const events=[];
  agents.forEach(({role,bars,offset})=>bars.forEach((notes,b)=>{
    for(const n of notes) events.push({...n,role,step:(16*b+n.x+offset)%64});
  }));
  return {agents,round,start,events:events.sort((a,b)=>a.step-b.step),seen:0};
}
function display(s){
  info.textContent=bpm+" BPM  ·  4/4  ·  LOOP "+String(s.round).padStart(2,"0");
  phase.textContent=!running?"합주 대기":s.round===1?"각자의 첫 리프":
    s.agents.every(a=>a.settled&&a.offset<.15)?"그루브를 타는 중":"서로 맞춰가는 중";
  players.forEach(({lane})=>lane.replaceChildren());
  for(const n of s.events){
    const el=document.createElement("div");
    el.className="note"+(n.changed?" changed":"");
    const low=[0,31,53,41][n.role];
    const height=n.role?(n.p-low)/32:n.p/2;
    el.style.left=n.step/64*100+"%";
    el.style.width=Math.min(n.length,64-n.step)/64*100+"%";
    el.style.bottom=10+Math.min(1,Math.max(0,height))*72+"%";
    el.style.opacity=.45+.55*n.v;
    players[n.role].lane.append(el);
  }
}

function setupAudio(){
  audio=new AudioContext();
  const limit=audio.createDynamicsCompressor();
  limit.connect(audio.destination);
  bus=audio.createGain();
  bus.connect(limit);
  noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
  const samples=noise.getChannelData(0);
  for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
}
function sound(n,t){
  const duration=n.length*unit;
  const f=440*2**((n.p-69)/12);
  function voice(type,hz,level,decay,slide,delay=0){
    const start=t+delay, end=start+decay;
    const gain=audio.createGain();
    gain.connect(bus);
    gain.gain.setValueAtTime(0,start);
    gain.gain.linearRampToValueAtTime(level*n.v,start+(n.role===3?.025:.004));
    gain.gain.exponentialRampToValueAtTime(level*n.v*.09,end);
    gain.gain.linearRampToValueAtTime(0,end+.045);
    let src;
    if(type==="noise"){
      src=audio.createBufferSource();
      src.buffer=noise;
      const filter=audio.createBiquadFilter();
      filter.type="highpass";
      filter.frequency.value=hz;
      src.connect(filter).connect(gain);
    }else{
      src=audio.createOscillator();
      src.type=type;
      src.frequency.setValueAtTime(hz,start);
      if(slide) src.frequency.exponentialRampToValueAtTime(slide,start+.095);
      src.connect(gain);
    }
    src.start(start);
    src.stop(end+.05);
  }
  if(n.role===0){
    if(n.p===0) voice("sine",155,.48,.32,48);
    if(n.p===1){
      voice("noise",1350,.19,.19);
      voice("triangle",205,.15,.13,145);
    }
    if(n.p===2) voice("noise",7400,.09,n.x===14?.19:.055);
  }else if(n.role===1){
    voice("triangle",f,.24,duration*1.25);
    voice("sine",2*f,.075,duration);
  }else if(n.role===2){
    voice("triangle",f,.105,duration);
    voice("sine",f*2.008,.05,duration*.7);
    voice("sine",f*5,.035,.045);
    voice("triangle",f,.025,duration,0,unit*3);
  }else{
    voice("sine",f,.107,duration*1.45);
    voice("triangle",f*.996,.043,duration);
    voice("sine",f*4,.025,.2);
  }
}
let next;
function tick(){
  const now=audio.currentTime;
  const end=current.start+64*unit;
  if(!next && now+.3>=end){
    next=score(current.agents.map(a=>respond(a,current)),current.round+1,Math.max(end,now+.015));
    next.scheduled=0;
  }
  for(const s of [current,next]){
    if(!s) continue;
    while(s.scheduled<s.events.length){
      const n=s.events[s.scheduled], t=s.start+n.step*unit;
      if(t>now+.22) break;
      if(t>=now-.04) sound(n,Math.max(t,now));
      s.scheduled++;
    }
  }
  if(next && now>=next.start){
    current=next;
    next=null;
    display(current);
  }
  const step=(now-current.start)/unit;
  cursor.style.left=Math.min(100,Math.max(0,step/64*100))+"%";
  while(current.seen<current.events.length && current.events[current.seen].step<=step){
    const n=current.events[current.seen++];
    const player=players[n.role];
    player.hit=now;
    if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
      player.motion?.cancel();
      const distance=n.role===0&&n.p===2?3:10;
      player.motion=player.el.firstChild.animate([
        {transform:"translateY(-"+distance+"px)",filter:"brightness(1.28)"},
        {transform:"none",filter:"none"}
      ],{duration:220,easing:"ease-out"});
    }
  }
  players.forEach(p=>p.el.classList.toggle("hit",now-p.hit<.12));
  frame=requestAnimationFrame(tick);
}
function reset(){
  bpm=pick([108,116,120,124,132]);
  unit=15/bpm;
  const key=pick([33,35,36,38,40]);
  current=score(names.map((_,i)=>improvise(i,key)),1,null);
  current.scheduled=0;
  next=null;
  cursor.style.left="0";
  players.forEach(p=>{p.hit=-1;p.el.classList.remove("hit")});
  display(current);
}
async function toggle(freshStart=false){
  if(play.disabled) return;
  play.disabled=fresh.disabled=true;
  cancelAnimationFrame(frame);
  try{
    if(freshStart){
      if(audio){bus.disconnect();audio.close();audio=null}
      reset();
    }
    if(running&&!freshStart){
      await audio.suspend();
      running=false;
      play.textContent="▶ 재생";
      phase.textContent="일시정지";
    }else{
      if(!audio) setupAudio();
      await audio.resume();
      running=true;
      current.start??=audio.currentTime+.06;
      play.textContent="Ⅱ 일시정지";
      display(current);
      tick();
    }
  }catch(error){
    running=false;
    play.textContent="▶ 재생";
    phase.textContent="새 합주를 눌러 다시 시작해 주세요.";
    console.error(error);
  }finally{
    play.disabled=fresh.disabled=false;
  }
  if(document.hidden&&running) toggle();
}
play.onclick=()=>toggle();
fresh.onclick=()=>toggle(true);
document.addEventListener("visibilitychange",()=>{if(document.hidden&&running) toggle()});
reset();
