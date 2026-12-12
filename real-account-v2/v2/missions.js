(()=>{
'use strict'
const day=(ms)=>ms===undefined?RA.day():RA.day(ms), D=86400000, G=()=>RA.modules.growth,
  esc=x=>RA.escape(String(x)), ic=(id,n=18)=>RA.icon(id,n),
  add=(d,n)=>new Date(Date.parse(d)+n*D).toISOString().slice(0,10),
  start=d=>Date.parse(d+'T05:00:00+09:00'), wall=t=>new Date(t+9*3600000).toISOString().slice(0,16),
  clock=t=>wall(t).slice(11), todayMs=()=>Math.floor(Date.now()/1000)*1000,
  startMonth=m=>m+'-01', move=(m,n)=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5)-1+n,1)).toISOString().slice(0,7),
  amount=n=>n>=60?Math.floor(n/60)+'時間'+(n%60?n%60+'分':''):n+'分',
  reward=n=>Math.min(n,15)+Math.floor(Math.max(n-15,0)/3),
  loot=n=>Math.floor(Math.min(n,15)/5)+Math.floor(Math.max(n-15,0)*2/15),
  bar=(n,k)=>'<div class="bar"><i style="width:'+Math.min(100,n*100/k)+'%"></i></div>',
  btn=(id,label,cls='',k='',off=false)=>'<button type="button" class="'+cls+'" data-act="missions:'+id+'" data-id="'+esc(k)+'" '+(off?'disabled':'')+'>'+label+'</button>',
  go=(id,label,cls='')=>'<button type="button" class="'+cls+'" data-act="go" data-id="'+id+'">'+label+'</button>',
  val=id=>document.getElementById('ms-'+id)?.value.trim()||'',
  check=(ok,msg='すでに受取済みです')=>{if(!ok)throw Error(msg)},
  num=(id,min,max)=>{let n=Number(val(id)); check(Number.isInteger(n)&&n>=min&&n<=max,min+'〜'+max+'の整数で入力してください');return n},
  range=(min,max,f)=>Array.from({length:max-min+1},(_,i)=>f(min+i)).join(''),
  uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7),
  query=(a,id)=>a.find(x=>x.id===id),
  built=[
  ['sleep','7時間以上の睡眠を確保','life',10],['plan','最優先の目標を決める','action',5],
  ['phone','娯楽のスマホ利用を決めた時間内に','life',10],['focus','集中・学習を60分記録','action',20],
  ['quiz','学院で異なる5問に回答','arch',15],['reflect','記録帳に振り返りを書く','solve',5],
  ['walk','15分以上の散歩や運動','life',10],['study','施工方法を一つ調べる','arch',15],
  ['read','本を10ページ読む','mind',10],['calm','気持ちを整理する時間をとる','spirit',10],
  ['idea','問題の解決策を3案出す','solve',15],['chat','必要な報告や相談をする','trust',10],
  ['act','先延ばしにしていた作業を始める','action',15],['design','建築作品を1件分析する','arch',15]],
  shortTasks=[[1,'建築用語を一つ復習','arch',5],[3,'作業机を整える','life',5],[5,'感謝の気持ちを伝える','trust',5],[10,'今日の課題を整理','solve',10],[15,'参考書を一節読む','mind',10],[30,'過去問の解き直し','arch',15]]
let tab='day',date='',chart='week',chosen='',duration=25,notified=0
function init(){return {since:day(),days:{},custom:[],goals:[],claims:{},timer:null,last:''}}
const empty=()=>({rest:false,note:'',logs:[],tasks:[],chest:false}), read=(m,d=day())=>m.days[d]||empty(),write=(m,d=day())=>(m.days[d]??=empty()),
 firstDay=m=>Object.keys(m.days).reduce((a,k)=>k<a?k:a,m.since),
 seconds=v=>v.logs.reduce((a,l)=>a+(l.end-l.start)/1000,0),minutes=v=>Math.floor(seconds(v)/60),
 points=v=>reward(minutes(v))+v.tasks.reduce((n,t)=>n+t.xp,0),clear=v=>points(v)>=60&&!v.rest
function streak(m,d=day()){
 let n=0
 if(!clear(read(m,d)))d=add(d,-1)
 while(m.days[d]){let v=m.days[d];if(!v.rest&&!clear(v))break;if(!v.rest)n++;d=add(d,-1)}
 return n
}
function counts(s){let m=s.missions,a=Object.values(m.days);return {
 minutes:a.reduce((n,v)=>n+minutes(v),0),done:a.reduce((n,v)=>n+v.tasks.length,0),goals:m.goals.filter(g=>g.cleared).length,streak:streak(m)}}
