(()=>{
'use strict';
const A=window.RA, esc=x=>A.escape(String(x)), ico=(x,n=18)=>A.icon(x,n);
const ranks=['R','SR','SSR','LR','UR'];
const kinds=['剣','槌','弓','杖','槍','短剣','斧','拳','銃','楽器','指輪','砂時計','腕輪','首飾り','耳飾り','紋章'];
const effects={
 atk:['攻撃',.16],hp:['最大HP',.16],guard:['被害軽減',.06],crit:['会心率',.18],da:['連撃率',.08],
 ougi:['奥義威力',.36],skill:['技威力',.30],heal:['毎手回復',18],gauge:['初期ゲージ',40],
 opening:['開幕3手',.18],ramp:['長期戦',.04],cd:['初回短縮',1],revive:['HP1復活',1]
};
const units={heal:' HP',gauge:'%',cd:'手',revive:'回'};
const skills=[
 [['atk',.04],['da',.02],['opening',.1]],
 [['hp',.04],['guard',.015],['ramp',.025]],
 [['crit',.03],['ougi',.06],['ramp',.025]],
 [['skill',.07],['heal',3],['ougi',.04]],
 [['guard',.018],['atk',.022],['hp',.03]],
 [['crit',.036],['skill',.04],['da',.015]],
 [['atk',.044],['ougi',.04],['ramp',.025]],
 [['da',.024],['crit',.026],['atk',.02]],
 [['opening',.066],['atk',.024],['skill',.04]],
 [['gauge',9],['ougi',.05],['heal',2]],
 [['heal',4],['hp',.018],['guard',.01]],
 [['skill',.03],['opening',.025],['cd',1]],
 [['guard',.011],['hp',.015],['heal',2]],
 [['gauge',12],['ougi',.04],['crit',.015]],
 [['heal',4],['skill',.03],['gauge',6]],
 [['opening',.038],['ramp',.01],['da',.013]]
];
const epithets=[
 '旅立ち 砂岩 狩人 樫木 風車 月影 樵夫 荒野 飛燕 牧歌'.split(' '),
 '紅葉 水門 白鳥 水晶 前哨 残月 窯火 流星 夕立 序曲'.split(' '),
 '風見 石工 若枝 月読 万里 朧夜 紅蓮 双星 夕凪 海鳴'.split(' '),
 '天路 鐘楼 古苑 蒼穹 王冠 不知火 光輪 竜爪 星海 千年'.split(' '),
 '黎明 天蓋 天樹 久遠 神話 夜明 終焉 創世 星霜 聖歌'.split(' ')
];
const series=['巡礼','白鷺','蒼玉','星詠','暁光'], alt=['枝','古都','王家','至天','極星'];
const family=['翼竜','巨像','巨角獣'];
const masters=[];
for(let rank=0;rank<5;rank++){
 for(let kind=0;kind<kinds.length;kind++)for(let j=0;j<(kind<10?2:1);j++){
  const acc=kind>=10,r=rank,style=(kind+j+r)%5;
  let name=(acc?series[r]:j?alt[r]+'の'+epithets[r][kind]:epithets[r][kind])+'の'+kinds[kind];
  let spec=skills[kind].slice();
  if(j){
   // 2本目の系統は、同種の技能を重複させず第2技能を変える。
   const other=Array.from({length:10},(_,i)=>skills[(kind+3+i)%10][1]).find(([k])=>!spec.some(([key])=>key===k));
   spec=[spec[0],other,spec[2]]
  }
  if(kind===0&&!j&&r===4){name='王都の暁';spec=[['atk',.04],['hp',.04],['ougi',.09]]}
  if(kind===10&&r>=2){
   name=['帰還','再誕','不滅'][r-2]+'の指輪';spec=[['revive',1],['heal',3],['gauge',6]]
  }
  spec=spec.slice(0,r>=3?3:r===0?1:2);
  masters.push({index:masters.length,kind,rank,acc,name,spec,style,
    family:kind<3&&!j?kind:(kind+j)%3,prefer:kind<3&&!j&&r>=2&&r<=3})
 }
}
const meta=g=>masters[g.m], kit=g=>g.presets[g.active], blank=()=>Array(13).fill(null);
const slotOf=(g,id)=>kit(g).indexOf(id), equipped=(g,id)=>g.presets.some(p=>p.includes(id));
const own=(g,id)=>g.bag.find(x=>x.id===id);
const isSpecial=k=>k==='revive'||k==='cd';
const requireOk=(b,msg='この操作はできません')=>{if(!b)throw Error(msg)};
function valid(g){
 if(!g||!Array.isArray(g.bag)||!Array.isArray(g.seen)||!Array.isArray(g.presets)||g.presets.length!==3||
  ![0,1,2].includes(g.active)||!g.seen.every(n=>Number.isInteger(n)&&!!masters[n]))return false;
 const byId=new Map();
 for(const x of g.bag){
  if(!x||!Number.isInteger(x.m)||!meta(x)||typeof x.id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(x.id)||byId.has(x.id)||
   typeof x.src!=='string'||typeof x.lock!=='boolean'||![0,1,2].includes(x.star)||!Number.isInteger(x.lv)||x.lv<1||x.lv>5+x.star*5||
   !Array.isArray(x.sl)||x.sl.length!==meta(x).spec.length||!x.sl.every(n=>Number.isInteger(n)&&n>=1&&n<=15))return false;
  byId.set(x.id,x)
 }
 return g.presets.every(p=>Array.isArray(p)&&p.length===13&&new Set(p.filter(Boolean)).size===p.filter(Boolean).length&&p.every((id,n)=>id===null||(byId.has(id)&&meta(byId.get(id)).acc===(n>=10))))
}
function roll(lucky){
 const r=Math.random();return r<.01?15:r<(lucky?.4:.18)?10+Math.floor(Math.random()*5):1+Math.floor(Math.random()*9)
}
function create(g,m,source,first=false,lucky=false){
 const item={m:m.index,id:first?'base'+m.kind:cryptoId(),src:source,star:0,lv:1,lock:m.rank>=3,sl:m.spec.map(([k])=>first||isSpecial(k)?1:roll(lucky))};
 g.bag.push(item);
 if(!g.seen.includes(item.m))g.seen.push(item.m);
 return item;
}
const cryptoId=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'_'+Math.random().toString(36).slice(2);
function init(){
 const g={bag:[],seen:[],active:0,presets:[blank(),blank(),blank()]};
 [0,1,2].forEach((kind,n)=>kit(g)[n]=create(g,masters.find(m=>m.rank===0&&m.kind===kind),'王都の支給品',true).id);
 return g
}
function drop(s,rarity,source='宝箱'){
 const rank=ranks.indexOf(rarity);requireOk(rank>=0,'未登録のレア度');
 const f=family.findIndex(n=>source.includes(n)),all=masters.filter(m=>m.rank===rank);
 const special=all.find(m=>m.family===f&&m.prefer),pool=special&&Math.random()<.3?[special]:all;
 const m=pool[Math.floor(Math.random()*pool.length)];
 create(s.gear,m,source,false,rank>=3&&/大聖堂|暁を喰う|永遠の|最高/.test(source));
 return rarity+' '+m.name
}
const rankFactor=[.55,.75,1,1.08,1.16];
const isBase=k=>['atk','hp'].includes(k);
const value=(g,i)=>{
 const m=meta(g),[k,v]=m.spec[i];return isSpecial(k)?1:v*rankFactor[m.rank]*g.sl[i]/10*(m.acc?1+(g.lv-1)*.04+g.star*.05:1)
};
function output(g,slots=kit(g)){
 const raw=Object.fromEntries(Object.keys(effects).map(k=>[k,0])),v={};let base=0;
 for(const id of slots)if(id){
  const x=own(g,id);if(!x)continue;
  const m=meta(x);if(!m.acc)base+=((1+m.rank)*.001+x.lv*.00032);
  m.spec.forEach(([k],i)=>raw[k]+=value(x,i))
 }
 for(const k in effects)v[k]=Math.min(effects[k][1],raw[k]);
 v.atk=(1+base)*(1+v.atk);v.hp=(1+base)*(1+v.hp)*(v.revive?.96:1);
 v.heal=Math.round(v.heal);v.gauge=Math.round(v.gauge);v.revive=!!v.revive;
 return {raw,v,base}
}
const stats=s=>output(s.gear).v;
const grades=['#afc4e0','#5ae8c1','#ffdb71','#cf93ff','#fff0b5'];
const colors=['#4ecdfa','#6ae6ab','#ff884b','#ae92ff','#fd5775'];
const artCache=new Map();
function art(m){
 if(artCache.has(m.index))return artCache.get(m.index);
 const a=colors[m.style],b=grades[m.rank],metal='url(#s)',gem='url(#q)',edge='url(#g)';
 const shape=(path,c=metal,l='#0f1629',w=1.3)=>'<path d="'+path+'" fill="'+c+'" stroke="'+l+'" stroke-width="'+w+'" stroke-linejoin="round"/>';
 const line=(p,c='#fff7bb',w=1.3)=>shape(p,'none',c,w);
 const orb=(cx,cy,r,c=gem,l='#fff1bf',w=1.7)=>'<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="'+c+'" stroke="'+l+'" stroke-width="'+w+'"/>';
 const grip=shape('M21 75l5 5-17 16-5-5Z',edge)+line('M11 86l5 5m-1-9 5 5m-1-9 5 5','#4b3254',2)+orb(8,92,4);
 const handle=shape('M8 89L72 25l5 5-64 64Z',edge)+line('M16 83l54-54',a,2.2)+orb(10,91,4);
 const hilt=shape('M5 57l24 11L41 57l3 3-11 12 10 23-12-6-8-10-12-9Z',edge)+orb(27,73,6);
 const diadem=shape('M16 60L4 36l22 7 1-18 14 10L50 12l10 23 13-10v18l23-7-11 24-35 13Z',edge);
 let bodies=[
 grip+shape('M20 68L75 13l23-10-10 24L34 81Z')+shape('M27 74L96 5l-21 11Z',a,'#fff',1)+line('M34 68L88 14','#fff',2)+hilt,
 handle+shape('M37 9l17-6 35 37 1 10 8 11-18 17-22-26-12-3-25-23Z')+shape('M25 29L43 9l11 13-16 19Zm55 46 15-15-11-13-16 14Z',edge)+orb(58,41,10),
 line('M16 14L85 84','#fffde2',1)+shape('M12 8Q14 31 29 42L25 52l22 21 10-3q18 17 35 20L80 77 66 68 56 49 41 43 29 24Z',edge)+line('M20 28Q48 3 69 33T87 77',a,3)+shape('M11 89l53-58-2-10L90 7 78 36 68 34Z')+orb(44,55,5),
 handle+shape('M76 51Q38 63 43 29L39 8l16 10L72 3 69 14Q37 51 79 40l13-9-4 18Z',edge)+orb(70,28,13),
 handle+shape('M55 28L73 8 97 3l-9 25-20 16-1-11Z')+line('M55 44L89 11',a,3)+shape('M41 31l20 9 8 19-15-9Z',edge)+orb(58,43,6),
 grip+shape('M24 67L61 22l12 4 20-16Q81 46 65 51L32 83Z')+line('M35 64L79 28 53 58',a,3)+hilt,
 handle+shape('M20 14Q46 16 66 7L91 10 82 25Q91 44 90 72L67 61 63 45Q82 21 47 38Z')+line('M33 21L69 16 80 26 84 59',a,3)+orb(63,33,9),
 diadem+shape('M20 53L30 32 39 47 49 22 59 47 72 32 81 52 70 88 31 88Z')+line('M29 66l20 8 21-8',a,4)+orb(49,54,11),
 shape('M9 82L22 52 51 25 60 24 81 5 96 19 79 43 57 64 42 61 30 94Z')+shape('M24 54L49 30l21 19-23 21Z',edge)+line('M59 28l22-18m-19 23 23-18',a,2)+orb(47,51,7),
 shape('M12 25Q52 37 78 9L91 22 62 82 42 87Q10 72 12 25Zm12 11Q29 82 53 72L74 28Z',edge)+line('M30 34v22m8-22v34m9-36v43m9-44v37m9-39v22',b,1.6)+orb(79,19,8),
 orb(50,56,28,'none','#312043',13)+orb(50,56,28,'none','#e1b56e',9)+orb(50,56,32,'none','#fff1ae',2)+shape('M18 36L7 15l27 9 16 17 17-17 25-9-12 23-30 13Z',edge)+orb(50,27,18),
 shape('M23 12H77L69 30 54 50 69 70 77 88H23L32 69 46 50 32 30Z')+shape('M30 28h40L50 48zM30 78h40L50 61Z',gem)+line('M20 13h60M20 88h60',b,8),
 orb(50,48,30,'none','#2e1d38',20)+orb(50,48,30,'none','#ffcd72',15)+orb(50,48,29,'none',a,6)+orb(50,78,13),
 line('M11 9Q21 36 50 57Q77 37 89 9',edge,8)+shape('M19 48L50 34 80 48 50 92Z',edge)+orb(50,57,15),
 [26,73].map(x=>orb(x,23,9)+shape('M'+x+' 28l15 35-15 25-15-25Z',gem,b,4)).join(''),
 diadem+shape('M22 41L50 25 78 41 68 74 50 91 32 74Z')+orb(50,56,15)
 ];
 const grad=(id,x,y,z)=>'<linearGradient id="'+id+'" x2="80%" y2="70%"><stop stop-color="'+x+'"/><stop offset=".32" stop-color="#fff"/><stop offset=".52" stop-color="'+y+'"/><stop offset=".58" stop-color="'+z+'"/><stop offset="1" stop-color="'+x+'"/></linearGradient>';
 const svg='<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs>'+grad('s',b,'#f4f5ff','#44679b')+grad('q',a,a,'#232450')+grad('g','#e5a144','#ffdd83','#815022')+'</defs>'+bodies[m.kind]+shape('M83 54l2 7 7 2-7 2-2 7-2-7-7-2 7-2Z','#fff','none')+'</svg>';
 const out='<img alt="" draggable="false" src="data:image/svg+xml,'+encodeURIComponent(svg)+'">';
 artCache.set(m.index,out);return out
}
const btn=(cmd,id,t,c='',off=false)=>`<button type="button" class="${c}" data-act="gear:${cmd}" data-id="${esc(id)}" ${off?'disabled':''}>${t}</button>`;
const tint=m=>`style="--rar:${grades[m.rank]};--tint:${colors[m.style]}"`;
const plate=(m,extra='')=>`<span class="ga-art" ${tint(m)}>${art(m)}<b>${ranks[m.rank]}</b>${extra}</span>`;
const dot=(n)=>Number(n.toFixed(2));
const show=(k,v)=>units[k]?dot(Number(v))+units[k]:dot(100*v)+'%';
const sig=n=>n>0?'＋':'';
const legend=m=>m.spec.map(([k])=>effects[k][0]).join('・');
const describe=x=>meta(x).spec.map(([k],i)=>effects[k][0]+(isSpecial(k)?'':' '+x.sl[i])).join(' ／ ');
const slotName=n=>n<10?'武器 '+(n+1):'装飾 '+(n-9);
const presets=['Ⅰ','Ⅱ','Ⅲ'];
const fresh=()=>({q:'',rank:0,kind:[],skill:'',min:0,status:'',order:'new'});
let f=fresh(),page=0,tab='board',target=-1,focus='';
function grid(g,p,acc,select=false){
 const slots=p.slice(acc?10:0,acc?13:10);
 return '<div class="ga-grid '+(acc?'ga-acc':'')+'">'+slots.map((id,i)=>{
  const x=id&&own(g,id),n=i+(acc?10:0);
  const visual=x?plate(meta(x),'<small>Lv.'+x.lv+'</small>'+(x.lock?ico('lock',13):'')):'<span>'+ico('plus',20)+'</span>';
  return btn(select?'place':'slot',n,visual+'<span class="ga-sr">'+slotName(n)+(x?esc(meta(x).name):'を選択')+'</span>','ga-slot'+(id===focus?' picked':''))
 }).join('')+'</div>'
}
function readout(g){
 const {v,raw}=output(g);
 return '<div class="ga-values">'+Object.keys(effects).filter(k=>raw[k]||isBase(k)).map(k=>{
  const extra=raw[k]-effects[k][1],v1=isBase(k)?v[k]-1:v[k];
  return '<div><small>'+effects[k][0]+'</small> <b>'+sig(v1)+show(k,v1)+'</b>'+(extra>1e-6?'<em>超過 '+show(k,extra)+'</em>':'')+'</div>'
 }).join('')+'</div>'
}
const description=m=>m.prefer?family[m.family]+'系で出やすい':m.rank===4?'週の特別抽選・稀少種・日次箱':m.rank===3?'高難度の討伐・日次箱など':'討伐報酬・日次箱など';
function board(s){
 const g=s.gear,p=kit(g);
 const x=own(g,focus)&&p.includes(focus)?own(g,focus):own(g,p.find(Boolean));
 const m=x&&meta(x);
 return `<div class="between ga-preset"><div class="row">${presets.map((t,i)=>btn('preset',i,'編成 '+t,g.active===i?'active':'')).join('')}</div>${btn('copy','',ico('scroll')+' 複製')}</div>
 ${x?`<div class="ga-hero" ${tint(m)}><div class="between"><h2><small>${ranks[m.rank]}</small> ${m.name}</h2><small>Lv.${x.lv} / ${5+5*x.star}</small></div><div class="ga-center"><div class="ga-model">${art(m)}</div><div class="ga-spec">${m.spec.map(([k],i)=>'<div>'+effects[k][0]+'<b>'+show(k,value(x,i))+'</b></div>').join('')}${btn('detail',x.id,'詳細・強化','wide')}</div></div></div>`:''}
 <div class="panel ga-board"><h3>編成中の武器 <small>${p.slice(0,10).filter(Boolean).length} / 10</small></h3>
 ${grid(g,p,false)}
 <h3>アクセサリー <small>${p.slice(10).filter(Boolean).length} / 3</small></h3>${grid(g,p,true)}
 <div class="grid">${btn('auto','',ico('spark')+' おまかせ編成','primary')}${btn('bag','',ico('bag')+' 所持品 '+g.bag.length)}</div></div>
 <section class="panel"><h3>編成の効果</h3>${readout(g)}<p class="small muted">武器の基礎補正を含む装備の合計値。超過分は効果上限を超えています。</p></section>
 <div class="grid"><button data-act="go" data-id="jobs">ジョブ</button><button data-act="go" data-id="allies">賢者・英雄</button></div>`
}
function score(x){
 const m=meta(x);return 15*m.rank+x.lv+4*x.star+x.sl.reduce((a,b)=>a+b,0)
}
function filtered(g){
 const dex=tab==='dex',arr=dex?masters.map(m=>({m:m.index})):g.bag.slice().reverse();
 const used=new Set(g.presets.flat().filter(Boolean));
 const level=x=>f.skill?(x.sl[meta(x).spec.findIndex(([k])=>k===f.skill)]||0):Math.max(...x.sl);
 const list=arr.filter(x=>{
  const m=meta(x);
  return (target<0||m.acc===(target>=10))&&m.rank>=f.rank&&(!f.kind.length||f.kind.includes(m.kind))&&(!f.q||m.name.includes(f.q))&&(!f.skill||m.spec.some(([k])=>k===f.skill))&&
    (dex||level(x)>=f.min&&(!f.status||f.status==='new'&&!used.has(x.id)||f.status==='lock'&&x.lock||f.status==='on'&&used.has(x.id)||f.status==='free'&&!x.lock&&!used.has(x.id)))
 });
 if(f.order==='rank')list.sort((a,b)=>meta(b).rank-meta(a).rank);
 else if(!dex&&f.order!=='new'){
  const fn=f.order==='score'?score:f.order==='lv'?x=>x.lv:level;
  list.sort((a,b)=>fn(b)-fn(a))
 }
 return list
}
function inventory(s){
 const g=s.gear,dex=tab==='dex',list=filtered(g),last=Math.max(0,Math.ceil(list.length/16)-1),p=Math.min(page,last);
 const on=g.presets.map(v=>new Set(v)),known=new Set(g.seen);
 const filterText=[f.q,f.rank?ranks[f.rank]+'以上':'',f.kind.map(k=>kinds[k]).join('・'),f.skill&&effects[f.skill][0],!dex&&f.min?'技能Lv.'+f.min+'以上':'',!dex&&({lock:'保護中',new:'未装備',on:'編成中',free:'分解可'}[f.status])].filter(Boolean).map(esc).join(' ／ ');
 return `${target>=0?'<div class="between panel"><b>'+slotName(target)+' を選択</b>'+btn('board','','中止')+'</div>':''}
 <div class="panel stack">
 <div class="between"><b class="gold">${dex?'発見 '+g.seen.length+' / 130':'所持 '+g.bag.length+' 個'}</b>${btn('filter','','条件・並び替え')}</div>
 <div class="between small muted"><span>${list.length}件 ・ ${({new:dex?'図鑑順':'新しい順',rank:'レア順',score:'評価順',lv:'強化順',skill:'技能順'})[f.order]}</span>${filterText?btn('clear','','条件解除'):''}</div>
 ${filterText?'<small>'+filterText+'</small>':''}
 ${list.slice(p*16,p*16+16).map(x=>{
  const m=meta(x),status=dex?(known.has(x.m)?'発見済':'未発見'):on.map((z,i)=>z.has(x.id)?presets[i]:'').join('');
  return btn(dex?'entry':'detail',dex?x.m:x.id,plate(m)+'<span class="ga-summary"><strong>'+m.name+'</strong><small>'+(dex?legend(m):describe(x))+'</small><small>'+(dex?description(m):'Lv.'+x.lv+' ／ '+esc(x.src))+'</small></span><span class="ga-state">'+(x.lock?ico('lock',14):'')+status+'</span>','ga-row')
 }).join('')||'<p>条件に合う装備がありません。</p>'}
 <div class="between">${btn('page',p-1,'前へ','',!p)}<small>${p+1} / ${last+1}</small>${btn('page',p+1,'次へ','',p===last)}</div></div>`
}
function render(s){
 const nav=[['board','武器編成'],['bag','鍛冶場・所持品'],['dex','図鑑']];
 return '<div class="ga stack"><div class="tabs">'+nav.map(([k,t])=>btn(k,'',t,tab===k?'active':'')).join('')+'</div>'+(tab==='board'?board(s):inventory(s))+'</div>'
}
const options=(pairs,val)=>pairs.map(([k,t])=>'<option value="'+esc(k)+'" '+(k===val?'selected':'')+'>'+t+'</option>').join('');
function filters(){
 const dex=tab==='dex';
 A.modal('条件・並び替え',`<div class="ga stack" id="ga-filter">
 <label>装備名<input name="q" maxlength="36" value="${esc(f.q)}" placeholder="名称の一部"></label>
 <div class="grid"><label>表示順<select name="order">${options([['new',dex?'図鑑順':'新しい順'],['rank','レア度の高い順'],...(dex?[]:[['skill','技能Lvの高い順'],['lv','装備Lvの高い順'],['score','評価の高い順']])],f.order)}</select></label>
 <label>レア度<select name="rank">${options(ranks.map((r,i)=>[i,r+' 以上']),f.rank)}</select></label>
 <label>技能<select name="skill">${options([['','すべて'],...Object.keys(effects).map(k=>[k,effects[k][0]])],f.skill)}</select></label>
 ${dex?'':'<label>最低技能Lv<input name="min" type="number" min="0" max="15" value="'+f.min+'"></label>'}
 </div>
 ${dex?'':'<label>使用状況<select name="status">'+options([['','すべて'],['on','編成中'],['new','未装備'],['lock','保護中'],['free','分解可']],f.status)+'</select></label><small>技能未指定時は最高技能Lvで判定。同値は新しい順。</small>'}
 <small>種類を複数選択 ・ 未選択ですべて表示</small>
 <div class="ga-filter-types">${kinds.map((k,i)=>target>=0&&(target>=10)!==(i>=10)?'':'<label><input type="checkbox" value="'+i+'" '+(f.kind.includes(i)?'checked':'')+'>'+k+'</label>').join('')}</div>
 <div class="grid">${btn('clear','','条件解除')}${btn('apply','','適用','primary')}</div></div>`)
}
function validSlot(n,x){
 return Number.isInteger(n)&&n>=0&&n<13&&(!x||meta(x).acc===(n>=10))
}
function project(g,id,n){
 const p=kit(g).slice(),prev=p.indexOf(id);
 if(prev>=0)p[prev]=p[n];
 p[n]=id;
 return p
}
function delta(g,p){
 const a=output(g).v,b=output(g,p).v;
 const lines=Object.keys(effects).map(k=>{
  const d=b[k]-a[k];
  return Math.abs(d)<1e-8?'':'<div>'+effects[k][0]+' <b class="'+(d>0?'ga-up':'ga-down')+'">'+sig(d)+show(k,d)+'</b></div>'
 }).join('');
 return '<div class="ga-values">'+(lines||'編成効果に変化なし')+'</div>'
}
function forgeCost(x){
 if(x.lv>=15)return null;
 if(x.lv%5===0&&x.lv/5>x.star){
  const m=meta(x),q={limit:1};
  if(x.star===1&&m.rank>=3)q.core=2;
  return q
 }
 return {ore:2+x.lv}
}
const amount=(s,cost)=>Object.entries(cost).map(([k,n])=>esc(A.items[k])+' '+(s.items[k]||0)+' / '+n).join(' ・ ');
const afford=(s,cost)=>Object.entries(cost).every(([k,n])=>(s.items[k]||0)>=n);
const bookCost=(x,i)=>({book:1+Math.floor((x.sl[i]-1)/5)});
const unwrap=x=>({ore:[1,3,6,12,20][meta(x).rank]});
function detail(s,id){
 const g=s.gear,x=own(g,id);requireOk(x,'装備が見つかりません');
 const m=meta(x),idx=slotOf(g,id),used=equipped(g,id),cost=forgeCost(x),expand=cost&&cost.limit;
 if(tab==='board'&&idx>=0)focus=x.id;
 const old=target>=0&&own(g,kit(g)[target]);
 let equip='';
 if(target>=0&&validSlot(target,x)){
  if(idx!==target)equip='<section><h3>'+slotName(target)+' ・ '+(old?meta(old).name:'空き枠')+' から変更</h3>'+delta(g,project(g,id,target))+btn('equip',id,idx>=0?'枠を入れ替える':'この枠に装備','primary wide')+'</section>';
  else equip='<p class="gold">この枠に装備中です。</p>'
 } else if(idx>=0)equip='<div class="grid">'+btn('swap',idx,'入れ替える','primary')+btn('off',idx,'外す')+'</div>';
 else equip=btn('choose',id,'装備する枠を選択','primary wide');
 A.modal(m.name,`<div class="ga stack">
 <div class="ga-forge" ${tint(m)}>
 <div class="between"><b>${ranks[m.rank]} ・ ${kinds[m.kind]}</b>${btn('lock',id,ico('lock')+(x.lock?'保護中':'保護する'),x.lock?'active':'')}</div>
 <div class="ga-model">${art(m)}</div><div class="between"><b>Lv.${x.lv} / ${5+5*x.star}</b><b>${'◆'.repeat(x.star)+'◇'.repeat(2-x.star)}</b></div></div>
 ${equip}
 <div class="small muted">入手先　${esc(x.src)}　／　${used?'編成 '+g.presets.map((p,i)=>p.includes(id)?presets[i]:'').join(' '):'未装備'}</div>
 <div class="panel stack">
 <h3>強化と上限解放</h3>
 ${cost?'<div class="between"><small>'+amount(s,cost)+'</small>'+btn('upgrade',id,expand?'上限解放':'Lv.＋1','',!afford(s,cost))+'</div>':'<b class="gold">最大レベル</b>'}
 ${m.acc?'<small>装飾品はLvごとに通常技能を強化（復活・短縮は固定）</small>':'<small>基礎攻撃・HP ＋'+show('atk',(1+m.rank)*.001+x.lv*.00032)+'</small>'}
 ${m.spec.map(([k],i)=>{
  const c=bookCost(x,i),max=x.sl[i]>=15||isSpecial(k);
  return '<div class="between"><div><b>'+effects[k][0]+' '+show(k,value(x,i))+'</b><br><small class="muted">'+(k==='revive'?'複数でも1回 ・ HP−4%':k==='cd'?'複数でも1手まで':'技能Lv.'+x.sl[i]+(max?' MAX':' ・ '+amount(s,c)))+'</small></div>'+(max?'':btn('skill',id+':'+i,'技能＋1','',!afford(s,c)))+'</div>'
 }).join('')}
 <small class="muted">結晶は集中記録、技能書・突破石・古代核は討伐で獲得。強化にGは不要です。</small>
 </div>
 ${btn('salvage',id,used?'編成中のため分解不可':x.lock?'保護中のため分解不可':'分解して強化結晶×'+unwrap(x).ore,'danger wide',used||x.lock)}
 </div>`)
}
function navigate(next,n=-1){
 A.close();tab=next;target=n;page=0;f=fresh();focus='';
 if(A.route!=='gear')A.go('gear')
}
function applyFilter(){
 const box=document.getElementById('ga-filter'),v=k=>box.querySelector('[name="'+k+'"]')?.value||'';
 f={q:v('q').trim(),order:v('order'),rank:+v('rank'),skill:v('skill'),status:v('status'),min:Math.max(0,Math.min(15,+v('min')||0)),kind:Array.from(box.querySelectorAll('input:checked'),el=>+el.value)};
 page=0;A.close()
}
function act(s,cmd,id){
 const g=s.gear,p=kit(g),n=Number(id),x=own(g,id);
 switch(cmd){
 case 'forge':return navigate('bag');
 case 'board':case 'dex':case 'bag':return navigate(cmd);
 case 'page':page=Math.max(0,n);window.scrollTo(0,0);return;
 case 'clear':page=0;f=fresh();A.close();window.scrollTo(0,0);return;
 case 'filter':return filters();
 case 'apply':window.scrollTo(0,0);return applyFilter();
 case 'entry':{
  const m=masters[n];requireOk(m);
  return A.modal(m.name,`<div class="ga stack"><div class="ga-forge" ${tint(m)}><b>${ranks[m.rank]} ・ ${kinds[m.kind]}</b><div class="ga-model">${art(m)}</div></div><p>${legend(m)}</p><p>入手先　${description(m)}</p><small>${g.seen.includes(n)?'発見済み':'未発見'} ・ 所持 ${g.bag.filter(a=>a.m===n).length}個</small>${btn('find',n,'所持品で探す','primary')}</div>`)
 }
 case 'find':navigate('bag');f.q=masters[n].name;return;
 case 'preset':requireOk(!!g.presets[n]);g.active=n;focus='';return;
 case 'copy':return A.modal('編成を複製','<div class="ga stack">コピー先を選択'+presets.map((k,i)=>i===g.active?'':btn('copyTo',i,'編成 '+k)).join('')+'</div>');
 case 'copyTo':return A.confirm('編成を上書き','現在の編成を編成 '+presets[n]+' にコピーします。元の編成も残ります。',s=>{
  s.gear.presets[n]=kit(s.gear).slice();s.gear.active=n;focus='';A.toast('複製しました')
 });
 case 'auto':return A.confirm('おまかせ編成','レア度・装備Lv・技能Lvの評価順で現在の編成を組み直します。',s=>{
  const p=kit(s.gear),all=s.gear.bag.slice().sort((a,b)=>score(b)-score(a));
  const w=all.filter(y=>!meta(y).acc),a=all.filter(y=>meta(y).acc);
  for(let i=0;i<13;i++)p[i]=(i<10?w[i]:a[i-10])?.id||null;
  focus='';A.toast('編成を更新しました')
 });
 case 'slot':requireOk(validSlot(n));if(p[n])return detail(s,p[n]);return navigate('bag',n);
 case 'swap':requireOk(validSlot(n));return navigate('bag',n);
 case 'off':requireOk(validSlot(n));p[n]=null;focus='';A.close();return;
 case 'reward':target=-1;return detail(s,id);
 case 'detail':return detail(s,id);
 case 'lock':requireOk(x);x.lock=!x.lock;return detail(s,id);
 case 'choose':{
  requireOk(x);const acc=meta(x).acc;focus=id;
  return A.modal('交換する枠を選択','<div class="ga stack">'+grid(g,p,acc,true)+'<p>変更後の効果を確認できます。</p></div>')
 }
 case 'place':requireOk(own(g,focus)&&validSlot(n,own(g,focus)));target=n;return detail(s,focus);
 case 'equip':requireOk(x&&validSlot(target,x));g.presets[g.active]=project(g,id,target);navigate('board');focus=id;A.toast('装備を変更しました');return;
 case 'skill':{
  const [uid,index]=id.split(':'),a=own(g,uid),i=Number(index);
  requireOk(a&&Number.isInteger(i)&&a.sl[i]<15&&!isSpecial(meta(a).spec[i][0]));
  const y=document.getElementById('sheet').scrollTop;
  A.pay(s,{items:bookCost(a,i)});a.sl[i]++;A.sound('reward');detail(s,uid);document.getElementById('sheet').scrollTop=y;return
 }
 case 'upgrade':{
  requireOk(x);const price=forgeCost(x);requireOk(price);
  A.pay(s,{items:price});if(price.limit)x.star++;else x.lv++;
  const y=document.getElementById('sheet').scrollTop;
  A.sound(price.limit?'level':'reward');detail(s,id);
  if(price.limit){
   document.querySelector('.ga-forge .ga-model').classList.add('limit-break');
   A.toast('上限解放　Lv.'+(5+5*x.star)+' まで強化可能');
  }else document.getElementById('sheet').scrollTop=y;
  return
 }
 case 'salvage':{
  requireOk(x&&!x.lock&&!equipped(g,id),'保護または編成中の装備です');
  return A.confirm('分解の確認',ranks[meta(x).rank]+' '+meta(x).name+' Lv.'+x.lv+' を強化結晶 '+unwrap(x).ore+' 個に分解します。元に戻せません。',s=>{
   const g=s.gear,x=own(g,id);requireOk(x&&!x.lock&&!equipped(g,id),'保護または編成中の装備です');
   g.bag.splice(g.bag.indexOf(x),1);A.award(s,{items:unwrap(x)},meta(x).name+'を分解')
  })
 }
 default:throw Error('装備の操作を確認してください')
 }
}
A.modules.gear={init,act,render,valid,stats,drop,masters,art,plate};
})();
