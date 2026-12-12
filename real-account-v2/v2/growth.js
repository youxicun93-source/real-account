(() => {
'use strict';
// Index order is shared with the combat sprites and skill tables.
const jobs = [
 ['剣士',1.04,.96,'踏み込み','蒼天斬','短期決戦',[]],
 ['騎士',.92,1.0833,'堅陣','城壁の誓い','防御',[]],
 ['盗賊',1.02,.98,'双影','月渡り','連撃',[]],
 ['魔術師',1.05,.95,'解紋','星図展開','弱体・解除',[]],
 ['聖騎士',1.1865,1.6867,'誓盾','白門','防御反撃',[0,1]],
 ['剣聖',1.728,1.1579,'一閃','断空','瞬間火力',[0,2]],
 ['魔法剣士',1.60272,1.25,'刻印','刻印解放','刻印と追撃',[0,3]],
 ['守護者',1.1124,1.8,'見切り','影の砦','受け流し',[1,2]],
 ['聖導士',1.16688,1.71084,'祈り','暁の鐘','回復と解除',[1,3]],
 ['幻術師',1.53912,1.28889,'残像','鏡界','追加攻撃',[2,3]]
];
const axes = ['arch','life','action','solve','mind','spirit','trust'];
const portraits = ['リネ','セルマ','オルド','テオ','カイ','ミラ','レン','ノア','イリス','レオ','ユナ','ソラ'];
const defaults = [
 ['plan','建築計画',0],['law','建築法規',0],['structure','建築構造',0],['build','建築施工',0],
 ['sport','運動',2],['life','生活習慣',1],['work','仕事',3],['talk','対話',6],
 ['read','読書',4],['lang','語学',4],['art','創作',3],['rest','休養',5]
];
const roles=['攻撃','防御','補助'];
const trees=[
 ['武勇','sword','攻撃','会心率','連撃率'],
 ['守護','shield','最大HP','被害軽減','自然回復'],
 ['叡智','book','技威力','奥義威力','奥義威力Ⅱ']
];
function init(){
 return {
   abilities:['建築力','生活力','実行力','解決力','知力','精神力','信頼力'].map((name,i)=>({name,id:axes[i],xp:0,archived:false})),
   fields:defaults.map(([id,name,a],art)=>({id,name,ability:axes[a],kind:art<4||art===8||art===9?'sage':'hero',art,role:art%3,minutes:0,archived:false})),
   job:0,jxp:Array(10).fill(0),unlocked:jobs.map((_,i)=>i<4),inherit:-1,reserve:0,
   trainedDays:{},wonDays:{},wins:0,main:[],sub:[],tree:[0,0,0],title:0,claimed:[0]
 };
}
const active=x=>!x.archived;
const fields=s=>s.growth.fields.filter(active),abilities=s=>s.growth.abilities.filter(active);
const cap=i=>i<4?800:1800;
const stage=f=>Math.min(5,Math.floor(f.minutes/600));
const master=(g,i)=>g.jxp[i]>=cap(i);
const eligible=(g,i)=>jobs[i][6].every(k=>master(g,k));
const xpCost=n=>15*n*n;
const jobLv=(g,i)=>1+Math.floor((i<4?19:29)*g.jxp[i]/cap(i));
const sp=s=>RA.level(s)-1+3*Math.floor(RA.level(s)/10)-s.growth.tree.reduce((a,b)=>a+b,0);
function requireOK(cond,msg='データを再確認してください'){if(!cond)throw Error(msg)}
function gain(s,xp,ability){
 const a=s.growth.abilities.find(x=>x.id===ability);
 if(a && Number.isFinite(xp))a.xp=Math.max(0,a.xp+xp)
}
// Bank overflow so the player need not interrupt a focus session to switch jobs.
function addJXP(g,n){
 const i=g.job,used=Math.min(cap(i)-g.jxp[i],n)
 g.jxp[i]+=used
 if(!g.jxp.every((v,j)=>v>=cap(j)))g.reserve+=n-used
 if(used>0&&master(g,i))RA.toast(jobs[i][0]+'を極めました')
}
function train(s,fieldId,minutes,day=RA.day()){
 if(!Number.isInteger(minutes)||minutes<=0)return;
 const g=s.growth,f=g.fields.find(x=>x.id===fieldId)
 if(f){
   const prev=stage(f);f.minutes+=minutes
   if(stage(f)>prev)RA.toast(f.name+'・'+portraits[f.art]+'　'+['','編成解放','第二段階','第三段階','第四段階','完全解放'][stage(f)])
 }
 const used=g.trainedDays[day]||0,credit=Math.min(60-used,minutes)
 g.trainedDays[day]=used+credit
 addJXP(g,credit)
}
function victory(s,count=1){
 const g=s.growth,d=RA.day();g.wins+=count
 if(!g.wonDays[d]){g.wonDays[d]=true;addJXP(g,10)}
}
function unlock(s,i){
 const g=s.growth
 requireOK(i>=4&&i<10&&eligible(g,i),'前提職を極めてください')
 g.unlocked[i]=true
}
function rates(g,i){
 const [,aa,hh]=jobs[i],score=i<4?10:15+5*g.jxp[i]/1800;
 const m=Math.sqrt(score/(10*aa*hh))
 return {atk:aa*m,hp:hh*m,score}
}
function stats(s){
 const g=s.growth, job=g.job, j=rates(g,job)
 const out={...j,job,jobName:jobs[job][0],jobLevel:jobLv(g,job),inherit:g.inherit,trained:0,title:titles[g.title]?.[0]||titles[0][0]}
 const [a,b,c]=g.tree,part=(n,l)=>Math.max(0,Math.min(20,n-l*20))/20
 let bonus=0,sub=0
 out.crit=part(a,1)*.05;out.da=part(a,2)*.05;out.guard=part(b,1)*.03;out.heal=Math.floor(part(b,2)*10)
 out.skill=part(c,0)*.10;out.ougi=part(c,1)*.05+part(c,2)*.05
 for(const f of g.fields){
   if(!stage(f))continue
   if(g.main.includes(f.id)){
     out.trained++
     bonus+=(4+stage(f))/100
     if(f.role===0)out.crit+=stage(f)*.004
     if(f.role===1)out.guard+=stage(f)*.004
     if(f.role===2)out.ougi+=stage(f)*.006
   }else if(g.sub.includes(f.id))sub+=stage(f)*.0004
 }
 out.atk*= (1+bonus)*(1+sub)*(1+.05*part(a,0))
 out.hp*= (1+bonus)*(1+sub)*(1+.05*part(b,0))
 return out
}
const titles=[
 ['旅立ちの朝','最初の称号',()=>true],
 ['最初の一歩','Lv.2 に到達',s=>RA.level(s)>=2],
 ['日々の礎','任務を累計10件達成',(_,c)=>c.done>=10],
 ['静かな炎','集中・活動を累計60分記録',(_,c)=>c.minutes>=60],
 ['城下の剣','戦闘に10回勝利',s=>s.growth.wins>=10],
 ['約束を守る人','長期目標を1件達成',(_,c)=>c.goals>=1],
 ['時を紡ぐ者','最初の賢者・英雄を解放',s=>s.growth.fields.some(stage)],
 ['一芸の達人','いずれかのジョブを極める',s=>s.growth.jxp.some((v,i)=>v===cap(i))],
 ['試練を超えし者','上位職を1つ解放',s=>s.growth.unlocked.slice(4).some(Boolean)],
 ['信頼の灯','任務を累計100件達成',(_,c)=>c.done>=100],
 ['王都の守り手','Lv.50 に到達',s=>RA.level(s)>=50],
 ['星の継承者','いずれかの分野を50時間育成',s=>s.growth.fields.some(f=>stage(f)===5)],
 ['十の道を征く者','全ジョブを極める',s=>s.growth.jxp.every((v,i)=>v===cap(i))],
 ['明日を築く者','Lv.100 に到達',s=>RA.level(s)>=100]
]
function badgeReady(s,i){return s.growth.claimed.includes(i)||titles[i][2](s,RA.modules.missions?.counts?.(s)||{})}
let page='growth',filter='all',showArchive=false;
const esc=x=>RA.escape(String(x)), ico=(k,n=18)=>RA.icon(k,n)
const btn=(act,id,label,cls='',disabled=false)=>`<button type="button" class="${cls}" data-act="${act.includes(':')||act==='go'?act:'growth:'+act}" data-id="${esc(id)}" ${disabled?'disabled':''}>${label}</button>`
const bar=(v,limit)=>`<div class="bar"><i style="width:${Math.max(0,Math.min(100,v/limit*100))}%"></i></div>`
const sprite=i=>`<span class="gr-sprite" aria-hidden="true" style="background-image:url('assets/hero${i}.png')"></span>`
const roleName=f=>f.kind==='sage'?'賢者':'英雄'
const art=(f,large=false)=>`<span class="gr-art ${stage(f)===5?'complete':!stage(f)?'locked':''} ${large?'large':''}"><img alt="" src="assets/ally${f.art}.webp">${!stage(f)?ico('lock',20):''}</span>`
const fmt=m=>Math.floor(m/60)+'時間'+(m%60?m%60+'分':'')
const fieldName=f=>esc(f.name)+'の'+roleName(f)
const pct=r=>+(100*r).toFixed(2)+'%'
function overview(s){
 const g=s.growth,lv=RA.level(s),v=stats(s)
 return `<section class="panel gr-hero">${sprite(g.job)}<div><small class="gold">${ico('trophy',14)} ${v.title}</small>
 <h2>Lv.${lv}　${v.jobName}</h2>
 ${bar(lv===100?1:s.xp-xpCost(lv-1),lv===100?1:xpCost(lv)-xpCost(lv-1))}
 <div class="between small"><span>累計 ${s.xp.toLocaleString()} EXP</span><span>${lv===100?'MAX':'次まで '+(xpCost(lv)-s.xp)}</span></div></div></section>
 <div class="grid">${btn('go','jobs',ico('sword')+' ジョブ')}${btn('go','allies',ico('person')+' 賢者・英雄')}</div>`
}
function skills(s){
 const g=s.growth
 return `<section class="panel stack"><div class="between"><h2>スキルツリー</h2><strong class="gold">${sp(s)} SP</strong></div>
 <div class="muted small">Lv.上昇で1 SP、10レベルごとに追加3 SP。1段階に20 SPで次の段階へ進みます。</div>
 <div class="gr-branches">${trees.map(([name,icon,...perks],i)=>`<div class="gr-branch"><div>${ico(icon,26)}<h3>${name}</h3></div>
 ${perks.map((p,k)=>`<div class="gr-node ${g.tree[i]>=20*k?'lit':''}"><strong>${p}</strong><br>+${[[5,5,5],[5,3,10],[10,5,5]][i][k]}${i===1&&k===2?'':'%'}${bar(g.tree[i]-20*k,20)}<small>${Math.max(0,Math.min(20,g.tree[i]-20*k))} / 20</small></div>`).join('')}
 ${btn('tree',i,g.tree[i]===60?'MAX':'＋1 SP','wide',g.tree[i]===60||sp(s)<1)}${sp(s)>=5?btn('tree5',i,'＋5 SP','wide',g.tree[i]>55):''}</div>`).join('')}</div>
 <div class="small muted">表示は各段階の最大効果。自然回復は毎ターンの回復量。振り直しは無料です。</div>
 ${btn('reset','','SPを振り直す','wide',!g.tree.some(Boolean))}</section>`
}
function awards(s){
 const g=s.growth,counts=RA.modules.missions?.counts?.(s)||{}
 return `<section class="panel stack"><div class="between"><h2>実績と称号</h2><span class="gold">${g.claimed.length} / ${titles.length}</span></div>
 <p class="muted small">達成した実績から称号を受け取って設定できます。</p>
 ${titles.map(([title,what,test],i)=>{
 const owned=g.claimed.includes(i),ready=owned||test(s,counts)
 return `<div class="between gr-line"><div><strong class="${ready?'gold':'muted'}">${ico(ready?'trophy':'lock',15)} ${title}</strong><div class="small">${what}</div></div>${btn('title',i,g.title===i?'設定中':owned?'設定':ready?'受取':'未達',ready&&!owned?'primary':'',!ready||g.title===i)}</div>`}).join('')}</section>`
}
function abilitiesPage(s){
 const g=s.growth
 return `<section class="panel stack"><div class="between"><h2>現実の能力</h2>${btn('newAbility','','＋ 追加')}</div>
 ${g.abilities.filter(a=>active(a)||showArchive).map(a=>{
  const lv=Math.floor(Math.sqrt(a.xp/20))+1
  return `<div class="row gr-axis"><div><div class="between"><strong>${esc(a.name)} ${a.archived?'・休止':''}</strong><span class="gold">Lv.${lv}</span></div>${bar(a.xp-20*(lv-1)**2,20*(2*lv-1))}<div class="small muted">累計 ${a.xp} EXP　次まで ${20*lv**2-a.xp}</div></div>${btn('ability',a.id,'編集')}</div>`}).join('')}
 ${g.abilities.some(x=>x.archived)?btn('archive','',showArchive?'休止中を隠す':'休止中も表示'):''}
 <div class="small muted">関連する任務や活動で得た経験値を記録。戦闘用の能力値はジョブ・編成・スキルで決まります。</div>
 ${btn('go','records',ico('growth')+' 成長記録を開く','wide')}</section>`
}
function jobCard(g,i){
 const [name,,,skill,,,pair]=jobs[i],ok=g.unlocked[i],clear=master(g,i)
 return btn('job',i,`${sprite(i)}<span class="gr-info"><strong>${name}</strong><span>${ok?clear?'MASTER':'Lv.'+jobLv(g,i)+'　'+skill:eligible(g,i)?'試験に挑戦':pair.map(k=>jobs[k][0]).join('＋')}</span>${bar(ok?g.jxp[i]:pair.filter(k=>master(g,k)).length,ok?cap(i):2)}</span>`,'gr-job '+(g.job===i?'current':'')+(ok?'':' pending'))
}
function jobPage(s){
 const g=s.growth,v=stats(s)
 return `<section class="panel stack"><div class="gr-hero">${sprite(g.job)}<div><div class="between"><h2>${v.jobName} Lv.${v.jobLevel}</h2><strong class="tag">総合 ${+v.score.toFixed(1)}</strong></div>
 ${bar(g.jxp[g.job],cap(g.job))}<div class="small">習熟 ${g.jxp[g.job]} / ${cap(g.job)}　余剰 ${g.reserve}</div></div></div>
 <div class="small gold">本日の習熟　活動 ${g.trainedDays[RA.day()]||0}/60　初勝利 ${g.wonDays[RA.day()]?10:0}/10</div><div class="muted small">活動1分で1点（1日60点まで）＋初勝利10点。極めた後の余剰は次の職へ自動で移ります。</div>
 ${btn('inherit','','継承技　'+(g.inherit===-1?'未設定':jobs[g.inherit][3])+'　›','wide')}</section>
 <h2>初期ジョブ</h2><div class="grid">${jobs.slice(0,4).map((_,i)=>jobCard(g,i)).join('')}</div>
 <h2>上位ジョブ</h2><div class="muted small">対応する2職を極め、転職試験に合格すると解放。</div><div class="grid">${jobs.slice(4).map((_,i)=>jobCard(g,i+4)).join('')}</div>`
}
function jobDetail(s,i){
 const g=s.growth,[name,,,skill,ult,desc,pair]=jobs[i],v=rates(g,i),ok=g.unlocked[i]
 RA.modal(name,`<div class="stack gr">
 <div class="gr-hero">${sprite(i)}<div><strong>${desc}</strong><p>総合力 ${+v.score.toFixed(2)}　${i<4?'':'最大20'}</p>
 <div class="small">火力 ×${v.atk.toFixed(2)}　耐久 ×${v.hp.toFixed(2)}</div></div></div>
 <div class="panel">固有技　${skill}<br>奥義　　${ult}<br>習熟　　${g.jxp[i]} / ${cap(i)}</div>
 ${!ok?`<div>前提職　${pair.map(k=>jobs[k][0]+(master(g,k)?' ✓':' '+g.jxp[k]+'/800')).join('・')}</div>
 <div class="small muted">貸与装備で挑戦。再挑戦は無料です。</div>${btn('trial',i,'転職試験へ','primary',!eligible(g,i))}`:btn('switch',i,i===g.job?'現在のジョブ':'この職に変更','primary',i===g.job)}
 </div>`)
}
function groupStatus(g,f){
 return g.main.includes(f.id)?'メイン':g.sub.includes(f.id)?'サブ':stage(f)?roles[f.role]:''
}
const fullName=f=>fieldName(f)+' '+portraits[f.art]
function allyPage(s){
 const g=s.growth,roster=g.fields.filter(f=>filter==='archived'?f.archived:!f.archived&&(filter==='all'||filter===f.kind))
 const party=(key,title,max)=>`<div class="gr-party"><span>${title} <strong>${g[key].length}/${max}</strong></span>
 ${Array.from({length:max},(_,i)=>{
  const f=g.fields.find(x=>x.id===g[key][i])
  return f?btn('field',f.id,art(f),'gr-slot'):btn('pick',key,ico('plus'),'gr-slot')
 }).join('')}</div>`
 return `<section class="panel stack">
 <div class="between"><h2>継承者の編成</h2>${btn('newField','','＋ 分野')}</div>
 ${party('main','メイン',3)}${party('sub','サブ',5)}
 <div class="muted small">1分野につき累計10時間で肖像・編成を解放。以後10時間ごとに強化し、50時間で完全解放。</div>
 </section>
 <div class="tabs">${[['all','全て'],['sage','賢者'],['hero','英雄'],['archived','休止中']].map(([key,title])=>btn('filter',key,title,key===filter?'active':'')).join('')}</div>
 <div class="grid">${roster.map(f=>btn('field',f.id,`
 ${art(f,true)}<span class="gr-info"><small>${fieldName(f)}</small>
 <span class="between"><strong>${portraits[f.art]}</strong><small>${groupStatus(g,f)}</small></span>
 ${bar(f.minutes,stage(f)===5?3000:600*(stage(f)+1))}
 <span>${stage(f)===5?'完全解放':fmt(f.minutes)+' / '+(stage(f)+1)*10+'h'}</span></span>`,'gr-person')).join('')}</div>
 ${!roster.length?'<div class="panel muted">該当する分野はありません。</div>':''}`
}
function detail(s,f){
 const g=s.growth,x=stage(f),goal=600*Math.min(5,x+1),role=f.role
 RA.modal(portraits[f.art],`<div class="stack gr">
 <div class="row">${art(f,true)}<div><strong>${fieldName(f)}</strong><p class="gold">${x===5?'完全解放':x?'第'+x+'段階':'肖像未解放'}</p><div class="small">${fmt(f.minutes)}${x!==5?'　次まで '+fmt(goal-f.minutes):''}</div>${bar(f.minutes,goal)}</div></div>
 ${x?`<div class="panel small">メイン　攻撃・耐久 ＋${4+x}%<br>役割　${['会心率','被害軽減','奥義威力'][role]} ＋${pct((role===2 ? .006 : .004)*x)}<br>サブ　攻撃・耐久 ＋${pct(.0004*x)}</div>
 <div class="tabs">${roles.map((r,i)=>btn('role',f.id+':'+i,r,i===role?'active':'')).join('')}</div>
 <div class="grid">${['main','sub'].map((key,index)=>btn('place',key+':'+f.id,g[key].includes(f.id)?'外す':['メインへ','サブへ'][index],g[key].includes(f.id)?'':'primary')).join('')}</div>`
 :'<div class="small muted">タイマーまたは手動入力で、この分野に取り組んだ時間を記録しましょう。</div>'}
 ${!f.archived?btn('train',f.id,ico('clock')+' この分野を記録','wide'):''}
 ${btn('editField',f.id,'分野の設定','wide')}
 </div>`)
}
function editor(s,f,type){
 const isField=type==='field',id=f?.id||''
 const opts=isField?s.growth.abilities.filter(a=>active(a)||a.id===f?.ability):[]
 RA.modal((isField?'活動分野':'能力')+(f?'の設定':'を追加'),`<div class="stack gr">
 <label>名称<input id="gr-name" maxlength="24" value="${esc(f?.name||'')}" placeholder="${isField?'例　施工管理技士':'例　交渉力'}"></label>
 ${isField?`<label>区分<select id="gr-kind"><option value="sage">勉強・賢者</option><option value="hero" ${f?.kind==='hero'?'selected':''}>勉強以外・英雄</option></select></label>
 <label>関連する能力<select id="gr-axis">${opts.map(a=>`<option value="${esc(a.id)}" ${a.id===f?.ability?'selected':''}>${esc(a.name)}${a.archived?'（休止中）':''}</option>`).join('')}</select></label>`:''}
 <div class="muted small">${f?'名称を変えても記録は残ります。休止すると新規の候補から外れます。':'既存の記録とは別に、ゼロから開始します。'}</div>
 ${btn(isField?'saveField':'saveAbility',id,'保存','primary')}
 ${f?btn(isField?'archiveField':'archiveAbility',id,f.archived?'再開する':'休止する'):''}
 </div>`)
}
const find=(g,id,type='fields')=>{const x=g[type].find(a=>a.id===id);requireOK(x,'対象が見つかりません');return x}
function switchJob(g,i){
 requireOK(g.unlocked[i],'未解放の職です')
 g.job=i;if(g.inherit===i)g.inherit=-1
 const saved=g.reserve;g.reserve=0;addJXP(g,saved)
}
function render(s){
 const r=RA.route
 const subnav=btn('go','growth','‹　成長に戻る','wide')
 if(r==='jobs'||r==='allies')return `<div class="gr stack">${subnav}${r==='jobs'?jobPage(s):allyPage(s)}</div>`
 const tabs=[['growth','能力'],['tree','スキルツリー'],['awards','実績・称号']]
 return `<div class="gr stack">${overview(s)}<div class="tabs">${tabs.map(([id,t])=>btn('tab',id,t,page===id?'active':'')).join('')}</div>
 ${page==='tree'?skills(s):page==='awards'?awards(s):abilitiesPage(s)}</div>`
}
function act(s,cmd,id){
 const g=s.growth,i=+id
 switch(cmd){
  case 'tab':page=id;break
  case 'tree':case 'tree5':{const amount=cmd==='tree'?1:5;requireOK(sp(s)>=amount&&g.tree[i]+amount<=60,'使用できるSPがありません');g.tree[i]+=amount;RA.sound('reward');break}
  case 'reset':RA.confirm('SPの振り直し','3系統すべてのSPを未使用に戻します。',z=>{z.growth.tree=[0,0,0]});break
  case 'title':requireOK(badgeReady(s,i),'未達成の実績です');if(!g.claimed.includes(i)){g.claimed.push(i);RA.sound('reward')}g.title=i;RA.toast('称号「'+titles[i][0]+'」を設定しました');break
  case 'archive':showArchive=!showArchive;break
  case 'ability':editor(s,find(g,id,'abilities'),'ability');break
  case 'newAbility':editor(s,null,'ability');break
  case 'editField':editor(s,find(g,id),'field');break
  case 'newField':editor(s,null,'field');break
  case 'train':RA.close();RA.modules.missions.choose(s,id);break
  case 'filter':filter=id;break
  case 'field':detail(s,find(g,id));break
  case 'job':jobDetail(s,i);break
  case 'trial':requireOK(i>=4&&eligible(g,i)&&!g.unlocked[i]);RA.close();RA.modules.battle.trial(s,i);break
  case 'switch':switchJob(g,i);RA.close();RA.toast(jobs[i][0]+'に変更しました');break
  case 'inherit':
   RA.modal('技を1つ継承',`<div class="stack"><div class="muted small">現在のジョブ以外で極めた初期職の技を継承できます。</div>
   ${jobs.slice(0,4).map(([name,,,skill],k)=>btn('set',k,name+'　'+skill+(g.job===k?'（現在の職）':master(g,k)?'':'（未習得）'),g.inherit===k?'primary':'',!master(g,k)||g.job===k)).join('')}
   ${btn('set','-1','継承を外す')}</div>`);break
  case 'set':
   requireOK(i===-1||(i>=0&&i<4&&i!==g.job&&master(g,i)));g.inherit=i;RA.close();break
  case 'saveField':case 'saveAbility':{
   const isField=cmd==='saveField',key=isField?'fields':'abilities',val=k=>document.getElementById('gr-'+k).value.trim(),name=val('name')
   requireOK(name&&name.length<=24,'名称を1〜24文字で入力してください')
   requireOK(!g[key].some(x=>x.id!==id&&x.name===name),'同じ名称が登録されています')
   let x=id?find(g,id,key):{id:'add'+Date.now().toString(36)+'_'+g[key].length,archived:false}
   x.name=name
   if(isField){
    x.kind=val('kind');x.ability=find(g,val('axis'),'abilities').id
    if(!id){x.minutes=0;x.role=0;x.art=(x.kind==='sage'?[0,1,2,3,8,9]:[4,5,6,7,10,11])[g.fields.length%6]}
    filter=x.archived?'archived':'all'
   }else if(!id)x.xp=0
   if(!id)g[key].push(x)
   RA.close();RA.toast('保存しました');break
  }
  case 'archiveAbility':case 'archiveField':{
   const isField=cmd==='archiveField',key=isField?'fields':'abilities',x=find(g,id,key)
   requireOK(x.archived||g[key].filter(active).length>1,'1つ以上は残してください')
   x.archived=!x.archived
   if(isField)filter=x.archived?'archived':'all'
   RA.close();RA.toast(x.archived?'休止しました':'再開しました');break
  }
  case 'role':{
   const [fid,r]=id.split(':'),x=find(g,fid)
   requireOK(roles[+r]&&stage(x));x.role=+r;detail(s,x);break
  }
  case 'pick':{
   const available=g.fields.filter(f=>stage(f)>0&&!g[id].includes(f.id))
   RA.modal(id==='main'?'メインに編成':'サブに編成',`<div class="stack">${available.map(f=>btn('place',id+':'+f.id,fullName(f)+'　'+groupStatus(g,f))).join('')||'累計10時間で編成可能になります。'}${btn('pickTimer','','活動を記録する')}</div>`);break
  }
  case 'pickTimer':RA.close();RA.go('timer');break
  case 'place':{
   const [key,fid]=id.split(':'),f=find(g,fid),remove=g[key].includes(fid)
   requireOK(stage(f)>0,'累計10時間で解放されます')
   requireOK(remove||g[key].length<(key==='main'?3:5),'空き枠がありません。先に1人外してください')
   for(const k of ['main','sub'])g[k]=g[k].filter(v=>v!==fid)
   if(!remove)g[key].push(fid)
   RA.close();break
  }
 }
}
function valid(g){
 const nat=n=>Number.isSafeInteger(n)&&n>=0
 const entries=v=>Array.isArray(v)&&v.some(active)&&new Set(v.map(x=>x.id)).size===v.length&&v.every(x=>typeof x.id==='string'&&/^[a-zA-Z0-9_-]+$/.test(x.id)&&typeof x.name==='string'&&x.name.trim().length>0&&x.name.length<=24&&typeof x.archived==='boolean')
 try{
  return entries(g.abilities)&&g.abilities.every(x=>nat(x.xp))&&entries(g.fields)&&g.fields.every(f=>nat(f.minutes)&&nat(f.art)&&f.art<12&&nat(f.role)&&f.role<3&&['sage','hero'].includes(f.kind)&&g.abilities.some(a=>a.id===f.ability))&&
   g.main.length<=3&&g.sub.length<=5&&Array.isArray(g.main)&&Array.isArray(g.sub)&&new Set([...g.main,...g.sub]).size===g.main.length+g.sub.length&&[...g.main,...g.sub].every(id=>g.fields.some(f=>f.id===id&&stage(f)))&&
   nat(g.job)&&g.job<10&&g.unlocked.length===10&&g.unlocked.every((v,i)=>typeof v==='boolean'&&(i<4?v:!v||eligible(g,i)))&&g.unlocked[g.job]&&g.jxp.length===10&&g.jxp.every((v,i)=>nat(v)&&v<=cap(i))&&nat(g.reserve)&&nat(g.wins)&&
   (g.inherit===-1||nat(g.inherit)&&g.inherit<4&&g.inherit!==g.job&&master(g,g.inherit))&&g.tree.length===3&&g.tree.every(n=>nat(n)&&n<=60)&&nat(g.title)&&g.title<titles.length&&Array.isArray(g.claimed)&&g.claimed.includes(g.title)&&g.claimed.every(v=>nat(v)&&v<titles.length)&&
   [g.trainedDays,g.wonDays].every(x=>x&&typeof x==='object'&&!Array.isArray(x))&&Object.values(g.trainedDays).every(n=>nat(n)&&n<=60)&&Object.values(g.wonDays).every(v=>v===true)
 }catch{return false}
}
RA.modules.growth={init,act,render,gain,train,victory,unlock,stats,abilities,fields,valid}
})()
