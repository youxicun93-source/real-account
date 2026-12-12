'use strict';
// Run with Node 20+. Load the shipping modules; replace only browser/timing and save I/O.
const assert=require('node:assert/strict');
global.window=global;
global.document={hidden:false};
let pending;
global.setTimeout=fn=>pending=fn;
global.clearTimeout=()=>pending=undefined;
for(const name of ['core','gear','growth','battle','missions'])require('../v2/'+name+'.js');
const {battle,gear,growth,missions}=RA.modules;
Object.assign(RA,{route:'battle',modalOpen:()=>false,modal(){},close(){},toast(){},change:fn=>fn(RA.s),
 confirm:(title,text,fn)=>fn(RA.s),go:route=>RA.route=route,pay:(s,{ap})=>{assert(s.ap>=ap);s.ap-=ap},award:(s,{gold})=>s.gold+=gold||0});
if(!globalThis.crypto?.randomUUID)globalThis.crypto={randomUUID:(()=>{let i=0;return ()=>String(++i)})()};
let seed;
function seeded(){
 seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
 return (seed>>>0)/4294967296;
}
Math.random=seeded;
function initial(){
 return {battle:battle.init(),gear:gear.init(),growth:growth.init(),prefs:{},xp:0,ap:500,gold:0};
}
// Hours of study, equipment Lv, skill Lv, LR count. Use an empty sub line.
const profiles=[
 [0,1,1,0],[10,3,2,0],[20,5,3,0],[40,5,4,0],[80,7,7,0],
 [100,8,7,0],[120,9,8,0],[160,10,10,2],[200,12,10,6]
];
const progression=[0,0,0,0,0,1,2,3,4,5,6,6,7,8,8];
const parents=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
function profile(stage,job,team){
 const s=initial(),g=s.growth,w=s.gear;
 const [hours,lv,sl,lr]=profiles[stage];
 g.job=job;
 s.xp=150*hours;
 const level=RA.level(s),points=level-1+3*Math.floor(level/10);
 g.tree=[0,1,2].map(i=>Math.floor((points+2-i)/3));
 if(job>=4){
  const [a,b]=parents[job-4];
  g.jxp[a]=g.jxp[b]=800;g.inherit=a;
  growth.unlock(s,job);
  g.jxp[job]=Math.min(1800,hours*70-1600);
 }else g.jxp[job]=Math.min(800,hours*70);
 for(const f of g.fields.slice(0,team)){
  f.minutes=60*Math.max(10,Math.floor(hours/4));g.main.push(f.id);
 }
 if(stage){
  // 4 swords / 3 hammers / 3 bows; one of each accessory type.
  const kinds=[0,1,2,0,1,2,0,1,2,0,11,12,13];
  const n=stage===1?6:stage===2?10:13;
  w.presets[0].fill(null);
  kinds.slice(0,n).forEach((kind,i)=>{
   const rank=i<lr?3:stage<=2?1:2;
   const m=gear.masters.find(m=>m.kind===kind&&m.rank===rank);
   const id='slot'+i;
   w.presets[0][i]=id;
   if(!w.seen.includes(m.index))w.seen.push(m.index);
   w.bag.push({id,m:m.index,lv,sl:m.spec.map(()=>sl),star:Math.ceil(lv/5)-1,src:'比較用',lock:true});
  });
 }
 assert(gear.valid(w)&&growth.valid(g));
 return s;
}
function fight(s,id,verify=false){
 RA.s=s;
 s.battle=battle.init();s.ap=500;
 battle.act(s,'start',String(id));
 battle.act(s,'auto');
 for(let t=0;s.battle.current;t++){
  assert(t<40);
  if(verify)assert(battle.valid(JSON.parse(JSON.stringify(s.battle))));
  battle.afterRender(s);
  pending();
 }
 return s.battle.result;
}
function measure(id,n,team){
 const stage=progression[id],start=stage>=3?4:0,end=stage>=3?10:4;
 const jobs=[];
 for(let job=start;job<end;job++){
  const s=profile(stage,job,team),size=s.gear.bag.length;let won=0;
  seed=0xbadfa11+1009*id+37*job;
  for(let k=0;k<n;k++){
   const b=fight(s,id,k===0);
   won+=Number(b.status==='win');
   if(k===0)assert(battle.valid(s.battle));
   s.gear.bag.length=size;
  }
  jobs.push(won/n*100);
 }
 return {rate:jobs.reduce((a,b)=>a+b,0)/jobs.length,jobs};
}

