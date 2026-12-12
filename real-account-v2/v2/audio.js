'use strict';
(()=>{
// All sounds are local samples. No audio session or download until sound is enabled.
const names=new Set(['tap','reward','hit','guard','ult','level','roar','win','error','ready']);
const clips=new Map(), voices=new Set(), recent=new Map();
let context, effects, song, pending='', lastEffect=-Infinity;
const volume=n=>Math.max(0,Math.min(100,Number(n)||0))/100;
const audible=()=>!document.hidden && RA.s?.prefs?.sound && !RA.modules.missions.running(RA.s);
function scene(){
 if(!audible() || !volume(RA.s.prefs.music))return '';
 if(RA.route==='battle' && RA.s.battle.current)return 'battle';
 const hour=new Date(Date.now()+9*3600000).getUTCHours();
 return hour<5?'night':hour<10?'morning':hour<17?'day':hour<20?'dusk':'night';
}
function unlock(){
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(!RA.s?.prefs?.sound || !Audio || document.hidden)return;
 try{
  if(!context){
   context=new Audio();
   effects=context.createGain();
   effects.connect(context.destination);
   context.onstatechange=()=>{if(context.state==='running')update()};
  }
  if(context.state!=='running')context.resume().catch(()=>{});
 }catch{/* Sound is optional on browsers without Web Audio. */}
}
function load(name){
 if(!clips.has(name)){
  const p=fetch('assets/sound/'+name+'.mp3')
   .then(r=>{if(!r.ok)throw new Error('audio');return r.arrayBuffer()})
   .then(buf=>context.decodeAudioData(buf))
   .catch(()=>{setTimeout(()=>clips.delete(name),30000);return null});
  clips.set(name,p);
 }
 return clips.get(name);
}
function play(buffer,output){
 const src=context.createBufferSource();
 src.buffer=buffer;
 src.connect(output);
 return src;
}
function fadeOut(duration){
 if(!song)return;
 const {src,gain}=song, t=context.currentTime;
 gain.gain.setTargetAtTime(0,t,duration/5);
 src.stop(t+duration);
 song=null;
}
function update(){
 // Also invoked by the settings action that enables sound on first use.
 if(!context && globalThis.navigator?.userActivation?.isActive)unlock();
 if(!context)return;
 const allowed=audible(), pref=RA.s?.prefs;
 const level=allowed?volume(pref.effects):0;
 effects.gain.setTargetAtTime(level,context.currentTime,.008);
 if(!level){
  for(const src of voices)src.stop();
  voices.clear();
 }
 const next=scene();
 if(song && next!==song.name)fadeOut(next ? .45 : .05);
 if(!next || context.state!=='running'){pending='';return}
 const target=volume(pref.music)*.74;
 if(song){song.gain.gain.setTargetAtTime(target,context.currentTime,.06);return}
 if(pending===next)return;
 pending=next;
 load(next).then(buffer=>{
  if(pending!==next)return;
  pending='';
  if(!buffer || next!==scene() || context.state!=='running')return;
  const gain=context.createGain();
  gain.gain.value=0;
  gain.connect(context.destination);
  const src=play(buffer,gain);
  // Each 24 s score is wrapped with 250 ms of its own audio at both ends.
  // Loop in the interior to avoid MP3 encoder delay or a clipped reverb tail.
  src.loop=true;
  src.loopStart=Math.max(0,(buffer.duration-24)/2);
  src.loopEnd=src.loopStart+24;
  src.onended=()=>{src.disconnect();gain.disconnect()};
  src.start(0,src.loopStart);
  gain.gain.setTargetAtTime(volume(RA.s.prefs.music)*.74,context.currentTime,.17);
  song={name:next,src,gain};
  for(const k of clips.keys())if(!names.has(k) && k!==next)clips.delete(k);
 });
}
function sound(name){
 if(!names.has(name) || !audible() || !volume(RA.s.prefs.effects))return;
 if(!context || context.state!=='running')unlock();
 if(!context)return;
 const at=performance.now();
 if(at-(recent.get(name)??-Infinity)<95)return;
 recent.set(name,at);
 if(name!=='tap')lastEffect=at;
 load(name).then(buffer=>{
  if(!buffer || context.state!=='running' || !audible() || !volume(RA.s.prefs.effects))return;
  if(recent.get(name)!==at || performance.now()-at>(name==='tap'?220:1600))return;
  if(name==='tap' && (at-lastEffect<140 || (RA.s.prefs.low && voices.size)))return;
  const limit=RA.s.prefs.low?2:5;
  while(voices.size>=limit){
   const first=voices.values().next().value;
   first.stop();voices.delete(first);
  }
  const src=play(buffer,effects);
  effects.gain.setTargetAtTime(volume(RA.s.prefs.effects),context.currentTime,.008);
  voices.add(src);
  src.onended=()=>{src.disconnect();voices.delete(src)};
  src.start();
 });
}
RA.sound=sound;
RA.audioUpdate=update;
if(typeof document!=='undefined'){
 for(const event of ['pointerdown','touchend','keydown']){
  document.addEventListener(event,()=>{unlock();update()},{passive:true});
 }
 // Bubble after the delegated settings click, even without navigator.userActivation.
 window.addEventListener('click',()=>{unlock();update()},{passive:true});
 document.addEventListener('visibilitychange',update);
}
})();
