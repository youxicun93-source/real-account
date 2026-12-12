(() => {
'use strict';
const R=RA, icon=(...args)=>R.icon(...args), esc=x=>R.escape(String(x)), int=x=>Math.round(x).toLocaleString('ja-JP');
const levels=['通常','準高難度','高難度','最高難度'];
// region, region title, enemy, sprite, HP, attack, suggested main companions
const bosses=[
 [0,'白翼の門','見習いの翼竜',0,320,55,0],
 [0,'楡の小径','若葉の巨角獣',1,480,65,0],
 [0,'水門回廊','水を守る巨像',2,630,72,0],
 [0,'紺青の物見台','蒼穹の翼竜',0,800,75,0],
 [1,'高架水道','天空の翼竜',0,885,95,0],
 [1,'星影の林道','月光の巨角獣',1,1760,101,0],
 [1,'古都の石庭','眠れる巨像',2,1320,110,0],
 [1,'黄昏の尖塔','金冠の翼竜',0,4900,112,1],
 [2,'樹海の祭壇','森の巨角獣',1,8120,130,1],
 [2,'聖火の橋','焔の巨像',2,6840,133,1],
 [2,'祈りの丘','四季の巨角獣',1,10450,144,2],
 [2,'旧王宮','嵐を呼ぶ翼竜',0,8120,147,2],
 [3,'王都大聖堂','大聖堂の巨像',2,9770,166,2],
 [3,'星降る庭園','暁を喰う巨角獣',1,16500,171,3],
 [3,'天穹の玉座','永遠の翼竜',0,14350,152,3]
].map(([tier,place,name,sprite,hp,hit,need],id)=>({id,tier,place,name,sprite,hp,hit,need,ap:tier?10:5}));
const jobNames=['剣士','騎士','盗賊','魔術師','聖騎士','剣聖','魔法剣士','守護者','聖導士','幻術師'];
const skills=[
 ['踏み込み','追加の一撃'],['堅陣','次の被害を半減'],['双影','追加で2連撃'],['解紋','敵の強化を消し防御を崩す'],
 ['誓盾','受ける被害を軽減し反撃'],['一閃','連撃と奥義ゲージ加速'],['刻印','次の攻撃に追撃'],['見切り','敵の攻撃を一度回避'],
 ['祈り','弱体解除とHP回復'],['残像','追加攻撃と次の手の追撃']
];
const specials=['蒼天斬','城壁の誓い','月渡り','星図展開','白門','断空','刻印解放','影の砦','暁の鐘','鏡界'];
const trials=[
 [['guard','誓盾の構えで「ガード」'],['attack','守りを固めたまま「攻撃」で反撃']],
 [['skill','「一閃」で連撃を発生させる'],['ult','満ちたゲージで「断空」を放つ']],
 [['skill','「刻印」を刻む'],['attack','「攻撃」で追撃を発生させる']],
 [['skill','「見切り」で一撃をかわす']],
 [['skill','「祈り」で弱体を解除して回復']],
 [['skill','「残像」で攻撃回数の予兆を解除']]
];
const materials=['silver','horn','bell'], notes=['尾の薙ぎ払い','荊の拘束','大鐘の落下'], triggers=['飛翔突撃','根の結界','天井崩落'];
const hues=[0,33,-35,155,0,45,-16,95,0,-20,78,140,0,120,-22];
const frame=(who,id,style='')=>`<i aria-hidden="true" class="duel-${who}" style="background-image:url(assets/${who}${id}.png);${style}"></i>`;
const button=(cmd,id,label,cls='',disabled=false)=>`<button type="button" class="${cls}" data-act="battle:${cmd}" data-id="${esc(id)}" ${disabled?'disabled':''}>${label}</button>`;
const init=()=>({current:null,result:null,total:0,wins:{},best:{},week:{},history:[],normal:0,tier:0});
const M=()=>R.modules;
function stats(s){
 const g=M().growth.stats(s),w=M().gear.stats(s);
 const x={...g,revive:!!w.revive,cd:w.cd||0,gauge:w.gauge||0};
 for(const k of ['crit','da','skill','ougi','heal','guard','opening','ramp'])x[k]=(g[k]||0)+(w[k]||0);
 x.atk=Math.round((65+Math.min(64,(R.level(s)-1)*1.04))*g.atk*w.atk);
 x.hp=Math.round((700+Math.min(600,(R.level(s)-1)*10))*g.hp*w.hp);
 return x;
}
const stageLimit=b=>b.tier===3?40:30;
function fresh(s,e,job=-1){
 let p=job<0?stats(s):{job,jobName:jobNames[job],hp:1000,atk:200,inherit:-1};
 return {...e,trial:job>=0,p,turn:1,week:R.week(),health:e.hp,life:job===8?550:p.hp,bar:p.gauge||0,revive:p.revive,
  next:1,borrow:1,mark:0,ward:0,haste:0,regen:0,hex:job===8?2:0,fury:0,crack:0,forecast:null,half:false,log:[],rare:job<0&&e.tier===0&&Math.random()<.01,
  uid:Date.now().toString(36)+Math.random().toString(36).slice(2,8),auto:false};
}
function trial(s,job){
 if(!Number.isInteger(job)||job<4||job>9)throw Error('試験対象の職を選択してください');
 if(s.battle.current)throw Error('進行中の戦闘を終えてから受験してください');
 const t=trials[job-4],b=fresh(s,{...bosses[(job-4)%3],name:'試練の番人',place:jobNames[job]+'の試験',hp:t.length*500,hit:100,ap:0},job);
 b.log=[t[0][1]];s.battle.current=b;s.battle.result=null;R.close();R.go('battle');
}
function start(s,id){
 const e=bosses[id],d=s.battle;
 if(!e||d.current)throw Error('戦闘の状態を確認してください');
 R.pay(s,{ap:e.ap});
 let b=fresh(s,e);d.tier=e.tier;d.current=b;d.result=null;
 if(b.rare)b.name='稀少種・'+b.name;
 b.log.push(b.name+' が現れた');
 return b;
}
function prize(s,b){
 const d=s.battle,x=b.tier,items={},loot=[],k=materials[b.sprite],week=d.week[b.week]??=[0,0];
 d.wins[b.id]=(d.wins[b.id]||0)+1;
 d.best[b.id]=Math.min(d.best[b.id]||Infinity,b.turn);
 d.total++;
 if(!x){d.normal++;if(d.normal%10===0)items.book=1}
 else{
  items[k]=x;items.book=x===3?2:1;
  if(x===1||x===2){items.limit=1;items.badge=1}
  if(x===3)items.core=1;
 }
 const claim=x===3?++week[1]<=3:x===1?++week[0]<=1:b.rare;
 const ur=claim&&Math.random()<(x===3?.004:x===1?.001:.005);
 const r=Math.random(), lr=[.0003,.02,.08,.20][x],ssr=[.006,.25,.5,.9][x];
 const drop=rarity=>{
  const name=M().gear.drop(s,rarity,b.name);
  loot.push({rarity,name,uid:s.gear.bag.at(-1).id});
 };
 if(ur)drop('UR');
 if(r<lr)drop('LR');else if(r<ssr)drop('SSR');else if(x||r<.3)drop(x>1||r<.1?'SR':'R');
 return {gold:x?60:25,items,loot,rolls:claim?1:0};
}
function finish(s,b,status,pack=null){
 const d=s.battle;
 if(d.current!==b)return;
 d.current=null;
 if(b.trial&&status==='win')M().growth.unlock(s,b.p.job);
 if(pack){
  M().growth.victory(s,pack.count||1);
  R.award(s,{gold:pack.gold,items:pack.items},b.name+' 討伐'+(pack.count>1?' ×'+pack.count:''));
 }
 b.auto=false;d.result={...b,status,pack};
 if(!b.trial){
  d.history.unshift({at:Date.now(),name:b.name,id:b.id,status,turn:b.turn,count:pack?.count||1});
  d.history.length=Math.min(30,d.history.length);
 }
}
const pressure=b=>b.tier>=1?Math.min(.8,Math.max(0,b.turn-16)*(b.sprite===1?.08:.04)):0;
function omen(b,half=false){
 const multi=b.sprite===1;
 b.forecast={name:(half?triggers:notes)[b.sprite],left:multi?3:1,need:multi?3:0};
}
function test(s,b,act){
 const t=trials[b.p.job-4],step=t[b.turn-1];
 if(act!==step[0]){
  b.log.unshift('課題未達　'+step[1]);b.life=0;finish(s,b,'loss');return;
 }
 b.health-=500;b.bar=100;b.hex=0;b.life=1000;
 b.log.unshift('成功　'+step[1]);
 if(b.turn===t.length)finish(s,b,'win');
 else{b.log.unshift(t[b.turn][1]);b.turn++}
}
const rand=()=>.9+Math.random()*.2;
function turn(s,b,act){
 const p=b.p;
 if(b.trial)return test(s,b,act);
 const ult=act==='ult',skill=act==='skill',borrow=act==='borrow',guard=act==='guard',j=skill?p.job:borrow?p.inherit:-1;
 if((ult&&b.bar<100)||(skill&&b.next>b.turn)||(borrow&&(!(j>=0&&j<=3)||b.borrow>b.turn)))throw Error('まだ使用できません');
 const f=b.forecast,log=[],x=Math.random(),critical=Math.random()<.25+p.crit;
 let hits=guard?0:ult?1:x<.1?3:x<.30+p.da?2:1,extra=0;
 if(skill||borrow){
  const cd=5-(b[act==='skill'?'next':'borrow']===1?Math.min(2,p.cd):0);
  if(skill)b.next=b.turn+cd;else b.borrow=b.turn+cd+1;
  log.push(skills[j][0]);
  if(j===1||j===4)b.ward=1;
  if(j===3){b.fury=0;b.crack=2}
  if(j===8){b.hex=0;b.life=Math.min(p.hp,b.life+Math.ceil(p.hp*.03))}
  extra=(j===0?1.1:j===5?.99:j===4?.94:j===1||j===7||j===8?.54:.83)*(1+p.skill);
  if(j===5)b.bar+=25;
 }
 let count=hits+([0,5,6,4].includes(j)?1:[2,9].includes(j)?2:0);
 let mult=ult?3*(1+p.ougi):hits;
 if(ult){
  log.push(specials[p.job]);b.bar=p.job===2?25:0;
  if([1,4,7].includes(p.job))b.ward=1;
  if(p.job===5&&b.health<b.hp*.35)mult+=.32;
  if(p.job===6&&b.mark)mult+=.5;
  if(p.job===8)b.regen=3;
  if(p.job===9&&b.next>b.turn)b.next--;
 }else if(!guard)b.bar=Math.min(100,b.bar+25);
 if(!guard&&b.mark){extra+=p.job===6?.78:.32;count++;b.mark=0}
 if(j===6||j===9)b.mark=1;
 let factor=(b.hex?.84:1)*(b.haste?1.12:1)*(b.crack?1.10:1)*(b.turn<=3?1+p.opening:1)*(1+p.ramp*Math.min(1,(b.turn-1)/5));
 if(b.crack)b.crack--;if(b.hex)b.hex--;if(b.haste)b.haste--;
 if(ult&&[0,3].includes(p.job))b.haste=1;
 let dealt=Math.round(p.atk*rand()*factor*(mult*(critical?1.5:1)+extra));
 b.health=Math.max(0,b.health-dealt);
 if(guard)log.push('ガード');else log.push((critical?'会心 ':'')+(count>1?count+'連 ':'')+int(dealt)+' ダメージ');
 let cancel=false,blast=false;
 if(f){
  if(f.need){f.need=Math.max(0,f.need-count);cancel=!f.need}
  else cancel=skill;
  blast=!cancel&&--f.left===0;
  if(cancel||blast)b.forecast=null;
  if(cancel)log.push('予兆解除');
 }
 if(b.health>0){
  // Long fights become more taxing. Slow builds can mitigate pressure via their recovery and wards.
  const force=(blast?3:1)*(1+pressure(b));
  let loss=Math.max(0,Math.round(b.hit*rand()*force*(guard?.30:1)*(b.ward?.50:1)*(1-Math.min(.40,p.guard))*(b.fury?1.1:1)));
  if(cancel||j===7)loss=0;
  if(j===4&&loss){let counter=Math.round(p.atk*.32);b.health=Math.max(0,b.health-counter);log.push('反撃 '+counter)}
  if(loss&&b.ward)b.ward=0;
  b.life=Math.max(0,b.life-loss);
  if(!b.life&&b.revive){b.life=1;b.revive=false;log.push('HP1で復活')}
  if(!cancel)log.push((blast?f.name:'被害')+' −'+int(loss));
  if(blast&&!guard&&loss){b.hex=2;b.fury=2}else if(b.fury)b.fury--;
  if(b.life&&loss>0&&b.regen){b.life=Math.min(p.hp,b.life+Math.ceil(.012*p.hp));b.regen--}
  if(b.life)b.life=Math.min(p.hp,b.life+Math.round(p.heal));
  b.loss=loss;
 }else b.loss=0;
 b.dealt=dealt;b.critical=critical&&!guard;
 b.log.unshift('T'+b.turn+'　'+log.join(' ・ '));b.log.length=Math.min(40,b.log.length);
 if(!b.health)return finish(s,b,'win',prize(s,b));
 if(!b.life||b.turn>=stageLimit(b)){if(b.life)b.log.unshift('ターン制限に到達');return finish(s,b,'loss')}
 b.turn++;
 if(!b.half&&b.health<=b.hp/2&&b.tier>0){b.half=true;omen(b,true)}
 else if(!b.forecast&&(b.sprite===1?b.turn%5===3:b.turn%4===0))omen(b);
}
function autoAction(b){
 const f=b.forecast;
 if(f&&!f.need)return b.next<=b.turn?'skill':'guard';
 if(f&&f.need>f.left&&b.next<=b.turn)return 'skill';
 if(b.bar>=100)return 'ult';
 if(b.next<=b.turn&&(b.sprite===1||b.health<b.p.atk*2))return 'skill';
 if(b.p.inherit>=0&&b.borrow<=b.turn)return 'borrow';
 return 'attack';
}
function skip(s,id,num){
 const d=s.battle,e=bosses[id];
 if(!d.wins[id]||d.current||![1,5].includes(num))throw Error('先に一度討伐してください');
 R.pay(s,{ap:e.ap*num});
 const pack={count:num,gold:0,items:{},rolls:0,loot:[]};
 let b;
 for(let i=0;i<num;i++){
  b=fresh(s,e);b.health=0;b.turn=d.best[id];const q=prize(s,b);
  pack.gold+=q.gold;pack.rolls+=q.rolls;pack.loot.push(...q.loot);
  Object.entries(q.items).forEach(([k,v])=>pack.items[k]=(pack.items[k]||0)+v);
 }
 b.name=e.name;b.skip=true;b.log=['スキップ討伐 ×'+num];d.current=b;finish(s,b,'win',pack);
}

// View. A fight keeps a snapshot of its departure equipment until it ends.
const statsLine=p=>`<span class="row">${icon('sword',16)} ${int(p.atk)}</span><span class="row">${icon('heart',16)} ${int(p.hp)}</span>`;
const tint=e=>'--duel-h:'+hues[e.id]+'deg';
function weekly(s){
 const [early,myth]=s.battle.week[R.week()]||[0,0];
 return `<div class="duel-week"><b>${icon('gem',16)} UR 抽選残り</b><span>準高 <strong>${Math.max(0,1-early)}</strong> / 1</span><span>最高 <strong>${Math.max(0,3-myth)}</strong> / 3</span></div>`;
}
function board(s){
 const d=s.battle,p=stats(s);
 return `<div class="duel stack">
 <div class="duel-line between"><div class="row"><b>${esc(p.jobName)}</b>${statsLine(p)}</div>${button('records','',icon('scroll',17)+' 戦績')}</div>
 <div class="tabs duel-tabs">${levels.map((l,i)=>button('tier',i,l,i===d.tier?'active':'')).join('')}</div>
 ${weekly(s)}
 <div class="duel-list">${bosses.filter(e=>e.tier===d.tier).map(e=>`
 <button class="duel-card" data-act="battle:inspect" data-id="${e.id}" style="${tint(e)}">
 ${frame('boss',e.sprite)}
 <span class="duel-copy"><span class="duel-area">${e.place}　${d.wins[e.id]?'✓ '+d.wins[e.id]+'勝':''}</span>
 <strong>${e.name}</strong><span class="duel-cost">AP ${e.ap} <span>HP ${int(e.hp)}</span> ${e.need?' 推奨 '+e.need+'体':''}</span></span>
 ${icon('arrow',18)}</button>`).join('')}</div>
 <div class="between small muted"><span>敵を選択して予兆・報酬を確認</span>${button('guide','',icon('book',16)+' 戦闘の手引き')}</div></div>`;
}
const advice=[
 '尾の薙ぎ払い。予兆を見て固有技で解除。再使用待ちならガード。',
 '荊の拘束。3ターンで計3ヒットさせて解除。連撃も有効。',
 '大鐘の落下。予兆を見て固有技で解除。再使用待ちならガード。'
];
function inspect(s,e){
 const x=e.tier,p=stats(s),n=s.battle.wins[e.id]||0;
 const odds=['稀少種の遭遇率1%・その勝利時に0.5%','毎週の準高初勝利のみ0.1%','特別抽選なし','毎週の最高難度3勝まで各0.4%'][x];
 const weapon=['LR 0.03% ・ SSR 0.57%','LR 2% ・ SSR 23%','LR 8% ・ SSR 42%','LR 20% ・ SSR 70%'][x];
 const guide=e.id<5?'初期ジョブ・支給品から挑戦可':e.id<=6?'初期ジョブ・SR '+(e.id===5?'6本':'10本'):e.id===7?'上位職・仲間10時間・スキルLv4':e.id<10?'上位職・仲間20時間・スキルLv7':e.id<12?'上位職・仲間30時間・スキルLv8':e.id===12?'仲間40時間・LR 2本・スキルLv10':'仲間50時間・LR 6本・スキルLv10';
 const mats=x?[R.items[materials[e.sprite]],'技能書',x===3?'古代核':'突破石・職業の証'].join('・'):'通常戦累計10勝ごとに技能書';
 R.modal(e.name,`<div class="duel stack">
 <div class="duel-card duel-preview" style="${tint(e)}">${frame('boss',e.sprite)}
 <div class="duel-copy"><b>${levels[x]}　${e.place}</b><span>HP ${int(e.hp)}　攻撃 ${int(e.hit)}</span><span>${n?n+'勝 ・ 最短 '+s.battle.best[e.id]+'ターン':'未討伐'}</span></div></div>
 <div class="small">賢者・英雄　メイン ${p.trained||0}体 / 推奨 ${e.need}体<br>目安　${guide}<br>${advice[e.sprite]}${x?' HP半減時も予兆が発動。':''}</div>
 <div class="panel small"><b class="gold">勝利報酬　${x?60:25} G</b><p>${mats}</p>${weapon}<br>UR　${odds}</div>
 ${weekly(s)}
 ${button('start',e.id,'出撃　AP '+e.ap,'primary wide',s.ap<e.ap)}
 ${n?`<div class="grid">${[1,5].map(k=>button('skip',e.id+'-'+k,'スキップ ×'+k+'<br>AP '+k*e.ap,'',s.ap<e.ap*k)).join('')}</div>`:'<small class="muted">初勝利でスキップ解放。APは出撃時に消費します。</small>'}
 ${s.ap<e.ap?'<button data-act="go" data-id="shop">AP不足 ・ 交換所へ</button>':''}
 </div>`);
}
let move='',when=0,autoUID='',timer;
const combatKey=b=>b.uid+'-'+b.turn;
function duelScene(s,b){
 const p=b.p,won=b.status==='win',cap=stageLimit(b),f=b.forecast;
 const anim=Date.now()-when<400&&!s.prefs.low?move:'';
 let hint=b.trial&&!b.status?trials[p.job-4][b.turn-1][1]:!b.status&&f?f.name+'　'+(f.need?'残'+f.left+'Tであと'+f.need+'撃':'固有技で解除 / ガード'):'';
 const states=[pressure(b)?'敵の猛攻 ＋'+Math.round(pressure(b)*100)+'%':'',b.revive?'復活 ×1':'',b.hex?'攻撃↓ '+b.hex+'T':'',b.fury?'敵攻撃↑ '+b.fury+'T':'',b.crack?'敵防御↓ '+b.crack+'T':'',b.ward?'障壁':'',b.mark?'追撃':'',b.haste?'攻撃↑':'',b.regen?'再生':''].filter(Boolean);
 return `<div class="duel-field ${anim?'dm-'+anim:''} ${won?'dm-win':b.status?'dm-loss':''} ${s.prefs.low?'dm-low':''}" style="${tint(b)};--duel-speed:${.85/(s.prefs.speed||1)}s">
 <div class="duel-head"><div class="between"><strong>${esc(b.name)}</strong><span>${int(b.health)} / ${int(b.hp)}</span></div><div class="duel-meter"><i style="width:${100*b.health/b.hp}%"></i></div>
 <div class="between"><span>TURN ${b.turn} / ${b.trial?trials[p.job-4].length:cap}</span><span>${b.trial?'転職試験':b.rare?'稀少種':'CT '+(f?'◆◆◆':b.sprite===1?['◆◇◇','◆◆◇','◇◇◇','◇◇◇','◇◇◇'][(b.turn-1)%5]:['◇◇◇','◆◇◇','◆◆◇','◆◆◆'][(b.turn-1)%4])}</span></div></div>
 <div class="duel-arena">
 ${frame('boss',b.sprite)}
 <div class="dm-player">${frame('hero',p.job)}</div>
 ${anim==='guard'?'<i class="dm-wall"></i>':anim&&b.dealt?'<i class="dm-beam"></i>':''}
 ${anim&&b.dealt?`<strong class="dm-num">${b.critical?'✦ ':''}${int(b.dealt)}</strong>`:''}
 ${anim&&b.loss?`<strong class="dm-num dm-red">−${int(b.loss)}</strong>`:''}
 ${anim==='ult'?`<b class="dm-cut">${specials[p.job]}</b>`:''}
 </div>
 ${hint?`<div class="duel-alert ${b.trial?'duel-blue':''}">${hint}</div>`:''}
 <div class="duel-foot"><div class="between"><strong>${esc(p.jobName)}</strong><span>HP　${int(b.life)} / ${int(p.hp)}</span><span class="gold">奥義 ${b.bar}%</span></div>
 <div class="duel-bars"><div class="duel-meter"><i style="width:${100*b.life/p.hp}%"></i></div><div class="duel-meter"><i style="width:${b.bar}%"></i></div></div></div>
 </div>${states.length&&!b.status?`<div class="row duel-states">${states.map(x=>'<span class="tag">'+x+'</span>').join('')}</div>`:''}`;
}
function arena(s,b){
 const p=b.p,id=combatKey(b),on=autoUID===b.uid;
 const cmd=(key,ic,tag,off=false,style='')=>button('turn',id+'_'+key,icon(ic)+' '+tag,style,off||on);
 const skill=(j,cd)=>skills[j][0]+(cd>b.turn?' '+(cd-b.turn)+'T':'');
 return `<div class="duel stack">
 <div class="duel-line between"><span class="gold">${esc(b.place)}</span><div class="row">${button('log','',icon('scroll',16)+' ログ')}${button('retreat',id,'撤退')}</div></div>
 ${duelScene(s,b)}
 <div class="duel-caption">${esc(b.log[0])}</div>
 <div class="grid duel-commands">
 ${cmd('attack','sword','攻撃',false,'primary')}
 ${cmd('guard','shield','ガード')}
 ${cmd('skill','spark',skill(p.job,b.next),b.next>b.turn,'duel-magic')}
 ${cmd('ult','fire',specials[p.job],b.bar<100,'duel-ult')}
 ${p.inherit>=0?cmd('borrow','star','継承 '+skill(p.inherit,b.borrow),b.borrow>b.turn):''}
 ${b.trial?'':button('auto',id,on?'オート停止':'フルオート',on?'primary':'')}
 </div>
 <div class="between small muted"><span>固有技　${skills[p.job][1]}</span>${button('guide','',icon('book',16)+' 手引き')}</div></div>`;
}
function lootRow(s,o){
 const x=s.gear.bag.find(item=>item.id===o.uid);
 if(!x)return '<div class="duel-loot dl-'+o.rarity+'">'+icon('gem')+' '+esc(o.name)+(o.uid?' ・ 分解済み':'')+'</div>';
 const g=M().gear, m=g.masters[x.m];
 return '<button class="ga duel-loot wide dl-'+o.rarity+'" data-act="gear:reward" data-id="'+esc(x.id)+'">'+
   g.plate(m)+'<span><b>'+esc(m.name)+'</b><small>技能Lv. '+x.sl.join(' / ')+'</small></span>'+
   (x.lock?icon('lock',16):'')+icon('arrow',16)+'</button>';
}
function result(s,b){
 const pack=b.pack,win=b.status==='win',e=bosses[b.id];
 return `<div class="duel stack">
 ${!b.skip&&b.status!=='retreat'?duelScene(s,b):''}
 <div class="duel-result"><strong>${win?b.trial?'試験合格':'VICTORY':b.status==='loss'?'敗北':'撤退'}</strong><span>${esc(b.trial?b.place:b.name)}　${b.skip?'×'+pack.count:b.turn+'ターン'}</span></div>
 ${pack?`<div class="panel duel-prize"><div class="between"><b class="gold">${icon('bag')} 報酬獲得</b><strong>${icon('coin')} ${int(pack.gold)} G</strong></div>
 <div class="row duel-states">${Object.entries(pack.items).map(([k,v])=>'<span class="tag">'+R.items[k]+' ×'+v+'</span>').join('')}</div>
 ${pack.loot.map(o=>lootRow(s,o)).join('')}
 ${pack.rolls?'<div class="small muted">UR特別抽選 ×'+pack.rolls+' 回実施</div>':''}</div>${weekly(s)}`:''}
 ${!b.skip?'<div class="panel duel-last small">'+b.log.slice(0,4).map(l=>'<p>'+esc(l)+'</p>').join('')+'</div>':''}
 ${b.trial?`<button class="primary" data-act="battle:jobs">ジョブへ戻る</button>`:`
 <div class="grid">${button('list','','討伐一覧')}${button('start',e.id,'再戦　AP '+e.ap,'primary',s.ap<e.ap)}</div>
 <button data-act="gear:board">編成を確認</button>`}
 ${button('log','',icon('scroll')+' 戦闘ログ')}
 </div>`;
}
function render(s){
 let d=s.battle;
 return d.current?arena(s,d.current):d.result?result(s,d.result):board(s);
}
function doTurn(s,b,a){

 turn(s,b,a);
 move=a;when=Date.now();
 if(!s.battle.current){
  autoUID='';
  if(s.battle.result.status==='win')R.sound('win');
  else R.sound('roar');
 }else R.sound(a==='guard'?'guard':a==='ult'?'ult':b.forecast?'roar':'hit');
}
function act(s,cmd,id){
 const d=s.battle,b=d.current;
 if(cmd==='guide')return R.modal('戦闘の手引き',`<div class="stack duel">
 <b class="gold">攻撃と奥義</b><div>攻撃か技で奥義ゲージ＋25%。100%で奥義を選べます。ガードは通常被害を70%軽減します。</div>
 <b class="gold">予兆は赤い帯が目印</b><div>翼竜と巨像は固有技で解除。継承技では解除できません。巨角獣には指定回数の攻撃を当てます。間に合わないときは最終手をガード。直撃すると3倍の被害、攻撃低下と敵の強化を受けます。</div>
 <b class="gold">討伐・抽選</b><div>通常〜高難度は30ターン、最高難度は40ターン以内に討伐。準高難度以上では17ターン目から敵の与ダメージが毎ターン4%ずつ増加します（巨角獣は8%、上限は一律80%）。出撃時の編成と週を使用。月曜05時に更新。敗北・撤退ではAPのみ消費します。初勝利後のスキップは同じ報酬条件です。</div></div>`);
 if(cmd==='records')return R.modal('戦績',`<div class="stack"><b>累計 ${d.total} 勝</b>${d.history.map(v=>`<div class="between small"><span>${R.day(v.at).slice(5)}　${esc(v.name)}</span><span>${v.status==='win'?'勝利 ×'+v.count:v.status==='loss'?'敗北':'撤退'}</span></div>`).join('')||'出撃すると直近30件が残ります'}</div>`);
 if(cmd==='log')return R.modal('戦闘ログ',`<div class="small">${(b||d.result)?.log.map(x=>'<p>'+esc(x)+'</p>').join('')||''}</div>`);
 if(cmd==='inspect'&&!b)return inspect(s,bosses[+id]);
 if(cmd==='tier'){d.tier=+id;return}
 if(cmd==='list'||cmd==='jobs'){d.result=null;if(cmd==='jobs')R.go('jobs');return}
 if(cmd==='start'&&!b){start(s,+id);move='';R.close();R.sound('roar');return}
 if(cmd==='skip'&&!b){
  skip(s,...id.split('-').map(Number));R.close();R.sound('win');return;
 }
 if(!b)return;
 if(cmd==='retreat'){
  autoUID='';
  R.confirm('戦闘から撤退',b.trial?'ジョブから再挑戦できます。':'出撃時のAPは戻りません。撤退しますか？',s=>{
   const x=s.battle.current;
   if(x&&id===combatKey(x))finish(s,x,'retreat');
  });return;
 }
 if(cmd==='auto'&&!b.trial){
  autoUID=b.uid===autoUID?'':b.uid;
  return;
 }
 if(cmd==='turn'){
  const [k,a]=id.split('_');
  if(combatKey(b)!==k||autoUID||!['attack','guard','skill','borrow','ult'].includes(a))return;
  doTurn(s,b,a);
 }
}
function afterRender(s){
 clearTimeout(timer);
 const b=s.battle.current;
 if(!b||b.trial||b.uid!==autoUID){autoUID='';return}
 const key=combatKey(b);
 timer=setTimeout(()=>{
  const now=R.s.battle.current;
  if(!now||R.route!=='battle'||document.hidden||now.uid!==autoUID||R.modalOpen()){
   autoUID='';if(R.route==='battle')R.refresh();return;
  }
  if(combatKey(now)!==key)return;
  R.change(s=>{let x=s.battle.current;if(x&&key===combatKey(x))doTurn(s,x,autoAction(x))});
 },(s.prefs.low?480:1050)/(s.prefs.speed||1));
}
function valid(d){
 const nat=n=>Number.isSafeInteger(n)&&n>=0;
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const counts=x=>obj(x)&&Object.values(x).every(nat);
 const arr=(x,fn)=>Array.isArray(x)&&x.every(fn);
 const state=b=>{
  if(!obj(b)||!nat(b.id)||!bosses[b.id]||!obj(b.p))return false;
  const p=b.p,f=b.forecast,q=b.pack;
  return nat(p.job)&&p.job<10&&Number.isInteger(p.inherit)&&p.inherit>=-1&&p.inherit<4&&
   [b.turn,b.sprite,b.tier,b.hp,b.hit,b.health,b.life,b.bar,b.next,b.borrow,b.hex,b.crack,b.fury,p.hp,p.atk].every(nat)&&
   b.turn>0&&b.turn<=stageLimit(b)&&b.sprite===bosses[b.id].sprite&&b.tier===bosses[b.id].tier&&
   b.hp>0&&p.hp>0&&b.health<=b.hp&&b.life<=p.hp&&b.bar<=100&&
   typeof b.uid==='string'&&/^\d{4}-\d\d-\d\d$/.test(b.week)&&
   arr(b.log,x=>typeof x==='string')&&
   (b.trial?!!trials[p.job-4]?.[b.turn-1]:['crit','da','guard','skill','ougi','heal','opening','ramp','cd'].every(k=>Number.isFinite(p[k])))&&
   (!f||[...triggers,...notes].includes(f.name)&&nat(f.left)&&nat(f.need))&&
   (!q||nat(q.gold)&&nat(q.rolls)&&counts(q.items)&&Object.keys(q.items).every(k=>Object.hasOwn(R.items,k))&&
     arr(q.loot,o=>o&&['R','SR','SSR','LR','UR'].includes(o.rarity)&&typeof o.name==='string'&&(o.uid===undefined||typeof o.uid==='string')))&&
   (!b.skip||q&&nat(q.count));
 };
 return !!(obj(d)&&nat(d.total)&&nat(d.normal)&&nat(d.tier)&&d.tier<4&&counts(d.wins)&&counts(d.best)&&
  obj(d.week)&&Object.values(d.week).every(x=>arr(x,nat)&&x.length===2)&&
  arr(d.history,x=>obj(x)&&nat(x.at)&&nat(x.count)&&typeof x.name==='string')&&
  (d.current===null||state(d.current)&&!d.current.status&&!d.current.pack)&&
  (d.result===null||state(d.result)&&['win','loss','retreat'].includes(d.result.status))&&!(d.current&&d.result));
}
if(typeof document!=='undefined')document.addEventListener?.('visibilitychange',()=>{
 if(document.hidden&&autoUID){
  clearTimeout(timer);autoUID='';
  if(R.route==='battle')R.refresh();
 }
});
R.modules.battle={valid,init,render,act,afterRender,trial,stats,bosses,active:s=>!!s.battle.current};
})();
