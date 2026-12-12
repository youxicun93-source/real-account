// Load the shipping data, resource accounting, building prices and progression.
// Use a private virtual clock. No browser or network access.
'use strict';
const assert=require('node:assert/strict');
global.window=global;
for(const f of ['core','town','growth','gear','missions'])require('../v2/'+f+'.js');
const {town,growth,missions,gear}=RA.modules;
let now=Date.parse('2027-01-01T07:00:00+09:00');
Date.now=()=>now;
const minute=60000,hour=60*minute,day=24*hour;
Object.assign(RA,{
  go(){},modal(){},toast(){},close(){},confirm:(_t,_m,fn)=>fn(RA.s),
  pay(s,{ap=0,items={}}){
    assert(s.ap>=ap);s.ap-=ap;
    for(const [k,n] of Object.entries(items)){assert(s.items[k]>=n);s.items[k]-=n}
  },
  award(s,{gold=0,items={}}){
    assert(Number.isSafeInteger(gold));s.gold+=gold;
    for(const [k,n] of Object.entries(items)){assert(Number.isSafeInteger(n));s.items[k]+=n}
  }
});
function init(){
 const s=RA.s={ap:100,gold:0,town:town.init(),growth:growth.init(),gear:gear.init(),missions:missions.init(),
   items:Object.fromEntries(Object.keys(RA.items).map(k=>[k,k==='plan'?1:0]))};
 return s;
}
function voyage(s,id){
 const prev=s.town.ship;
 assert(!prev);
 town.act(s,'send',String(id));
 const trip=s.town.ship;
 now=trip.end-1;town.act(s,'get',String(trip.start));assert.equal(s.town.ship,trip);
 now++;town.act(s,'get',String(trip.start));assert.equal(s.town.ship,null);
 const gold=s.gold;town.act(s,'get',String(trip.start));assert.equal(s.gold,gold);
}
function restore(s){
 // Rebuild unbuilt facilities first, then upgrade in facility order.
 let i=s.town.levels.indexOf(Math.min(...s.town.levels));
 if(s.town.levels[i]===3)return;
 const gold=s.gold;s.gold=0;
 town.act(s,'build',String(i));assert.equal(s.gold,0);
 const w=s.town.work;
 if(w){
   const n=s.town.levels[i];
   now=w.end-1;town.act(s,'finish',String(w.start));assert(s.town.work);
   now++;town.act(s,'finish',String(w.start));assert.equal(s.town.levels[i],n+1);
   town.act(s,'finish',String(w.start));assert.equal(s.town.levels[i],n+1);
 }
 s.gold=gold;
}
for(const route of [[0],[1],[2],[3],[0,1,2,3],[0,0]]){
 const s=init(),start=now;
 let active=0,total=0,first,annual;
 while(town.count(s)<36){
  assert(active<600);
  now=Math.max(now,start+Math.floor(active*365/240)*day);
  s.ap=100;
  for(const trip of (route.length===4?[route[active%4]]:route)){
   const ap=s.ap;
   voyage(s,trip);
   total+=ap-s.ap;
  }
  active++;
  restore(s);
  if(!first&&town.count(s))first=active;
  assert(town.valid(s.town));
  assert.equal(s.gold,Math.floor(total/2));
  if(active===240)annual=town.count(s);
 }
 assert.equal(s.items.token,10+2*13+3*13);
 console.log('route',route,'first on',first,'by 240:',annual,'all 36:',active,'AP:',total);
 if(route[0]===3||route.length===2)assert.equal(active,240);
}
const s=init();
for(let i=0;i<240;i++){
 const d=RA.day(now);
 growth.train(s,'plan',15,d);growth.train(s,'plan',45,d);
 growth.victory(s,3);growth.victory(s,2);
 if(i===11)growth.act(s,'switch','1');
 if(i===22){growth.unlock(s,4);growth.act(s,'switch','4')}
 now+=day;
}
assert.equal(s.growth.jxp[4],1800);
assert.equal(s.growth.reserve,240*70-2*800-1800);
assert.equal(s.growth.fields[0].minutes,240*60);
assert.equal(growth.stats(s).score,20);
assert(growth.valid(s.growth));
for(let i=0;i<1200;i++)gear.drop(s,'SR','討伐');
assert(gear.valid(s.gear));
console.log('Growth, reserve and inventory OK. JSON bytes (sample progression and 1,203 items only):',Buffer.byteLength(JSON.stringify(s)));
