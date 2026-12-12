'use strict';
(()=>{
const A=RA,M=A.modules,E=A.escape,I=A.icon,$=id=>document.getElementById(id);
const key='real-account-v2-state',names=['growth','gear','battle','missions','academy','town','cloud'];
const routes={
 home:['城下町','home'],missions:['任務','mission','missions'],battle:['戦闘','battle','battle'],gear:['編成','gear','gear'],growth:['成長','growth','growth'],
 timer:['集中・記録','clock','missions'],academy:['学院','book','academy'],port:['遠征','ship','town'],town:['王都復興','castle','town'],jobs:['ジョブ','person','growth'],
 allies:['賢者・英雄','star','growth'],records:['記録帳','scroll','missions'],shop:['交換所','coin','town'],settings:['設定・保存','settings']
};
const sheet=$('sheet'),notice=$('notice'),page=$('page'),fx=$('fx');
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),nat=n=>Number.isSafeInteger(n)&&n>=0,day=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d);
const assert=(ok,message='セーブの形式を確認してください')=>{if(!ok)throw Error(message)};
const isKey=(map,k)=>Object.prototype.hasOwnProperty.call(map,k);
let closing,confirmAction=null,stored=null,busy=false,pulse,today=A.day(),lastRender='',intentLevel=false;
A.initial=()=>{
 const s={version:2,day:A.day(),updatedAt:Date.now(),rev:0,xp:0,ap:100,gold:0,items:Object.fromEntries(Object.keys(A.items).map(k=>[k,0])),
   prefs:{sound:false,music:35,effects:75,speed:1,low:false},history:[]};
 Object.assign(s.items,{potion:1,plan:1,ore:5});
 names.forEach(name=>s[name]=M[name].init());return s;
};
function validAcademy(a){
 const counts=x=>obj(x)&&nat(x.attempts)&&nat(x.correct)&&x.correct<=x.attempts&&nat(x.unique)&&x.unique<=x.attempts;
 return obj(a)&&obj(a.ai)&&nat(a.ai.count)&&(!a.ai.date||day(a.ai.date))&&obj(a.days)&&Object.entries(a.days).every(([d,x])=>day(d)&&counts(x))&&
  obj(a.index)&&Object.values(a.index).every(x=>obj(x)&&typeof x.topic==='string'&&(x.tries===undefined||nat(x.tries)&&nat(x.correct)&&day(x.day)&&day(x.due)))&&
  Array.isArray(a.history)&&a.history.every(v=>Array.isArray(v)&&nat(v[0])&&typeof v[1]==='string'&&typeof v[2]==='boolean'&&nat(v[3]));
}
A.validate=s=>{
 assert(obj(s)&&s.version===2&&nat(s.rev)&&nat(s.updatedAt)&&day(s.day)&&nat(s.xp)&&nat(s.ap)&&s.ap<=500&&nat(s.gold));
 JSON.stringify(s,(k,v)=>{assert(!['__proto__','constructor','prototype'].includes(k));return v});
 const p=s.prefs;
 assert(obj(p)&&['sound','low'].every(k=>typeof p[k]==='boolean')&&[1,2,3].includes(p.speed)&&[p.music,p.effects].every(n=>nat(n)&&n<=100));
 assert(obj(s.items)&&Object.values(s.items).every(nat)&&Object.keys(A.items).every(k=>nat(s.items[k])));
 assert(Array.isArray(s.history)&&s.history.every(h=>nat(h.at)&&typeof h.label==='string'&&[h.xp,h.ap,h.gold].every(nat)&&obj(h.items)&&Object.values(h.items).every(nat)));
 for(const k of names)assert(obj(s[k])&&(!M[k].valid||M[k].valid(s[k])),'保存内容を確認できません（'+k+'）');
 assert(validAcademy(s.academy),'学院の記録を確認できません');return true;
};
A.toast=msg=>{
 clearTimeout(closing);
 (sheet.open?sheet:document.body).appendChild(notice);
 notice.textContent=msg;notice.classList.add('show');
 closing=setTimeout(()=>notice.classList.remove('show'),3000);
};
A.modalOpen=()=>sheet.open;
A.close=()=>{
 confirmAction=null;if(sheet.open)sheet.close();
 if(notice.parentNode===sheet)document.body.appendChild(notice);
 $('inside').replaceChildren();
};
A.modal=(title,html)=>{
 $('caption').textContent=title;$('inside').innerHTML=html;
 if(!sheet.open)sheet.showModal();
 sheet.scrollTop=0;
};
A.confirm=(title,txt,fn)=>{
 confirmAction=fn;
 A.modal(title,'<div class="stack"><p class="query">'+E(txt)+'</p><div class="grid"><button data-act="close">キャンセル</button><button data-act="confirm" class="primary">決定</button></div></div>');
};
sheet.addEventListener('click',e=>{if(e.target===sheet&&e.clientY<sheet.getBoundingClientRect().top)A.close()});
sheet.addEventListener('cancel',e=>{e.preventDefault();A.close()});
function summary({xp,ap,gold,items}){
 return [xp&&xp+' EXP',ap&&'AP '+ap,gold&&gold+' G',...Object.entries(items).map(([k,v])=>v&&A.items[k]+' ×'+v)].filter(Boolean).join(' ／ ');
}
A.award=(s,r,label)=>{
 const xp=r.xp||0,gold=r.gold||0,ap=Math.min(500-s.ap,r.ap||0),items=r.items||{};
 assert([xp,gold,ap].every(nat));s.xp+=xp;s.gold+=gold;s.ap+=ap;
 for(const [k,n] of Object.entries(items)){assert(isKey(A.items,k)&&nat(n),'未知の報酬 '+k);s.items[k]+=n}
 M.growth.gain(s,xp,r.ability);
 const log={xp,ap,gold,items,at:Date.now(),label:String(label)};
 s.history.unshift(log);s.history.length=Math.min(500,s.history.length);
 A.toast(label+'　'+summary(log));
};
A.pay=(s,{gold=0,ap=0,items={}})=>{
 assert(nat(ap)&&s.ap>=ap,'APが不足しています。回復薬は画面上部のAPから使えます');
 assert(nat(gold)&&s.gold>=gold,'ゴールドが不足しています');
 for(const [k,n] of Object.entries(items))assert(isKey(A.items,k)&&nat(n)&&s.items[k]>=n,A.items[k]+' が不足しています');
 s.ap-=ap;s.gold-=gold;for(const [k,n] of Object.entries(items))s.items[k]-=n;
};
function sunrise(s){
 const next=A.day(),n=(Date.parse(next)-Date.parse(s.day))/86400000;
 if(n>0){s.ap=Math.min(500,s.ap+100*n);s.day=next}
 today=next;
}
function commit(s){
 A.validate(s);
 assert(localStorage.getItem(key)===stored,'別の画面で更新されました。再読み込みしてください');
 const raw=JSON.stringify(s);
 try{localStorage.setItem(key,raw)}catch{throw Error('保存できません。空き容量を確認し、設定からJSONを保存してください')}
 stored=raw;
}
A.replace=s=>{
 commit(s);A.s=s;M.academy.clear();A.close();A.refresh();return true;
};
A.change=fn=>{
 if(busy)throw Error('処理中です');
 busy=true;
 const before=stored,old=A.level(A.s);
 let failed=false;
 try{
  sunrise(A.s);fn(A.s);
  if(before!==JSON.stringify(A.s)){
   A.s.updatedAt=Date.now();A.s.rev++;commit(A.s);M.cloud.changed();
   if(A.level(A.s)>old)intentLevel=old;
  }
 }catch(e){
  failed=true;A.s=JSON.parse(stored||before);A.toast(e.message||'操作を再確認してください');
 }finally{busy=false}
 if(!failed||lastRender!==A.route)A.refresh();
};
const action=(cmd,id,label,cls='')=>'<button data-act="'+cmd+'" data-id="'+id+'" class="'+cls+'">'+label+'</button>';
const go=(id,txt,cls='')=>action('go',id,txt||I(routes[id][1])+routes[id][0],cls);
const pct=n=>Math.max(0,Math.min(100,n))+'%';
const bar=n=>'<span class="bar"><i style="width:'+pct(n)+'"></i></span>';
const hero=(s,frame=0)=>'<i class="hero" style="background-image:url(assets/hero'+s.growth.job+'.png);background-position:'+((frame%4)*100/3)+'% '+(Math.floor(frame/4)*100/3)+'%"></i>';
function hud(s){
 const l=A.level(s),p=(s.xp-15*(l-1)**2)/(15*(2*l-1))*100;
 return '<div class="stats">'+
 go('growth',hero(s)+'<span>Lv. <b>'+l+'</b>'+bar(l===100?100:p)+'</span>','lv')+
 action('energy','','<span>AP　<b>'+s.ap+'</b><small> /500</small>'+bar(s.ap/5)+'</span><i>＋</i>','ap')+
 go('shop',I('coin',22)+s.gold.toLocaleString('ja-JP'),'money'+(s.gold>99999?' rich':''))+'</div>'+
 '<div class="hud-right"><button class="toggle" data-act="sound" aria-label="音声切替" aria-pressed="'+s.prefs.sound+'">'+I(s.prefs.sound?'sound':'mute',22)+'</button><button class="toggle menu" data-act="menu" aria-label="メニュー">'+I('menu',24)+'</button></div>';
}
function dock(s){
 const d=M.missions.today(s);
 return Object.keys(routes).slice(0,5).map(id=>{
  const [t,i]=routes[id],sel=A.route===id;
  return '<button data-act="'+(id==='gear'?'gear:board':'go')+'" data-id="'+id+'" '+(sel?'aria-current="page"':'')+'><span>'+I(i,30)+t+'</span>'+(id==='battle'&&s.battle.current?'<em></em>':id==='missions'&&!d.claimed&&!d.rest&&d.xp>=60?'<em class="chest-dot" aria-label="宝箱を受け取れます"></em>':'')+'</button>'
 }).join('');
}
function map(s){
 const a=M.missions.today(s),t=s.town,w=t.work,p=t.ship,run=s.missions.timer;
 const block=(cls,dest,ico,name,n,cmd='go')=>action(cmd,dest,'<span class="marker-icon">'+I(ico,23)+'</span><b>'+name+'</b>'+(w?.id===n?'<small data-work>'+M.town.stage(w)+'</small>':t.levels[n]>(n<3?1:0)?'<small>'+'✦'.repeat(t.levels[n])+'</small>':''),'marker '+cls);
 return '<section class="map" aria-label="王都の地図"><div class="glints" aria-hidden="true">'+Array.from({length:18},(_,i)=>'<i style="left:'+(i*37%96+2)+'%;top:'+(i*23%78+12)+'%;animation-delay:-'+(i*.31)+'s"></i>').join('')+'</div>'+
 M.town.skyline(s)+block('castle','town','castle','王城',3)+block('academy','academy','book','学院',1)+block('guild','','battle','ギルド',0,'guild')+
 block('pier','port','ship','交易港',2)+block('forge','','hammer','鍛冶場',4,'gear:forge')+
 '<button class="walker" aria-label="ジョブ変更" data-act="go" data-id="jobs">'+hero(s)+'</button></section>'+
 '<div class="quick">'+go('port',I('ship',27)+'<b>遠征</b>'+(p?'<span data-eta="'+p.end+'">'+M.town.eta(p.end)+'</span>':'<span>出発する</span>')+I('arrow',14),'dispatch')+
 go(w&&!run?'town':'timer',I(w&&!run?'hammer':'clock',23)+(w&&!run?'<b>工事</b><span data-eta="'+w.end+'"></span>':run?'<b>集中</b><span data-timeleft></span>':'<b>集中</b><span>'+a.minutes+' 分</span>')+I('arrow',14),'dispatch')+'</div>';
}
function settings(s){
 const p=s.prefs,range=(k,n)=>'<label>'+n+' <output>'+p[k]+'%</output><input type="range" min="0" max="100" value="'+p[k]+'" data-volume="'+k+'"></label>';
 return '<div class="stack"><section class="panel stack"><div class="between"><h2>音楽と効果音</h2>'+action('sound','',I(p.sound?'sound':'mute')+(p.sound?'オン':'オフ'),p.sound?'primary':'')+'</div><div class="grid">'+range('music','BGM')+range('effects','効果音')+'</div><small>時間帯と戦闘で音楽が変わります。集中タイマー中は消音します。</small><div class="between"><b>戦闘速度</b><div class="row">'+[1,2,3].map(n=>action('speed',n,n+'×',n===p.speed?'primary':'')).join('')+'</div></div><div class="between">演出を軽くする'+action('low','',p.low?'オン':'オフ')+'</div>'+
 (window.raCredits?action('credits','','楽曲・効果音のクレジット'):'<a href="assets/sound/CREDITS.txt" target="_blank" rel="noopener">楽曲・効果音のクレジット</a>')+'</section>'+M.cloud.render(s)+
 '<section class="panel stack"><div class="between">リアル アカウント　Ver.2.0 '+action('help','','遊び方')+'</div><small>日本時間の毎朝5時に更新。端末を変える前にバックアップを保管してください。</small></section></div>';
}
function menu(s,guild=false){
 const items=guild?['missions','timer','jobs','allies','records','growth']:['timer','academy','port','town','jobs','allies','records','shop'];
 A.modal(guild?'冒険者ギルド':'リアル アカウント','<div class="stack"><div class="between"><strong class="gold">'+E(M.growth.stats(s).jobName)+'　Lv.'+A.level(s)+'</strong>'+action('sound','',I(s.prefs.sound?'sound':'mute')+(s.prefs.sound?' 音声オン':' 音声オフ'))+'</div><div class="grid links">'+items.map(id=>go(id)).join('')+
 action('gear:dex','',I('gem')+'装備図鑑')+action('town:bag','',I('bag')+'所持品')+action('history','',I('scroll')+'報酬履歴')+action('help','',I('book')+'遊び方')+'</div>'+go('settings',I('settings')+'設定・保存　'+E(M.cloud.status()),'wide primary')+'</div>');
}
function guide(){
 A.modal('冒険の手引き','<div class="stack">'+[
 ['集中を記録する','勉強は賢者、運動や生活は英雄に対応します。タイマーか手入力で記録。分野ごとに10時間で編成でき、50時間で完全解放されます。','timer'],
 ['今日の任務を選ぶ','できたことを記録し、60 EXPで宝箱を受け取りましょう。週次・月次・大型目標もここから。','missions'],
 ['港から出発する','朝に5時間の遠征を出すと昼に資材を受け取れます。王城からの復興と鍛冶場の強化にゴールドは不要です。','port'],
 ['戦闘に挑む','初期装備で通常の敵に挑めます。予兆が出たら条件を確認し、危険な時はガード。勝利後はスキップできます。','battle'],
 ['自分の成長を残す','右上のメニューから学習、ジョブ、記録帳、バックアップに移動できます。設定で音声も調整できます。','settings']
 ].map(([t,b,id])=>'<section class="panel"><h3>'+t+'</h3><p>'+b+'</p>'+go(id)+'</section>').join('')+'</div>');
}
function wonLevel(s,old){
 const n=A.level(s),sp=n-old+3*(Math.floor(n/10)-Math.floor(old/10));
 fx.innerHTML='<section>'+hero(s,14)+'<div>LEVEL UP</div><strong>Lv.'+old+'　›　Lv.'+n+'</strong><p>スキルポイント ＋'+sp+'</p></section>';
 A.sound('level');clearTimeout(pulse);pulse=setTimeout(()=>fx.replaceChildren(),2200);
}
function tick(){
 const h=new Date(Date.now()+9*3600000).getUTCHours(),light=h<5||h>=20?'night':h>=17?'dusk':h<10?'morning':'day';
 if(document.body.dataset.light!==light)document.body.dataset.light=light;
 for(const m of Object.values(M))m.tick?.(A.s);A.audioUpdate()}
