'use strict';
(()=>{
 const A=RA,I=A.icon,E=A.escape;
 const facilities=[
 ['ギルド','mission','missions','依頼と長期目標','掲示板','集会所','大広間'],
 ['学院','book','academy','過去問と自主練習','講堂','書庫','研究棟'],
 ['交易港','ship','port','遠征と資材調達','桟橋','石積みの岸壁','外洋埠頭'],
 ['王城','castle','home','復興の拠点','城門','城壁','天守'],
 ['鍛冶場','hammer','forge','所持装備の強化','工房','溶鉱炉','王立鍛冶場'],
 ['資材庫','bag','bag','所持素材の確認','倉庫','倉庫街','大倉庫'],
 ['石橋','map','home','市街と港を結ぶ道','仮橋','石造アーチ','彫刻欄干'],
 ['訓練場','battle','jobs','ジョブ育成と試験','練習場','演習場','騎士団本部'],
 ['市場','coin','shop','ゴールドと交換証','露店','商店街','大市場'],
 ['画廊','star','dex','装備の収集記録','展示室','回廊','大画廊'],
 ['時計塔','clock','records','努力の履歴','基壇','文字盤','時告げの鐘'],
 ['遺跡研究所','gem','allies','賢者と英雄の育成','調査所','石碑群','古代水道'],
 ['大聖堂','trophy','growth','成長と称号','礼拝堂','鐘楼','大聖堂']
 ];
 // Landscape and portrait coordinates share the same facility IDs as the save.
 const districts=[
  [81,33,84,31],[24,31,25,23],[29,66,12,61],[50,11,62,9],[74,62,85,60],
  [17,59,10,53],[45,63,38,53],[67,53,76,49],[29,52,23,45],[91,44,88,23],
  [11,31,14,32],[32,22,31,19],[64,23,75,17]
 ]
 function skyline(s){
  const t=s.town
  return '<div class="districts" aria-hidden="true">'+districts.map(([x,y,u,v],i)=>{
   const n=t.levels[i],w=t.work?.id===i?t.work:null
   if(!w&&n<=(i<3?1:0))return ''
   return '<i class="district lv'+n+'" style="--x:'+x+'%;--y:'+y+'%;--u:'+u+'%;--v:'+v+'%;--delay:-'+i*.13+'s">'+(w?
    '<span class="site" data-yard="'+stage(w)+'"><i></i><b></b></span>':
    '<span class="pennant"></span>')+'</i>'
  }).join('')+'</div>'
 }
 function progress(s,w){
  const key=w.id,f=facilities[key],n=s.town.levels[key]
  return '<section class="panel stack"><div class="between"><div><h3>'+f[0]+' ・ '+f[4+n]+'</h3><p>現場　<b class="gold" data-work>'+stage(w)+'</b></p></div>'+
    btn('finish',w.start,'<span data-eta="'+w.end+'">'+eta(w.end)+'</span>','primary',!ready(w))+'</div>'+
    '<div class="works" data-yard="'+stage(w)+'">'+['基礎','躯体','外装','竣工'].map((label,i)=>'<span data-phase="'+i+'">'+label+'</span>').join('')+'</div>'+
    '<small>竣工予定　'+stamp(w.end)+'（日本時間）　報酬　交換証 ×'+(n+1)+'</small></section>'
 }
 const mat=['wood','stone','iron','crystal','plan'],perUnit=[5,5,10,20,400],costs=[[40,30,10,5,1],[80,70,35,15,1],[150,170,90,45,2]]
 const trips=[['朝凪の運河',5,40],['水晶の岬',8,55],['夕照の群島',12,70],['白夜の外洋',24,80]]
 const trades=['badge','silver','horn','bell']
 const products=[['potion',1,1500],['ore',10,800],['book',1,1200],['wood',10,320],['stone',10,320],['iron',5,350],['crystal',2,400],['limit',1,0,5],['book',4,0,4],['ore',20,0,3],['core',1,0,10]]
 const init=()=>({levels:facilities.map((_,i)=>+(i<3)),ship:null,work:null,sailed:0,voyages:0})
 const btn=(cmd,id,txt,cls='',off=false)=>'<button class="'+cls+'" data-act="town:'+cmd+'" data-id="'+id+'" '+(off?'disabled':'')+'>'+txt+'</button>'
 const amount=(s,k)=>s.items[k]||0
 const count=s=>s.town.levels.reduce((a,b)=>a+b,0)-3
 const stamp=m=>new Date(m+32400000).toISOString().slice(5,16).replace('T',' ')
 function eta(end){let t=Math.ceil((end-Date.now())/1000);return t<=0?'受け取る':[Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(v=>String(v).padStart(2,'0')).join(':')}
 function stage(w){return ['基礎','躯体','外装','竣工'][Math.min(3,Math.floor(3*Math.max(0,Date.now()-w.start)/(w.end-w.start)))]}
 const ready=w=>w&&w.end<=Date.now()
 const inventory=(s,keys=mat)=>'<div class="stock">'+keys.map(k=>'<div><small>'+A.items[k]+'</small><strong>'+amount(s,k)+'</strong></div>').join('')+'</div>'
 const goldFor=(s,ap)=>Math.floor((s.town.sailed+ap)/2)-Math.floor(s.town.sailed/2)
 function materials(s,ap){
  let prev=s.town.sailed
  return Object.fromEntries(mat.map((k,i)=>{let d=perUnit[i];return [k,Math.floor((prev+ap)/d)-Math.floor(prev/d)]}))
 }
 const list=o=>Object.entries(o).filter(([k,n])=>n).map(([k,n])=>A.items[k]+' ×'+n).join('　')
 function port(s){
  const p=s.town.ship
  return '<div class="stack"><section class="panel vista harbor"><small>ROYAL HARBOUR</small><h2>'+I('ship')+' '+(p?trips[p.id][0]:'遠征先を選択')+'</h2><p>'+(p?'帰還予定 '+stamp(p.end)+'　日本時間':'帰還後はいつでも回収できます。戦闘にも出撃できます。')+'</p></section>'+
   (p?'<section class="panel stack"><div class="bar"><i data-sail style="width:1%"></i></div><h3>積荷</h3><p>'+list(materials(s,trips[p.id][2]))+'　'+goldFor(s,trips[p.id][2])+' G</p>'+btn('get',p.start,'<span data-eta="'+p.end+'">'+eta(p.end)+'</span>','wide primary',!ready(p))+'</section>':
    trips.map(([name,h,ap],i)=>'<section class="panel"><div class="between"><div><h3>'+name+'</h3><p>'+h+'時間 ・ AP '+ap+'</p></div>'+btn('send',i,'出発','primary',s.ap<ap)+'</div><p class="small">'+list(materials(s,ap))+'　'+goldFor(s,ap)+' G</p></section>').join(''))+
   '<section class="panel"><h3>倉庫　'+s.town.voyages+' 回帰還</h3>'+inventory(s)+'<p>次の図面まで遠征 '+(perUnit[4]-s.town.sailed%perUnit[4])+' AP。資材とGの端数は次の遠征に繰り越します。</p><button data-act="go" data-id="town">建設へ</button></section></div>'
 }
 function render(s){
  if(A.route==='port')return port(s)
  if(A.route==='shop')return '<div class="stack"><section class="panel"><h2>'+I('coin')+' 王都の市場</h2><p>'+s.gold.toLocaleString()+' G　／　交換証 '+amount(s,'token')+'</p>'+btn('potion',0,'回復薬を使う（AP＋20） ×'+amount(s,'potion'),'wide',!s.items.potion||s.ap>=500)+'</section><section class="panel stack"><h3>討伐素材を交換証に</h3><div class="grid">'+trades.map(k=>btn('trade',k,A.items[k]+' ×'+s.items[k],'',!s.items[k])).join('')+'</div><small>素材1個を交換証1枚に換えられます。</small></section>'+products.map(([k,n,g,t],i)=>'<div class="panel between"><div><h3>'+A.items[k]+' ×'+n+'</h3><small>所持 '+amount(s,k)+'</small></div>'+btn('buy',i,g?g+' G':'交換証 '+t,'',g?s.gold<g:amount(s,'token')<t)+'</div>').join('')+'</div>'
  let w=s.town.work,c=count(s)
  return '<div class="stack"><section class="panel vista"><small>ROYAL CAPITAL</small><h2>王都復興　'+c+' / 36</h2><div class="bar"><i style="width:'+c/36*100+'%"></i></div><p>資材だけで着工できます。建設前でも各機能を利用できます。</p></section>'+
   (w?progress(s,w):'')+
   '<section class="panel">'+inventory(s)+'<div class="row">'+btn('bag',0,'所持品')+'<button data-act="go" data-id="port">遠征</button><button data-act="go" data-id="shop">交換所</button></div></section>'+
   facilities.map(([name,ic,go,desc,...steps],i)=>{
    let n=s.town.levels[i];return '<section class="panel"><div class="between"><h3>'+I(ic)+' '+name+' <small class="gold">'+(n?'Lv.'+n:'未復興')+'</small></h3>'+btn('visit',i,desc,'small')+'</div><p class="small">'+steps.map((t,j)=>'<span class="'+(j<n?'gold':'muted')+'">'+t+'</span>').join(' › ')+'</p>'+(n<3?'<div class="between"><div class="small">'+mat.map((k,j)=>'<span class="'+(amount(s,k)<costs[n][j]?'muted':'gold')+'">'+A.items[k]+costs[n][j]+'</span>').join('　')+'</div>'+btn('build',i,w?.id===i?'工事中':n?'増築':'新築','',!!w)+'</div>':'')+'</section>'
   }).join('')+'</div>'
 }
 function act(s,cmd,id){
  let g=s.town,i=+id
  if(cmd==='bag')return A.modal('所持品',inventory(s,Object.keys(A.items))+btn('potion',0,'回復薬を使う（＋20 AP）','wide primary',!s.items.potion||s.ap>=500))
  if(cmd==='visit'){let dest=facilities[i][2];if(['forge','dex'].includes(dest))return A.modules.gear.act(s,dest,'');if(dest==='bag')return act(s,'bag',0);A.go(dest);return}
  if(cmd==='potion'){
   if(s.ap>=500)throw Error('APが上限です')
   A.pay(s,{items:{potion:1}});A.award(s,{ap:20},'回復薬');A.close()
  }
  if(cmd==='trade'&&trades.includes(id)&&s.items[id]){
   let n=s.items[id];A.confirm('まとめて交換',A.items[id]+' ×'+n+' を交換証 '+n+'枚に換えますか？',s=>{A.pay(s,{items:{[id]:n}});A.award(s,{items:{token:n}},'討伐素材の交換')})
  }
  if(cmd==='buy'){
   const [k,n,gold,token]=products[i]
   A.confirm('交換の確認',A.items[k]+' ×'+n+' を受け取ります。残り '+(gold?(s.gold-gold)+' G':'交換証 '+(amount(s,'token')-token)),s=>{
    A.pay(s,gold?{gold}:{items:{token}});A.award(s,{items:{[k]:n}},'市場')
   })
  }
  if(cmd==='send'&&!g.ship){
   const [name,h,ap]=trips[i]
   A.confirm(name+'へ出発',h+'時間の遠征です。AP '+s.ap+' → '+(s.ap-ap)+'　帰還予定 '+stamp(Date.now()+h*3600000),s=>{
    if(s.town.ship)throw Error('遠征中です');A.pay(s,{ap});let start=Date.now();s.town.ship={start,end:start+h*3600000,id:i};A.sound('reward');A.toast('遠征隊が出発しました')
   })
  }
  if(cmd==='get'&&g.ship?.start===i&&ready(g.ship)){
   let [name,,ap]=trips[g.ship.id],items=materials(s,ap),gold=goldFor(s,ap)
   g.sailed+=ap;g.voyages++;g.ship=null
   A.award(s,{items,gold},name+'から帰還');A.sound('reward')
  }
  if(cmd==='build'&&!g.work&&g.levels[i]<3){
   let n=g.levels[i],items=Object.fromEntries(mat.map((k,j)=>[k,costs[n][j]]))
   let missing=mat.filter(k=>amount(s,k)<items[k]).map(k=>A.items[k]+' ×'+(items[k]-amount(s,k)))
   if(missing.length){
    const ap=Math.max(...mat.map((k,j)=>Math.max(0,(items[k]-amount(s,k))*perUnit[j]-g.sailed%perUnit[j])))
    return A.modal('不足している資材','<div class="stack"><h3>'+facilities[i][0]+' ・ '+facilities[i][4+n]+'</h3><p>'+missing.join('　')+'</p><p>遠征で集めるには、帰還分であと '+ap+' AP 必要です。'+(g.ship?'遠征中の積荷は未回収です。':'')+'</p><button class="primary wide" data-act="go" data-id="port">交易港へ</button><button data-act="go" data-id="shop">市場の資材を確認</button></div>')
   }
   let minutes=[5,30,60][n]
   A.confirm(facilities[i][0]+' ・ '+facilities[i][4+n],list(items)+'　工期 '+minutes+'分。ゴールドは消費しません。',s=>{
    if(s.town.work||s.town.levels[i]!==n)throw Error('工事状況が変わりました')
    A.pay(s,{items});let start=Date.now();s.town.work={id:i,start,end:start+minutes*60000};A.sound('reward')
   })
  }
  if(cmd==='finish'&&g.work?.start===i&&ready(g.work)){
   let n=g.work.id;g.work=null;g.levels[n]++;A.sound('win');A.award(s,{items:{token:g.levels[n]}},facilities[n][0]+' 竣工')
  }
 }
 function tick(s){
  document.querySelectorAll('[data-eta]').forEach(el=>{let end=+el.dataset.eta;el.textContent=eta(end);if(Date.now()>=end)el.closest('button').disabled=false})
  let p=s.town.ship,work=s.town.work
  if(p)document.querySelectorAll('[data-sail]').forEach(el=>el.style.width=Math.min(100,100*(Date.now()-p.start)/(p.end-p.start))+'%')
  if(work){
   const step=stage(work)
   document.querySelectorAll('[data-work]').forEach(el=>el.textContent=step)
   document.querySelectorAll('[data-yard]').forEach(el=>{if(el.dataset.yard!==step)el.dataset.yard=step})
  }
 }
 function valid(g){
 const nat=n=>Number.isSafeInteger(n)&&n>=0
 return !!g&&nat(g.sailed)&&nat(g.voyages)&&Array.isArray(g.levels)&&g.levels.length===13&&g.levels.every((n,i)=>nat(n)&&n<=3&&(i>=3||n>=1))&&[g.ship,g.work].every((w,i)=>w===null||w&&nat(w.id)&&w.id<(i?13:4)&&nat(w.start)&&nat(w.end)&&w.end>w.start&&Number.isFinite(new Date(w.end+32400000).getTime())&&(!i||g.levels[w.id]<3))
 }
 A.modules.town={init,act,render,tick,valid,eta,count,stage,skyline}
})();
