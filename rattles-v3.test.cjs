const fs=require('node:fs'), assert=require('node:assert/strict')
const html=fs.readFileSync(__dirname+'/The-Rattles-v3.html','utf8')
const core=html.split('<script type="module">')[1].split('const $=')[0]
const {listen,harmony,createPlayers,Ensemble,decideHit,chord,rhythmTests}= Function(core+';return {listen,harmony,createPlayers,Ensemble,decideHit,chord,rhythmTests}')()
const event=(id,at,pitches=[],hold=.5)=>({id,at,pitches,hold,accent:1,kick:id===2})
const C=chord(9,3)
const guess=hold=>harmony(listen([event(1,0,[60,64,67]),event(0,.1,[33],hold)],3,.4,2),C,.6).best.label
assert.equal(guess(.5),'Am7')
const hit=(id,step,time,events)=>decideHit({...createPlayers()[id],bar:2},{steps:Array(16),chord:C},step,events,time,.15).notes
const kicks=[event(2,.9),event(2,3.3)]
assert.equal(hit(0,6,5.7,kicks).length,1)
assert.equal(hit(0,6,8.1,kicks).length,0)
assert.equal(hit(0,6,5.7,[event(2,5.7)]).length,0)
assert.equal(hit(3,3,1,[event(1,.8,[60,64,67])]).length,1)
assert.equal(hit(3,3,1,[]).length,0)
assert(!hit(1,0,1,[event(0,.8,[36])]).some(n=>n%12===0))
assert(hit(2,3,1,[event(0,.8,[36])]).includes('K'))
assert(rhythmTests().every(t=>t.pass))
for(let i=0;i<24;i++){
 const e=new Ensemble(createPlayers());e.start(1)
 const muted=i===0?[true,true,true,true]:[]
 let n=0
 while(!e.finished){
  const x=e.advance([.75,1,1.35][i%3],muted)
  assert(++n<3000 && Number.isFinite(x.at))
  if(x.notes && x.id!==2)assert(x.notes.every(Number.isFinite))
 }
 assert.equal(new Set(e.history.map(x=>x.id)).size,i?4:0)
}
console.log(guess(.02),guess(.5),'passed')
assert.equal(guess(.02),'Cmaj7')