A.refresh=()=>{
 const s=A.s,r=A.route,top=lastRender!==r;
 document.body.classList.toggle('capital',r==='home');document.body.classList.toggle('low',s.prefs.low);
 $('hud').innerHTML=hud(s);$('dock').innerHTML=dock(s);
 const [title,,mod]=routes[r],scrolled=Array.from(page.querySelectorAll('.tabs'),x=>x.scrollLeft);
 page.innerHTML=r==='home'?map(s):'<div class="wrap"><div class="heading"><button data-act="go" data-id="home" aria-label="城下町">'+I('home',21)+'</button><h1>'+title+'</h1><button data-act="go" data-id="'+(r==='settings'?'records':'settings')+'" aria-label="'+(r==='settings'?'記録帳':'設定')+'">'+I(r==='settings'?'scroll':'settings',21)+'</button></div>'+
 (r==='settings'?settings(s):M[mod].render(s))+'</div>';
 if(top){window.scrollTo(0,0);lastRender=r}
 else page.querySelectorAll('.tabs').forEach((x,i)=>x.scrollLeft=scrolled[i]||0);
 if(r==='battle')M.battle.afterRender(s);
 if(!sheet.open&&['battle','gear'].includes(r)){
   const newView=page.querySelector('.duel-result,.duel-commands,.duel-list,.ga-preset,.ga-list')?.className;
   if((newView||'')!==page.dataset.focus)window.scrollTo(0,0);
   page.dataset.focus=newView||'';
 }
 tick();
 if(intentLevel){wonLevel(s,intentLevel);intentLevel=false}
};
A.go=(id,save=true)=>{
 if(!isKey(routes,id))return;
 A.close();
 if(A.route===id)window.scrollTo(0,0);
 if(save&&A.route!==id){try{history.pushState(null,'','#'+id)}catch{}}
 A.route=id;if(!busy)A.refresh();
};
function showLog(s){
 A.modal('報酬履歴','<div class="stack">'+(s.history.slice(0,80).map(x=>'<section class="panel"><small>'+new Date(x.at+32400000).toISOString().slice(5,16).replace('T',' ')+'</small><h3>'+E(x.label)+'</h3>'+E(summary(x))+'</section>').join('')||'任務や戦闘で得た報酬が表示されます。')+'</div>');
}
function handle(s,el){
 const {act,id=''}=el.dataset;
 switch(act){
  case 'go':return A.go(id);
  case 'confirm':{const fn=confirmAction;A.close();return fn?.(s)}
  case 'close':return A.close();
  case 'menu':return menu(s);
  case 'help':return guide();
  case 'guild':return menu(s,true);
  case 'history':return showLog(s);
  case 'sound':
   s.prefs.sound=!s.prefs.sound;if(sheet.open)menu(s,$('caption').textContent==='冒険者ギルド');
   A.toast(s.prefs.sound?'音声をオンにしました':'音声をオフにしました');return;
  case 'credits':return A.modal('楽曲・効果音のクレジット','<p class="query small">'+E(window.raCredits)+'</p>');
  case 'energy':
   return A.modal('行動力　AP '+s.ap+' / 500','<div class="stack"><p>毎朝5時に100回復します。任務や集中の記録でも獲得できます。</p>'+action('town:potion','',I('leaf')+' 回復薬で＋20　所持 '+s.items.potion,'primary')+go('timer')+go('shop')+'</div>');
  case 'speed':s.prefs.speed=+id;return;
  case 'low':s.prefs.low=!s.prefs.low;return;
  default:{
   const [name,cmd]=act.split(':');
   M[name].act(s,cmd,id,el);
  }
 }
}
function broken(raw,err){
 document.body.className='';$('game').innerHTML='<section class="wrap"><div class="panel stack"><h2>端末の記録を確認できません</h2><p>'+E(err.message)+'</p><p>元の記録は保持しています。保存領域を使える状態で再度開いてください。</p><button id="retry">再読込</button>'+(raw?'<button id="rescue">記録をファイルに退避</button>':'')+'</div></section>';
 $('retry').onclick=()=>location.reload();
 if(raw){
  $('rescue').insertAdjacentHTML('afterend','<label>有効なV2のJSONから復旧<input id="recoverFile" type="file" accept=".json,application/json"></label><p role="alert" id="recoverMsg"></p>');
  $('recoverFile').onchange=async ev=>{
   const file=ev.target.files[0];if(!file)return;
   const msg=$('recoverMsg');msg.textContent='';
   try{
    assert(file.size<=20*1024*1024,'ファイルが大きすぎます');
    const source=JSON.parse(await file.text());A.validate(source);
    const info='Lv.'+A.level(source)+'　'+source.xp+' EXP　'+source.gold+' G';
    if(!window.confirm(info+' の記録を復元しますか？ 今の読めない記録は別に退避します。クラウド接続中は復元後に同期します。'))return;
    assert(localStorage.getItem(key)===raw,'別の画面で更新されました。再読み込みしてください。');
    localStorage.setItem(key+'.recovery.'+Date.now(),raw);
    commit(source);location.reload();
   }catch{msg.textContent='復元できません。V2のファイルと空き容量を確認してください。'}
  };
 }
 if(raw)$('rescue').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));a.download='real-account-recovery.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)};
}
try{
 stored=localStorage.getItem(key);
 A.s=stored===null?A.initial():JSON.parse(stored);A.validate(A.s);
 if(stored===null)commit(A.s);
}catch(e){broken(stored,e);return}
M.cloud.start();
document.addEventListener('click',ev=>{
 const el=ev.target.closest('[data-act]');if(!el||el.disabled)return;
 ev.preventDefault();
 if(el.dataset.act!=='battle:turn')A.sound('tap');
 A.change(s=>handle(s,el));
});
document.addEventListener('input',e=>{if(e.target.dataset.volume)e.target.previousElementSibling.textContent=e.target.value+'%'});
document.addEventListener('change',e=>{const k=e.target.dataset.volume;if(['music','effects'].includes(k))A.change(s=>{s.prefs[k]=+e.target.value})});
window.addEventListener('storage',ev=>{
 if(ev.key!==key||localStorage.getItem(key)===stored)return;
 try{
  const raw=localStorage.getItem(key),s=JSON.parse(raw);A.validate(s);stored=raw;A.s=s;
  A.close();M.academy.clear();A.refresh();A.toast('別の画面での変更を読み込みました');
 }catch{A.toast('端末の記録が変更されました。再読み込みしてください')}
});
const route=()=>isKey(routes,location.hash.slice(1))?location.hash.slice(1):'home';
window.addEventListener('popstate',()=>A.go(route(),false));
A.route=route();A.change(()=>{});
function clock(){
 if(document.hidden)return;
 if(A.day()!==today||A.s.day<A.day()){A.close();A.change(()=>{});A.toast('新しい一日が始まりました')}
 else tick();
}
setInterval(clock,1000);document.addEventListener('visibilitychange',clock);
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)&&window.isSecureContext){
 navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>A.toast('オフライン用の保存を開始できませんでした'));
}
})();