function rank(m,month){
 let rp=0,limit=move(month,1)+'-01',d=startMonth(month),size=(Date.parse(limit)-Date.parse(d))/D
 for(;d<limit&&d<=day();d=add(d,1)){
  let v=read(m,d),x=points(v)
  if((d<m.since&&!m.days[d])||v.rest)continue
  rp=Math.max(0,rp+(x>=100?50:x>=80?35:x>=60?20:x>=40?5:d===day()?0:x>=20?-10:-20))
 }
 let tiers=['ROOKIE','BRONZE','SILVER','GOLD','PLATINUM','DIAMOND','MASTER','LEGEND'],bounds=[0,100,250,450,700,950,1200,1450].map(x=>Math.round(x*size/30)),i=bounds.filter(x=>x<=rp).length-1
 return {name:tiers[i],rp,next:bounds[i+1]}
}
function tasks(s,d=day()){
 let m=s.missions,v=read(m,d),pool=built.slice(6),i=Math.floor(Date.parse(d)/D),
 a=built.slice(0,6).concat([0,1,2].map(j=>pool[(i*3+j)%pool.length])).map(([id,name,ability,xp])=>({id,name,ability,xp}))
 for(let t of m.custom)if(!t.hidden&&((t.repeat&&t.date<=d)||d===t.date))a.push(t)
 for(let t of v.tasks)if(!query(a,t.id))a.push(t)
 return a
}
function today(s){
 let m=s.missions,v=read(m)
 return {minutes:minutes(v),xp:points(v),done:v.tasks.length,total:tasks(s).length,rest:v.rest,claimed:v.chest,streak:streak(m)}
}
const qCount=(s,d)=>RA.modules.academy?.today?.(s,d)?.unique||0
function target(s,id,v){
 if(id==='focus'&&minutes(v)<60)return ['timer',minutes(v)+'/60分']
 if(id==='quiz'&&qCount(s,day())<5)return ['academy',qCount(s,day())+'/5問']
 if(id==='reflect'&&!v.note.trim())return ['records','記録']
}
function dailyBoard(s){
 let m=s.missions,v=read(m),k=today(s),abilities=G().abilities(s)
 return `<div class="panel ms-hero stack"><div class="between"><b>${ic('fire')} ${k.streak}日継続</b><span class="tag">${day()} ・ 5時更新</span></div>
 <div class="between"><span class="ms-num">${k.xp} <small>/ 60 EXP</small></span><span>${k.done} / ${k.total} 任務</span></div>${bar(k.xp,60)}
 ${btn('daily',ic('bag')+' '+(v.chest?'宝箱を受取済み':v.rest?'休養中':k.xp<60?'あと '+(60-k.xp)+' EXP で宝箱':'今日の宝箱を開く'),'primary wide',day(),v.chest||v.rest||k.xp<60)}
 <div class="small muted">100 G・15 AP・装備1個。7日継続ごとに追加報酬。</div></div>
 <div class="grid">${go('timer',ic('clock')+' '+amount(k.minutes)+' ・集中')}${btn('short',ic('spark')+' すきま時間')}</div>
 <div class="between"><h2>今日の任務</h2>${btn('add',ic('plus')+' 任務追加')}</div>
 <div class="panel ms-list">${tasks(s).map(t=>{
  let done=query(v.tasks,t.id),task=target(s,t.id,v),name=query(abilities,t.ability)?.name||'記録'
  return `<div class="ms-item ${done?'is-done':''}"><span><strong>${esc(t.name)}</strong><small>${esc(name)}　・　+${t.xp} EXP ${t.repeat?'　毎日':''}</small></span>
   ${done?'<span class="ms-seal">'+ic('check',24)+' 済</span>':task?task[0]==='records'?btn('journal','記録','',day()):go(task[0],task[1]):btn('done','達成','',t.id)}</div>`
 }).join('')}</div>
 <div class="grid">${btn('rest',v.rest?'休養を終了':'今日は休養')}${go('records','記録帳・月間ランク')}</div>
 ${m.custom.some(t=>!t.hidden&&(t.repeat||t.date===day()))?btn('manage','追加した任務を整理','wide'):''}
 <small class="muted">休養日は継続日数と月間ランクの集計をお休みします。達成済みの経験値は残ります。任務を達成しても時間は加算されません。</small>`
}
function daily(s,d=day()){
 let m=s.missions,v=read(m,d)
 check(clear(v)&&!v.chest,'受取可能な宝箱はありません')
 v.chest=true
 let lucky=streak(m,d)%7===0,r=Math.random(),rarity=r<.0005?'UR':r<.008?'LR':r<.068?'SSR':r<.35?'SR':'R'
 let name=RA.modules.gear.drop(s,rarity,'日次'),beforeAP=s.ap
 RA.award(s,{gold:lucky?300:100,ap:15,items:{ore:lucky?7:2}},'日次宝箱 '+name)
 const drop=s.gear.bag[s.gear.bag.length-1],gear=RA.modules.gear;
 const prize='<div class="coffer ga tier-'+rarity+'"><div class="reward-art">'+gear.plate(gear.masters[drop.m])+'</div><i></i><b></b></div>';
 RA.sound(['UR','LR'].includes(rarity)?'level':'reward');RA.modal('今日の宝箱',`<div class="ms ms-prize">${prize}<h2>${esc(name)}</h2><p>+${lucky?300:100} G　+${s.ap-beforeAP} AP${s.ap-beforeAP<15?'（上限）':''}　強化結晶 ×${lucky?7:2}</p>${lucky?'継続ボーナス獲得！':''}</div><div class="grid"><button data-act="gear:reward" data-id="${esc(drop.id)}">装備の詳細</button>${btn('close','受け取る','primary wide')}</div>`)
}
function periods(s,kind){
 let m=s.missions,monthly=kind==='month',from=monthly?RA.month()+'-01':RA.week(),to=monthly?add(move(RA.month(),1)+'-01',-1):add(from,6)
 let a=Object.entries(m.days).filter(([d])=>d>=from&&d<=to).map(([,v])=>v),questions=0
 for(let d=from;d<=day()&&d<=to;d=add(d,1))questions+=qCount(s,d)
 let defs=[
  ['clear','デイリー達成',a.filter(clear).length,5,20,150,500,'日'],
  ['focus','集中・学習の記録',a.reduce((n,v)=>n+minutes(v),0),300,1200,100,300,'分'],
  ['quest','任務を達成',a.reduce((n,v)=>n+v.tasks.length,0),15,60,75,200,'件'],
  ['quiz','学院で問題に回答',questions,25,100,100,300,'問'],
  ['note','振り返りを残す',a.filter(v=>v.note.trim()).length,3,15,50,100,'日']]
 return {from,to,list:defs.map(([key,name,n,w,o,a,b,u])=>({key:kind+from+key,name,n,u,k:monthly?o:w,xp:monthly?b:a}))}
}
function periodBoard(s){
 let p=periods(s,tab),m=s.missions
 return `<div class="between"><h2>${tab==='week'?'週次':'月次'}任務</h2><span class="small">${p.from} 〜 ${p.to.slice(5)}</span></div>
 ${p.list.map(t=>`<div class="panel stack"><div class="between"><strong>${t.name}</strong><span>${t.n} / ${t.k}${t.u}</span></div>${bar(t.n,t.k)}<div class="between"><b class="gold">+${t.xp} EXP</b>${btn('period',m.claims[t.key]?'受取済み':t.n<t.k?'進行中':'受け取る',t.n>=t.k?'primary':'',t.key,!!m.claims[t.key]||t.n<t.k)}</div></div>`).join('')}`
}
function event(s){
 let m=s.missions,key='event'+RA.month(),a=Object.entries(m.days).filter(([d])=>d.startsWith(RA.month())).map(([,v])=>v),type=(+RA.month().slice(-2)-1)%3
 return {key,n:[a.filter(clear).length,a.reduce((n,v)=>n+minutes(v),0),a.filter(v=>v.note.trim()).length][type],k:[10,600,10][type],
 name:['灯台の守り人','学都の航海誌','星読みの書記官'][type],desc:['デイリーを10日達成','集中・学習を合計600分記録','振り返りを10日記録'][type],got:m.claims[key]}
}
function goals(s){
 let m=s.missions,e=event(s)
 return `<div class="panel stack ms-hero"><small class="gold">${RA.month()}　期間限定任務</small><h2>${e.name}</h2><div class="between">${e.desc}<b>${e.n}/${e.k}</b></div>${bar(e.n,e.k)}
 ${btn('event',e.got?'受取済み':'技能書 ×2 ・ 交換証 ×3','primary',e.key,e.got||e.n<e.k)}
 <small class="muted">毎月1日 5時に交替。報酬は常設の活動でも獲得可能です。</small></div>
 <div class="between"><h2>大型目標の討伐</h2>${btn('goal',ic('plus')+' 新規')}</div>
 <small class="muted">現実の大きな目標を工程に分け、ひとつずつボスのHPを削ろう。最後の工程で +100 EXP と交換証を獲得。</small>
 ${m.goals.filter(g=>!g.hidden).map(g=>{
 let k=g.steps.length,n=g.steps.filter(v=>v.done).length
 return `<section class="panel stack"><div class="between"><strong>${esc(g.name)}</strong><span class="tag">${g.cleared?'討伐済み':'HP '+(k-n)+' / '+k}</span></div>
 ${g.due?'<small>目標日 '+esc(g.due)+'</small>':''}${bar(k-n,k)}
 ${g.steps.map((a,i)=>a.done?'<span class="muted">'+ic('check')+' '+esc(a.name)+'</span>':btn('step',esc(a.name),'wide',g.id+':'+i)).join('')}
 ${!g.cleared?btn('retire','一覧から外す','small',g.id):''}</section>`
 }).join('')}`
}
const left=t=>Math.max(0,Math.ceil((t.end-Date.now())/1000))
function remaining(t){let n=left(t);return n?String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'):'完了'}
function tick(s){
 let t=s.missions.timer;if(!t)return
 document.querySelectorAll('[data-timeleft]').forEach(n=>n.textContent=remaining(t))
 if(!left(t)&&notified!==t.start){notified=t.start;RA.sound('ready');RA.toast('集中時間が終了しました。内容を確認して記録しましょう')}
}
function options(fields,id){return fields.map(f=>`<option value="${esc(f.id)}" ${f.id===id?'selected':''}>${esc(f.name)}${f.kind?(f.kind==='sage'?' ・ 賢者':' ・ 英雄'):''}</option>`).join('')}
function timer(s){
 let m=s.missions,t=m.timer,f=G().fields(s),id=chosen||m.last,v=read(m),n=minutes(v)
 return `<section class="panel stack ms-watch">
 <div class="between"><h2>${ic('clock')} 集中の刻</h2>${go('allies','分野の管理','small')}</div>
 ${t?`<b>${esc(t.name)}　${clock(t.start)} 〜 ${clock(t.end)}</b>
 <strong class="ms-count" data-timeleft>${remaining(t)}</strong><p class="muted">画面を閉じても経過時間を計算します。完了後に記録を確定してください。</p>
 ${btn('finish','ここまでを記録','primary wide')}${btn('cancel','記録せずに中止','wide')}`:f.length?`
 <label>取り組む分野<select id="ms-field">${options(f,id)}</select></label>
 <div class="ms-mins">${[5,15,25,45,60].map(n=>btn('chooseDuration',n+'分',n===duration?'active':'',n)).join('')}</div>
 <label class="ms-field">タイマー設定（分）<input inputmode="numeric" id="ms-duration" type="number" min="1" max="720" value="${duration}"></label>
 ${btn('start',ic('play')+' 集中を開始','primary wide')}${btn('manual','取り組んだ時間を手動記録','wide')}`:'有効な分野を追加してください'}
 </section>
 <div class="panel stack"><div class="between"><h3>今日の記録</h3><strong class="gold">${amount(n)}</strong></div>
 <div>+${reward(n)} EXP　強化結晶 ×${loot(n)}　+${loot(n)} AP<small>（所持上限500）</small></div>
 <small class="muted">日本時間の5時更新。1日の最初の15分は毎分1 EXP、以後3分ごとに1 EXP。分割しても日合計で計算します。</small>${logList(v)}
 </div><div class="grid">${go('academy','学院で学ぶ')}${go('records','記録を見る')}</div>`
}
function logList(v){
 return v.logs.slice().sort((a,b)=>b.start-a.start).map(l=>`<div class="between ms-log"><span>${esc(l.name)}<small>${l.manual?'手動':'集中'} ・ ${clock(l.start)}〜${clock(l.end)}</small></span><b>${Math.floor((l.end-l.start)/60000)}分</b></div>`).join('')
}
function record(s,t,end,manual=false){
 let m=s.missions,cur=t.start
 check(end-cur>=60000,'1分以上経過すると記録できます')
 check(end<=Date.now()&&end-cur<=D&&cur>0,'記録できない時間帯です')
 let parts=[]
 while(cur<end){
  let d=day(cur),next=Math.min(end,start(add(d,1))),v=read(m,d)
  check(!v.logs.some(l=>cur<l.end&&next>l.start),'記録済みの時間と重なっています。開始・終了時刻を確認してください')
  parts.push({d,from:cur,next});cur=next
 }
 let xp=0,ore=0,total=0,beforeAP=s.ap
 for(let {d,from,next} of parts){
  let v=write(m,d),before=minutes(v),own=()=>Math.floor(v.logs.reduce((x,l)=>x+(l.field===t.field?l.end-l.start:0),0)/60000),prev=own()
  v.logs.push({start:from,end:next,name:t.name,field:t.field,manual})
  let n=minutes(v),gain=n-before,effort=own()-prev
  if(effort)G().train(s,t.field,effort,d)
  let x=reward(n)-reward(before),a=loot(n)-loot(before)
  if(gain)RA.award(s,{xp:x,ap:a,items:{ore:a},ability:t.ability},t.name+' '+d+' '+gain+'分')
  xp+=x;ore+=a;total+=gain
 }
 m.last=t.field
 const ap=s.ap-beforeAP
 RA.toast('記録 '+total+'分　+'+xp+' EXP　結晶 +'+ore+'　AP +'+ap+(ap<ore?'（上限）':''))
}
function field(s,id){
 let f=query(G().fields(s),id)
 check(f,'有効な分野を選んでください')
 return {field:f.id,name:f.name,ability:f.ability}
}
function timeline(m,d){
 const dates=Array.from({length:30},(_,i)=>add(d,i-29))
 let all=Object.entries(m.days).reduce((a,[k,v])=>a+(k<dates[0]?points(v):0),0)
 let y=dates.map(k=>all+=points(read(m,k))),base=y[0],delta=all-base,x=i=>Math.round(i*290/29)
 let line=y.map((n,i)=>x(i)+','+(92-84*(n-base)/Math.max(1,delta))).join(' ')
 return `<div class="between small"><span>${base} EXP</span><b class="gold">${all} EXP</b></div>
 <svg class="ms-graph" viewBox="-4 0 298 99" role="img" aria-label="30日間の累積活動EXPの推移"><path d="M0,8h290 M0,50h290 M0,92h290" stroke="#978866" fill="none" opacity=".5"/>
 <polygon points="0,92 ${line} 290,92" fill="#80dac632"/><polyline points="${line}" stroke="#ffdb82" stroke-linejoin="round" stroke-width="2.5" fill="none"/></svg>
 <div class="between small"><span>${dates[0].slice(5)}</span><span>${d.slice(5)}</span></div>`
}
function records(s){
 let m=s.missions,d=date&&date<=day()?date:day(),month=d.slice(0,7),v=read(m,d),first=month+'-01',after=move(month,1)+'-01',n=(Date.parse(after)-Date.parse(first))/D,offset=(new Date(first).getUTCDay()+6)%7,
 r=rank(m,month),week=Array.from({length:7},(_,i)=>add(d,i-6)),top=Math.max(60,...week.map(a=>points(read(m,a)))),sum=week.reduce((a,b)=>a+minutes(read(m,b)),0)
 return `<div class="panel stack ms-hero"><div class="between"><h2>月間ランク</h2><span class="tag">${month}</span></div>
 <div class="between"><b class="ms-num">${r.name}</b><span class="gold">${r.rp} RP</span></div>
 ${bar(r.rp,r.next||r.rp)}<details class="small muted"><summary>${r.next?'次のランクまで '+(r.next-r.rp)+' RP':'最高ランク'} ・ 集計方法</summary>任務と時間の合計が40・60・80・100 EXP以上で +5・20・35・50 RP。40未満は翌朝5時に −10、20未満は −20。休養日は変動なし。月末の成績は過去の月でも見られます。</details></div>
 <div class="panel stack"><div class="between">${btn('month','‹','ms-move',-1,month<=firstDay(m).slice(0,7))}<b>${month.replace('-','年 ')}月</b>${btn('month','›','ms-move',1,month>=RA.month())}</div>
 <div class="ms-cal">${[...'月火水木金土日'].map(n=>'<small>'+n+'</small>').join('')}${'<span></span>'.repeat(offset)}
 ${range(1,n,i=>{let k=add(first,i-1),a=read(m,k);return btn('date',i,(k===d?'active ':'')+(a.rest?'ms-off':clear(a)?'ms-good':points(a)||a.logs.length||a.note?'ms-dot':''),k,k>day()||k<m.since&&!m.days[k])})}</div>
 <div class="between small"><span class="gold">● 達成</span><span style="color:#79e1dd">● 記録</span><span class="muted">休 休養</span>${btn('date','今日','',day())}</div></div>
 <section class="panel stack"><div class="between"><h2>${d.slice(5)} の記録</h2><b class="gold">${points(v)} EXP</b></div>
 <span>${v.rest?'休養日 ・ ':''}任務 ${v.tasks.length}件 ・ 集中 ${amount(minutes(v))} ・ 学院 ${qCount(s,d)}問</span>
 ${logList(v)}
 ${v.tasks.map(t=>'<div class="between small"><span>'+esc(t.name)+'</span><b>+'+t.xp+'</b></div>').join('')}
 ${clear(v)&&!v.chest?btn('daily','この日の宝箱を受け取る','primary wide',d):''}
 ${v.screen!=null?'<small>娯楽スマホ '+v.screen+'分</small>':''}<p class="ms-journal">${esc(v.note||'まだ振り返りがありません')}</p>
 ${btn('journal',ic('scroll')+' 振り返り・スマホ時間を記録','wide',d)}</section>
 <section class="panel stack"><div class="tabs">${btn('chart','7日間',chart==='week'?'active':'','week')}${btn('chart','30日間',chart==='month'?'active':'','month')}</div>
 ${chart==='month'?'<h3>累積の活動EXP</h3>'+timeline(m,d):`<div class="between"><h3>直近7日の獲得EXP</h3><span class="small">計 ${amount(sum)}</span></div>
 <div class="ms-chart">${week.map(k=>{let x=points(read(m,k));return '<div><b>'+x+'</b><i style="height:'+Math.max(2,84*x/top)+'px"></i>'+k.slice(5)+'</div>'}).join('')}</div>`}<small class="muted">選択した日までの任務と集中時間が対象です。</small></section>
 <div class="grid">${go('missions','任務')}${go('growth','能力と成長')}</div>`
}
function choose(s,id){chosen=id;RA.go('timer')}
function confirmStep(s,id){
 let [gid,i]=id.split(':'),g=query(s.missions.goals,gid),t=g?.steps[i]
 check(t&&!t.done&&!g.cleared&&!g.hidden)
 RA.confirm('工程を完了',t.name+' を達成済みにしますか？',s=>{
  let g=query(s.missions.goals,gid),t=g?.steps[i]
  check(t&&!t.done&&!g.cleared&&!g.hidden);t.done=true
  if(g.steps.every(x=>x.done)){
   g.cleared=day();RA.award(s,{xp:100,items:{token:2},ability:'action'},'大型目標達成 '+g.name);RA.sound('win')
  }else{RA.sound('hit');RA.toast('目標に一歩近づきました')}
 })
}
function act(s,cmd,id){
 let m=s.missions,t=m.timer,v=read(m),now=todayMs()
 switch(cmd){
  case 'close':RA.close();break
  case 'tab':tab=id;break
  case 'done':{
   let a=query(tasks(s),id);check(a&&!query(v.tasks,id)&&!target(s,id,v),'任務を確認してください')
   write(m).tasks.push({...a});RA.award(s,{xp:a.xp,ability:a.ability},a.name);break
  }
  case 'rest':write(m).rest=!v.rest;RA.toast(read(m).rest?'活動日に戻しました':'休養日にしました');break
  case 'daily':daily(s,id||day());break
  case 'period':{
   check(['week','month'].includes(tab))
   let a=periods(s,tab).list.find(x=>x.key===id)
   check(a&&a.n>=a.k&&!m.claims[id]);m.claims[id]=day()
   RA.award(s,{xp:a.xp,items:{ore:tab==='week'?2:5},ability:'action'},a.name);RA.sound('reward');break
  }
  case 'event':{
   let e=event(s);check(id===e.key&&!e.got&&e.n>=e.k)
   m.claims[id]=day();RA.award(s,{items:{book:2,token:3}},e.name);RA.sound('reward');break
  }
  case 'short':RA.modal('すきま時間の任務','<div class="stack">'+shortTasks.map(([n,name],i)=>btn('quick',n+'分 ・ '+name,'wide',i,m.custom.some(t=>t.id==='q'+day()+i))).join('')+'</div>');break
  case 'quick':{
   let qid='q'+day()+id,[,name,ability,xp]=shortTasks[id];check(!query(m.custom,qid),'追加済みです')
   m.custom.push({id:qid,name,ability,xp,date:day()});RA.close();RA.toast('今日の任務に追加しました');break
  }
  case 'add':RA.modal('自由任務を追加',`<div class="stack ms"><label>任務名<input id="ms-name" maxlength="80" placeholder="例　施工図を確認"></label>
   <label>育成する能力<select id="ms-ability">${options(G().abilities(s),'action')}</select></label>
   <label>報酬（1〜30 EXP）<input id="ms-xp" type="number" min="1" max="30" value="10"></label>
   <label>繰り返し<select id="ms-repeat"><option value="once">今日のみ</option><option value="all">毎日</option></select></label>
   ${btn('new','追加','primary wide')}</div>`);break
  case 'new':{
   let name=val('name'),ability=val('ability')
   check(name&&name.length<=80&&query(G().abilities(s),ability),'任務名と能力を指定してください')
   check(!tasks(s).some(t=>t.name===name),'同じ名前の任務があります')
   m.custom.push({id:uid(),name,ability,xp:num('xp',1,30),repeat:val('repeat')==='all',date:day()})
   RA.close();RA.toast('任務を追加しました');break
  }
  case 'manage':RA.modal('任務の整理','<div class="stack ms"><p>これまでの達成記録は残ります。</p>'+m.custom.filter(a=>!a.hidden&&(a.repeat||a.date===day())).map(a=>'<div class="between"><span>'+esc(a.name)+'</span>'+btn('remove','停止','danger',a.id)+'</div>').join('')+'</div>');break
  case 'remove':query(m.custom,id).hidden=true;RA.close();RA.toast('任務を停止しました');break
  case 'goal':RA.modal('大型目標を追加',`<div class="ms stack"><label>目標名<input id="ms-goal" placeholder="例　二級建築士に合格" maxlength="100"></label><label>目標日（任意）<input type="date" id="ms-due"></label>
   <label>工程を1行ずつ入力<textarea id="ms-steps" rows="6" maxlength="1500" placeholder="法規を1周する&#10;模試を受ける&#10;本試験で合格する"></textarea></label>${btn('saveGoal','大型目標を設定','primary wide')}</div>`);break
  case 'saveGoal':{
   let steps=val('steps').split('\n').map(x=>x.trim()).filter(Boolean).map(name=>({name,done:false})),name=val('goal')
   check(name&&steps.length>=2&&steps.length<=30,'目標名と2〜30行の工程を入力してください')
   m.goals.unshift({id:uid(),name,due:val('due'),steps});RA.close();break
  }
  case 'step':confirmStep(s,id);break
  case 'retire':RA.confirm('目標を非表示','この目標は今後進められなくなります。よろしいですか？',s=>{query(s.missions.goals,id).hidden=true});break
  case 'chart':chart=id;break
  case 'date':date=id;break
  case 'month':{
   let month=move((date||day()).slice(0,7),+id)
   date=month===RA.month()?day():month===firstDay(m).slice(0,7)?firstDay(m):startMonth(month);break
  }
  case 'journal':RA.modal(id+' の振り返り',`<div class="ms stack"><textarea rows="7" id="ms-journal" maxlength="900" placeholder="今日の成果、次に改善したいこと">${esc(read(m,id).note)}</textarea><label>娯楽のスマホ利用時間（分・任意）<input id="ms-screen" type="number" inputmode="numeric" min="0" max="1440" value="${esc(read(m,id).screen??'')}"></label>${btn('saveJournal','保存する','primary wide',id)}</div>`);break
  case 'saveJournal':check(id<=day()&&/^\d{4}-\d\d-\d\d$/.test(id),'不正な日付です');write(m,id).screen=val('screen')?num('screen',0,1440):null;write(m,id).note=val('journal');RA.close();RA.toast('振り返りを保存しました');break
  case 'choose':choose(s,id);break
  case 'chooseDuration':chosen=val('field');duration=+id;break
  case 'start':{
   check(!t,'すでに計測中です');chosen=val('field');duration=num('duration',1,720)
   m.timer={...field(s,chosen),start:now,end:now+duration*60000}
   RA.toast('集中を開始しました');break
  }
  case 'finish':{
   check(t,'計測中のタイマーがありません')
   record(s,t,Math.min(now,t.end));m.timer=null;break
  }
  case 'cancel':{
   check(t,'タイマーがありません')
   RA.confirm('計測を中止','経過時間を記録せずに終了しますか？',s=>{check(s.missions.timer?.start===t.start,'タイマーが更新されました');s.missions.timer=null});break
  }
  case 'manual':{
   check(!t,'集中タイマーを終了してください')
   chosen=val('field')
   RA.modal('時間を手動記録',`<div class="ms stack"><label>取り組んだ分野<select id="ms-entry">${options(G().fields(s),chosen)}</select></label>
    <label>終了日時（日本時間）<input type="datetime-local" id="ms-end" min="${wall(now-D*7)}" max="${wall(now)}" value="${wall(now)}"></label>
    <label>取り組んだ分数（最大720分）<input type="number" inputmode="numeric" id="ms-man" min="1" max="720" value="30"></label>
    <small class="muted">直近7日以内。登録済みの時間帯は使えません。日本時間の5時をまたぐと日別に分けて記録されます。</small>
    ${btn('preview','時間を確認','primary wide')}</div>`);break
  }
  case 'preview':{
   let end=Date.parse(val('end')+':00+09:00'),n=num('man',1,720),begin=end-n*60000,rec={...field(s,val('entry')),start:begin}
   check(!t&&end<=Date.now()&&begin>=now-7*D,'過去7日以内の有効な時間を指定してください')
   for(let cur=begin;cur<end;cur=start(add(day(cur),1))){
    let conflict=read(m,day(cur)).logs.find(l=>begin<l.end&&end>l.start)
    check(!conflict,'重複しています。登録済み '+clock(conflict?.start||now)+'〜'+clock(conflict?.end||now))
   }
   RA.close()
   RA.confirm('時間の確定',rec.name+'　'+wall(begin).replace('T',' ')+' 〜 '+wall(end).replace('T',' ')+'（'+n+'分）を登録します。確定後は変更できません。',s=>{
    check(!s.missions.timer,'先にタイマーを終了してください');record(s,rec,end,true);chosen=rec.field
   });break
  }
 }
}
function render(s){
 let tabs=[['day','日次'],['week','週次'],['month','月次'],['goal','大型目標']]
 return '<div class="ms stack">'+(RA.route==='timer'?timer(s):RA.route==='records'?records(s):
 '<div class="tabs">'+tabs.map(([key,name])=>btn('tab',name,tab===key?'active':'',key)).join('')+'</div>'+
 (tab==='day'?dailyBoard(s):tab==='goal'?goals(s):periodBoard(s)))+'</div>'
}
function valid(m){
 let str=x=>typeof x==='string',obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),
  id=x=>str(x)&&/^[a-zA-Z0-9_-]+$/.test(x),
  dt=x=>str(x)&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&add(x,0)===x,
  task=x=>obj(x)&&id(x.id)&&str(x.name)&&str(x.ability)&&Number.isInteger(x.xp)&&x.xp>=1&&x.xp<=30,
  log=x=>obj(x)&&str(x.name)&&str(x.field)&&Number.isSafeInteger(x.start)&&Number.isSafeInteger(x.end)&&x.end>x.start&&x.end-x.start<=D
 return obj(m)&&dt(m.since)&&obj(m.days)&&obj(m.claims)&&Array.isArray(m.custom)&&m.custom.every(x=>task(x)&&dt(x.date))&&
  Array.isArray(m.goals)&&m.goals.every(g=>id(g?.id)&&str(g.name)&&Array.isArray(g.steps)&&g.steps.every(t=>str(t?.name)&&typeof t.done==='boolean'))&&
  (m.timer===null||log(m.timer)&&str(m.timer.ability))&&Object.entries(m.days).every(([d,v])=>dt(d)&&obj(v)&&(v.screen==null||Number.isInteger(v.screen)&&v.screen>=0&&v.screen<=1440)&&str(v.note)&&typeof v.rest==='boolean'&&typeof v.chest==='boolean'&&
   Array.isArray(v.tasks)&&v.tasks.every(task)&&Array.isArray(v.logs)&&v.logs.every(l=>log(l)&&l.start>=start(d)&&l.end<=start(d)+D)&&
   v.logs.slice().sort((a,b)=>a.start-b.start).every((l,i,a)=>!i||a[i-1].end<=l.start))
}
RA.modules.missions={init,render,act,tick,valid,today,counts,choose,running:s=>Boolean(s.missions.timer&&left(s.missions.timer))}
})()