// Deterministic boundary tests for the real drop branches, including the separate UR slot.
function draw(values,fn){
 const prev=Math.random;
 Math.random=()=>values.shift()??.7;
 try{return fn()}finally{Math.random=prev}
}
function skip(s,id,qty=1){
 s.battle.wins[id]=1;s.battle.best[id]=1;
 battle.act(s,'skip',id+'-'+qty);
 return s.battle.result.pack;
}
const urCount=q=>q.loot.filter(o=>o.rarity==='UR').length;
function odds(){
 // One draw to generate battle ID; ordinary fights also draw for the encounter before ID.
 for(const [id,p] of [[4,.001],[12,.004]]){
  for(const hit of [true,false]){
   const pack=draw([.7,p-(hit?1e-8:0),.7],()=>skip(initial(),id));
   assert.equal(urCount(pack),+hit);
   assert.equal(pack.loot.length,hit?2:1);
  }
 }
 for(const [rare,roll,hit] of [[.01,0,0],[.00999,.005,0],[.00999,.00499,1]]){
  const pack=draw([rare,.7,roll],()=>skip(initial(),0));
  assert.equal(urCount(pack),hit);
 }
 // No UR even on the lowest possible roll on high. Same-tier weekly caps shared across bosses.
 const s=initial();
 assert.equal(urCount(draw([.7,0,0],()=>skip(s,8))),0);
 assert.equal(skip(s,4,5).rolls,1);
 assert.equal(skip(s,5).rolls,0);
 assert.equal(skip(s,12).rolls,1);
 assert.equal(skip(s,13,5).rolls,2);
 assert.equal(skip(s,14).rolls,0);
 assert(battle.valid(s.battle));
 const saved=Date.now;
 try{
  let now=Date.parse('2026-12-14T04:59:59+09:00');Date.now=()=>now;
  const z=initial();
  assert.equal(RA.week(),'2026-12-07');
  assert.equal(skip(z,12,5).rolls,3);
  now+=1000;
  assert.equal(RA.week(),'2026-12-14');
  assert.equal(skip(z,12,5).rolls,3);
 }finally{Date.now=saved}
 // Defeat and retreat never exhaust a bonus roll.
 const a=initial();
 assert.equal(fight(a,14).status,'loss');
 assert.equal(skip(a,12,5).rolls,3);
 RA.s=a;
 battle.act(a,'start','4');
 const key=()=>a.battle.current.uid+'-'+a.battle.current.turn;
 const old=key();
 assert.throws(()=>battle.act(a,'turn',old+'_ult'));
 battle.act(a,'turn',old+'_guard');
 battle.act(a,'turn',old+'_attack');
 assert.equal(a.battle.current.turn,2);
 battle.act(a,'retreat',key());
 assert.equal(a.battle.result.status,'retreat');
 assert.equal(skip(a,4).rolls,1);
 for(const [roll,hit] of [[.0005,false],[.000499,true]]){
  const d=initial();d.missions=missions.init();
  d.missions.days[RA.day()]={rest:false,tasks:[{xp:30},{xp:30}],logs:[],chest:false};
  draw([roll],()=>missions.act(d,'daily',RA.day()));
  assert.equal(gear.masters[d.gear.bag.at(-1).m].rank===4,hit);
  assert.throws(()=>missions.act(d,'daily',RA.day()));
 }
}
function year(weeks,normal=720,semi=48){
 const inputs=[[240,.0005],[normal,.01*.005],[semi,.001],[weeks*3,.004]];
 const mu=inputs.reduce((a,[n,p])=>a+n*p,0);
 const zero=inputs.reduce((a,[n,p])=>a*(1-p)**n,1);
 const one=zero*inputs.reduce((a,[n,p])=>a+n*p/(1-p),0);
 console.log('UR 最高難度'+weeks+'週 / 期待個数 '+mu.toFixed(3)+' / 1個以上 '+(100*(1-zero)).toFixed(2)+'% / 2個以上 '+(100*(1-zero-one)).toFixed(2)+'%');
}
const n=400,ids=battle.bosses.map(x=>x.id);
const format=x=>x.toFixed(1);
let rounds=0;
for(const id of ids){
 const e=battle.bosses[id],stage=progression[id],r=[0,1,2,3].map(q=>measure(id,n,q));
 const z=profile(stage,stage>=3?4:0,0);
 rounds+=n*4*r[0].jobs.length;
 assert.equal(r.findIndex(x=>x.rate>=60),e.need,e.name+' 推奨人数を再検討');
 if(id===0)assert.equal(r[0].rate,100);
 console.log([id,e.name,e.hp,'Lv'+RA.level(z),...r.map(x=>format(x.rate)),e.need,r[e.need].jobs.map(format).join(',')].join(' | '));
}
console.log(rounds+'戦');
odds();
for(const w of [0,16,48])year(w);
year(52,1000,52);
// Compare survival damage under identical gear. High enemy HP keeps overkill from censoring the result.
function classIndex(){
 const dmg=[];
 for(let j=0;j<10;j++){
  const s=profile(8,j,3);
  s.growth.inherit=-1;
  let total=0;
  for(const id of [12,13,14]){
   const e=battle.bosses[id],hp=e.hp;
   seed=0xc12430+1009*id+j;
   try{
    e.hp=1e6;
    for(let k=0;k<n;k++)total+=e.hp-fight(s,id).health;
   }finally{e.hp=hp}
  }
  dmg.push(total/(3*n));
 }
 const mean=arr=>arr.reduce((a,b)=>a+b,0)/arr.length;
 const scale=10/mean(dmg.slice(0,4));
 console.log('ジョブ比較 '+(30*n)+'戦',dmg.map(x=>format(x*scale)).join(', '));
 const score=mean(dmg.slice(4))*scale;
 console.log('上位平均 '+format(score));
 assert(score>=18&&score<=22);
}
classIndex();

// All six trials, failure + free reattempt + persisted result.
const prompts=[['guard','attack'],['skill','ult'],['skill','attack'],['skill'],['skill'],['skill']];
for(let j=4;j<10;j++){
 const s=initial();
 s.growth.jxp.fill(800,0,4);
 function command(k){
  const x=s.battle.current;
  battle.act(s,'turn',x.uid+'-'+x.turn+'_'+k);
  assert(battle.valid(JSON.parse(JSON.stringify(s.battle))));
 }
 battle.trial(s,j);
 command('attack');
 assert(!s.growth.unlocked[j]);
 battle.trial(s,j);
 prompts[j-4].forEach(command);
 assert(s.growth.unlocked[j]);
 assert.equal(s.ap,500);
 assert.equal(s.battle.total,0);
}
console.log('週上限・日付・抽選境界・撤退・転職試験 OK');
