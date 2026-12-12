(() => {
'use strict';
// Only learning metadata is serialized. Licensed text, signed links and tutor messages are ephemeral.
const subjects=['計画','法規','構造','施工','環境・設備'];
const years={R8:'令和8',R7:'令和7',R6:'令和6',R5:'令和5',R4:'令和4',R3:'令和3',R2:'令和2',R1:'令和元',H30:'平成30',H29:'平成29'};
const modes={local:'自主練習',past:'過去問',report:'復習帳',ai:'AI賢者'};
const filters={random:'ランダム',new:'未回答',wrong:'前回の誤答',due:'復習時期',star:'ブックマーク',mock:'模擬試験（最後に採点）'};
const cloud=()=>RA.modules.cloud;
const owner=()=>cloud()?.loggedIn()?cloud().url()+'|'+cloud().uid():'';
const esc=v=>RA.escape(String(v??''));
const el=id=>document.getElementById('ac-'+id);
const btn=(key,text,id='',css='',attr='')=>`<button type="button" data-act="academy:${key}" data-id="${esc(id)}" class="${css}" ${attr}>${text}</button>`;
const select=(id,label,opts,value)=>`<label>${label}<select id="ac-${id}">${Object.entries(opts).map(([k,v])=>`<option value="${esc(k)}" ${k===String(value)?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`;
const jump=(route,label,icon)=>`<button data-act="go" data-id="${route}">${RA.icon(icon)} ${label}</button>`;
const init=()=>({index:{},days:{},history:[],ai:{date:'',count:0}});
const today=(s,d=RA.day())=>{
  const v=s.academy?.days?.[d];
  return {attempts:v?.attempts||0,correct:v?.correct||0,unique:v?.unique||0};
};
function shuffle(input){
  const a=[...input];
  for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a;
}
const datePlus=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const ratio=(n,d)=>d?Math.round(n/d*100)+'%':'—';
let tab='local', session=null, loading='', warning='', chat=[], link=null, pack=null, seq=0;
let params={topic:'all',year:'all',count:5,filter:'random'};
function logout(){
  seq++; loading=''; chat=[]; pack=null; link=null; warning='';
  if(session?.owner)session=null;
  else session?.qs.forEach(q=>delete q.comment);
  if(tab==='ai'||tab==='past')tab='local';
}
function reset(){seq++; session=null; loading=''; warning=''; link=null}
const list=[];
function add(topic,question,correct,wrong,explanation){
  const id='l'+list.length;
  list.push({id,topic,question,choices:[String(correct),...wrong.map(String)],explanation});
}
// Stable IDs give calculation drills the same review history across devices.
for(let i=0;i<8;i++) for(let j=0;j<8;j++){
  const L=2*(i+2), P=4*(j+3), w=2*(j+2), A=10*(i+2), F=2*(j+3);
  add('構造',`スパン${L} mの単純梁の中央に${P} kNの集中荷重が作用する。自重を無視したとき、片側の鉛直反力は？`,`${P/2} kN`,[`${P} kN`,`${P/4} kN`,`${P*2} kN`],`左右対称なので、反力はそれぞれ P/2 = ${P/2} kN。`);
  add('構造',`スパン${L} mの単純梁に全長等分布荷重${w} kN/mが作用する。最大曲げモーメントの大きさは？`,`${w*L*L/8} kN·m`,[`${w*L*L/4} kN·m`,`${w*L*L/2} kN·m`,`${w*L*L/16} kN·m`],`中央で最大。M = wL²/8 = ${w}×${L}²/8 = ${w*L*L/8} kN·m。`);
  add('構造',`断面積${A} mm²の部材に軸方向の引張力${F} kNが作用する。平均引張応力度は？`,`${+(F*1000/A).toFixed(2)} N/mm²`,[100,10000,500].map(k=>`${+(F*k/A).toFixed(2)} N/mm²`),`σ = N/A。1 kN = 1000 Nなので ${F*1000}/${A} ≒ ${+(F*1000/A).toFixed(2)} N/mm²。`);
}
add("環境・設備",'熱貫流率Uの単位として適切なものは？','W/(m²·K)',['W/(m·K)','J/kg','m²·K/W'],'Uは単位面積・温度差当たりの熱流率。m²·K/Wは熱抵抗の単位。');
add("環境・設備",'熱橋とは何か？','周囲より熱が伝わりやすい部分',['熱を全く伝えない部分','空調用のダクト','日射を遮る庇'],'断熱の不連続や熱伝導率の高い部材により熱が流れやすくなる部分。');
add("環境・設備",'冬に窓表面の結露が起きる条件は？','表面温度が室内空気の露点温度を下回る',['表面温度が室温を上回る','室内空気が完全に乾燥する','窓の熱抵抗が無限大になる'],'表面で空気が冷やされ、露点を下回ると水蒸気が凝結する。');
add("環境・設備",'換気量が一定で室容積が2倍になると換気回数は？','半分',['2倍','4倍','変わらない'],'換気回数=換気量/室容積。');
add("環境・設備",'同じ材料・面積・温度差の壁で厚さを2倍にしたとき、定常熱伝導による熱流は？','半分',['2倍','4倍','変わらない'],'表面熱抵抗などを無視すると熱流は厚さに反比例する。');
add("施工",'コンクリートの打込み後、適切な養生を行う主な目的は？','水和反応に必要な温度・水分を保つ',['水分を直ちに完全除去する','全ての鉄筋を加熱する','凝結前に振動を永久に続ける'],'湿潤・温度管理は強度発現や耐久性に重要。');
add("施工",'鉄筋コンクリートのかぶり厚さはどこからどこまで？','コンクリート表面から最外側鉄筋の表面まで',['鉄筋中心から部材中心まで','鉄筋の直径だけ','型枠の厚さだけ'],'鉄筋表面までの最短距離。耐久性や耐火性に関係する。');
add("施工",'施工現場で図面と現況が食い違った場合、まず適切な行動は？','作業を安全に止め、関係者へ報告・確認する',['独断で変更する','食い違いを記録しない','完成後まで放置する'],'安全・品質を優先し、設計図書と現況を確認して承認を得る。');
add("施工",'木材が乾燥するとき、一般に繊維方向より寸法変化が大きい方向は？','繊維に直交する方向',['繊維方向のみ','どの方向も必ず同じ','どの方向も変化しない'],'木材は異方性があり、繊維直交方向の収縮が大きい。');
add("施工",'コンクリートの水セメント比とは？','水の質量をセメントの質量で割った比',['砂の体積を水の体積で割った比','セメントの質量を水の質量で割った比','粗骨材の質量を砂の質量で割った比'],'W/Cは水質量÷セメント質量。一般に百分率で表す。');
add('計画','縮尺1/100の平面図で、壁の長さが36 mmのとき実長は？','3.6 m',['36 m','0.36 m','360 m'],'図上の長さを100倍すると3,600 mm。1,000 mmが1 m。');
add('計画','隣接する室の位置関係や動線を、円や線で模式的に整理する図は？','バブルダイアグラム',['矩計図','天井伏図','配筋図'],'設計初期に各空間のつながりやまとまりを検討する。');
add('計画','商業施設の計画でバックヤードを設ける主な目的は？','搬入や在庫管理を客用空間から分ける',['客の入店を制限する','天井の高さを統一する','日射を遮る'],'サービス動線と来客動線の交錯を抑え、業務の効率と安全を保つ。');
add('計画','各階の室が廊下の両側に並ぶ集合住宅の平面形式は？','中廊下型',['片廊下型','テラスハウス型','中庭型'],'中廊下型は廊下を挟む両側に住戸が配置される。');
add('計画','蹴上げを180 mmで均等にした階段が、階高2,880 mmを結ぶ。蹴上げの数は？','16',['14','15','17'],'階高を蹴上げで割る。2,880 ÷ 180 = 16。');
add('法規','建ぺい率を計算するために敷地面積で割る面積は？','建築面積',['延べ面積','専有面積','容積率算定用の床面積の合計'],'建ぺい率は建築面積の敷地面積に対する割合。建築基準法第53条を参照。');
add('法規','敷地200 m²、容積率算定に用いる延べ面積300 m²のとき、容積率は？','150%',['60%','67%','250%'],'延べ面積 ÷ 敷地面積 × 100 = 150%。建築基準法第52条を参照。');
add('法規','建築基準法上の居室に該当する一般的な例は？','住宅の寝室',['玄関','廊下','便所'],'居住、執務、作業、集会、娯楽などのため継続的に使用する室。第2条を参照。');
add('法規','建築基準法において、建築主にあたるのは？','建築工事の注文者など',['図面の製本者','敷地の隣接者','現場を見学する学生'],'建築工事の注文者又は請負契約によらないで自らその工事をする者。第2条を参照。');
add('法規','建築基準法の主要構造部の例として適切なのは？','柱（間柱を除く主要な柱）',['構造上重要でない間仕切壁','屋外階段','最下階の床'],'主要構造部は壁・柱・床・はり・屋根・階段で、構造上重要でない一定の部分を除く。第2条を参照。');

function scrambled(q){
  const order=shuffle(q.choices.map((_,i)=>i));
  return {...q,options:order.map(i=>q.choices[i]),answers:[order.indexOf(q.correct||0)]};
}
function normalize(data){
  if(!Array.isArray(data?.questions))throw Error('過去問データの形式を確認してください。');
  const map=new Map();
  for(const raw of data.questions){
    if(!raw||!Object.hasOwn(years,raw.year))continue;
    const topic=({'学科Ⅰ':'計画','学科Ⅱ':'法規','学科Ⅲ':'構造','学科Ⅳ':'施工'})[raw.subject];
    if(typeof topic!=='string')continue;
    const no=Number(raw.no||(''+(raw.id||'')).match(/\d+$/)?.[0]);
    const id='p'+raw.year+'-'+subjects.indexOf(topic)+'-'+(no||String(raw.id||'').slice(0,55));
    if(!raw.id&&!no)continue;
    const answers=Array.isArray(raw.answers)?[...new Set(raw.answers.map(x=>String(x).normalize('NFKC').trim()))]:[];
    const valid=answers.every(x=>/^[1-5]$/.test(x));
    const pdf=String(raw.pdf||'');
    const page=Number(raw.page);
    map.set(id,{id,topic,year:raw.year,no:no||'?',question:String(raw.text||'抽出できない問題です。原本を確認してください。'),options:['1','2','3','4','5'],
      answers:valid?answers.map(v=>Number(v)-1):[],pdf:/^[^/\\?#\x00-\x1f]+\.pdf$/i.test(pdf)?pdf:'',page:Number.isSafeInteger(page)&&page>0?page:1,
      explanation:'出題当時の正答表を使用。法改正や基準の変更にご注意ください。'});
  }
  if(!map.size)throw Error('読み込める過去問がありません。');
  return [...map.values()];
}
async function request(path,payload){
  const ctrl=new AbortController(),tm=setTimeout(()=>ctrl.abort(),40000);
  try{
    const r=await cloud().request(path,{signal:ctrl.signal,cache:'no-store',...(payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})});
    if(!r.ok)throw Error(r.status===429?'利用回数の上限です。':'取得できませんでした（HTTP '+r.status+'）。');
    return await r.json();
  }finally{clearTimeout(tm)}
}
function task(label,fn){
  if(loading)return;
  const me=owner(),n=++seq;
  if(!me)throw Error('設定からクラウドにログインしてください。');
  loading=label;warning='';
  Promise.resolve().then(fn).then(apply=>{
    if(n===seq&&me===owner())apply();
  }).catch(err=>{
    if(n===seq)warning=(err.message?.match(/^(利用回数|取得でき|過去問|読み込|応答形式|条件に|原本)/)?err.message:'接続とサービス設定を確認してください。')+' 無料の自主練習は引き続き使えます。';
  }).finally(()=>{
    if(n===seq){loading='';if(RA.route==='academy')RA.refresh()}
  });
}
function matches(q,z,filter){
  switch(filter){
    case 'new': return !z?.tries;
    case 'wrong':return z?.last===false;
    case 'due':return !!z?.due&&z.due<=RA.day();
    case 'star':return !!z?.star;
    default:return true;
  }
}
function start(s,src,pool,p){
  let rows=pool.filter(q=>(p.topic==='all'||p.topic===q.topic)&&(src!=='past'||p.year==='all'||p.year===q.year)&&matches(q,s.academy.index[q.id],p.filter));
  if(!rows.length)throw Error('条件に合う問題がありません。絞り込みを変更してください。');
  if(src==='past'&&p.filter==='mock'&&p.year!=='all')rows.sort((a,b)=>subjects.indexOf(a.topic)-subjects.indexOf(b.topic)||a.no-b.no);
  else if(src==='local'&&p.topic==='all'){
    // Interleave subjects so calculation variants do not crowd out the other disciplines.
    const groups=shuffle(subjects).map(t=>shuffle(rows.filter(q=>q.topic===t)));
    rows=[];
    while(groups.some(g=>g.length))for(const g of groups)if(g.length)rows.push(g.pop());
  }else rows=shuffle(rows);
  rows=rows.slice(0,p.count);
  session={src,qs:src==='past'?rows:rows.map(scrambled),pos:0,marks:[],owner:src==='local'?'':owner(),mock:p.filter==='mock',start:Date.now(),end:0,review:null};
  warning='';link=null;
  top();
}
function top(){requestAnimationFrame(()=>document.querySelector('.ac-wrap')?.scrollIntoView({block:'start'}))}
function readParams(){
  return {topic:el('topic').value,year:el('year')?.value||'all',count:Number(el('count').value),filter:el('filter')?.value||'random'};
}
function title(q){
  return q.year?years[q.year]+'年 · '+q.topic+' No.'+q.no:q.topic;
}
function record(s,q,i){
  const d=RA.day(),a=s.academy,ok=q.answers.includes(i);
  if(i===-1||!q.answers.length||session.src==='ai')return;
  const z=a.index[q.id]??={};
  const r=a.days[d]??={attempts:0,correct:0,unique:0};
  const first=z.day!==d;
  r.attempts++;r.correct+=+ok;
  if(first)r.unique++;
  z.tries=(z.tries||0)+1;z.correct=(z.correct||0)+Number(ok);z.topic=q.topic;z.last=ok;z.day=d;
  if(!ok)z.stage=0;else if(!z.due||z.due<=d)z.stage=Math.min((z.stage||0)+1,5);
  z.due=datePlus(d,[1,1,3,7,14,30][z.stage||0]);
  a.history.unshift([Date.now(),q.id,ok,i]);
  if(a.history.length>1500)a.history.length=1500;
  if(first&&r.unique<=10)RA.award(s,{ability:'arch',xp:r.unique<=3?5:0,items:{ore:1},ap:r.unique%2?0:1},'学院 · '+title(q));
}
function aiCount(s){return s.academy.ai.date===RA.day()?s.academy.ai.count:0}
function paid(s,payload,detail){
  if(loading||(!detail&&tab!=='ai'))return;
  if(!owner())throw Error('クラウドにログインしてください。');
  const count=aiCount(s);
  if(count>=3)throw Error('本日の上限に達しました。自主練習をご利用ください。');
  s.academy.ai={date:RA.day(),count:count+1};
  task('賢者が考えています…',async()=>{
    const r=await request('/functions/v1/ra-tutor',payload);
    if(payload.mode==='chat'){
      if(typeof r.answer!=='string'||!r.answer.trim())throw Error('応答形式が不正です。');
      if(detail)return ()=>{detail.comment=r.answer.slice(0,3500)};
      return ()=>{chat=[...payload.messages,{role:'assistant',content:r.answer.slice(0,3500)}].slice(-8)};
    }
    if(!Array.isArray(r.questions)||r.questions.length!==payload.count||r.questions.some(q=>!q||typeof q.question!=='string'||!Array.isArray(q.options)||q.options.length!==4||q.options.some(x=>typeof x!=='string')||new Set(q.options).size!==4||!Number.isInteger(q.answer)||q.answer<0||q.answer>3||typeof q.explanation!=='string'))throw Error('応答形式が不正です。');
    const pool=r.questions.map((q,i)=>({id:'a'+i,topic:payload.topic,question:q.question,choices:q.options,correct:q.answer,explanation:q.explanation}));
    return ()=>start(RA.s,'ai',pool,{topic:'all',filter:'random',count:payload.count});
  });
}
function act(s,cmd,id){
  const z=session,q=z?.qs[z.review??z.pos];
  if(z?.owner&&z.owner!==owner()){logout();RA.toast('再ログインしてください');return}
  switch(cmd){
    case 'tab': if(!Object.hasOwn(modes,id))return;reset();tab=id;break;
    case 'exit':
      if(!z)return;
      if(z.end)reset();
      else RA.confirm('演習を終える','ここまでの採点記録は残ります。',()=>{reset();top()});
      break;
    case 'begin': {
      params=readParams();
      const p=params;
      if(tab==='local'){start(s,tab,list,p);break}
      if(tab==='past'){
        task('保管庫を開いています…',async()=>{
          const me=owner();
          const rows=pack?.owner===me?pack.rows:normalize(await request('/storage/v1/object/authenticated/ra-exams/exam-db.json'));
          return ()=>{pack={rows,owner:me};start(RA.s,'past',rows,p)};
        });
      }
      break;
    }
    case 'answer': {
      const n=Number(id);
      if(!q||z.end||z.marks[z.pos]!=null||!Number.isInteger(n)||n< -1||n>=q.options.length)return;
      record(s,q,n);z.marks.push(n);
      if(z.mock)advance(z);else top();
      break;
    }
    case 'next':if(!q||z.end||z.marks[z.pos]==null)return;advance(z);break;
    case 'review':if(z?.end&&z.qs[Number(id)]){z.review=Number(id);link=null;top()}break;
    case 'back':if(z?.end){z.review=null;link=null;top()}break;
    case 'star':if(q&&z.src!=='ai'){
      const x=s.academy.index[q.id]??={};x.star=!x.star;x.topic=q.topic;
    }break;
    case 'pdf':
      if(!q?.pdf||z.src!=='past')return;
      link=null;
      task('リンクを作成中…',async()=>{
        const r=await request('/storage/v1/object/sign/ra-exams/'+encodeURIComponent(q.pdf),{expiresIn:300});
        const path=r.signedURL||r.signedUrl;
        if(typeof path!=='string'||!path.startsWith('/object/sign/ra-exams/'))throw Error('原本リンクの形式が不正です。');
        const url=new URL('/storage/v1'+path,cloud().url());
        if(url.protocol!=='https:'||!url.pathname.startsWith('/storage/v1/object/sign/ra-exams/'))throw Error('原本リンクが不正です。');
        return ()=>{if(session===z&&z.qs[z.review??z.pos]===q)link={id:q.id,url:url.href+'#page='+q.page,expires:Date.now()+290000}};
      });
      break;
    case 'explain':{
      if(!q||z.src!=='local'||z.marks[z.review??z.pos]==null||q.comment||!owner())return;
      const msg='次の自主練習の答えについて、根拠と誤りやすい点を日本語で説明してください。\n'+q.question+'\n正答 '+q.options[q.answers[0]]+'\n'+q.explanation;
      RA.confirm('AI賢者の追加解説','この自主練習の問題・正答・解説を外部AIに送信します。API料金が発生し、本日の送信1回分を使います。',state=>paid(state,{mode:'chat',messages:[{role:'user',content:msg}]},q));
      break;
    }
    case 'ask':
    case 'generate':{
      let payload;
      if(cmd==='ask'){
        const msg=el('message').value.trim().slice(0,1000);
        if(!msg)throw Error('相談内容を入力してください。');
        payload={mode:'chat',messages:[...chat,{role:'user',content:msg}].slice(-7)};
      }else{
        const {topic,count}=readParams();
        params={...params,topic};
        payload={mode:'quiz',topic:topic==='all'?'おまかせ':topic,count};
      }
      RA.confirm('AI賢者を利用',cmd==='ask'?'会話の直近7件までを外部AIに送信します。API料金が発生します。':'分野と問題数を外部AIに送信します。API料金が発生します。',state=>paid(state,payload));
      break;
    }
    case 'clear':reset();chat=[];break;
    case 'cancel':reset();break;
  }
}
function advance(z){
  if(z.pos+1===z.qs.length)z.end=Date.now();else z.pos++;
  link=null;warning='';top();
}
function duration(ms){const sec=Math.floor(ms/1000);return Math.floor(sec/60)+'分'+String(sec%60).padStart(2,'0')+'秒'}
function results(z){
  let correct=0,graded=0;
  const rows=z.qs.map((q,i)=>{
    const n=z.marks[i],valid=n!==-1&&q.answers.length>0,ok=q.answers.includes(n);
    if(valid)graded++;
    if(ok)correct++;
    return btn('review',`<strong class="${ok?'ac-yes':'ac-no'}">${!valid?'－':ok?'○':'×'} ${i+1}</strong> ${esc(title(q))} ${RA.icon('arrow',17)}`,i,'ac-review');
  });
  return `<div class="panel ac-intro"><h2>演習の結果</h2><div class="ac-num">${correct} / ${graded} <small>正解</small></div>
    <p>${duration(z.end-z.start)} · 採点外 ${rows.length-graded}問</p></div>${btn('exit','学院へ戻る','','primary wide')}
    <p class="muted small">${z.src==='ai'?'AIの採点は参考値です。記録や報酬には含めません。':'各問を開いて正答を確認できます。時間はタイマーで別途記録してください。'}</p>
    <div class="grid">${rows.join('')}</div>${rows.length>8?btn('exit','学院へ戻る','','wide'):''}`;
}
function question(s,z){
  if(z.end&&z.review===null)return results(z);
  const index=z.review??z.pos,q=z.qs[index],selected=z.marks[index],done=selected!=null,past=z.src==='past',ai=z.src==='ai';
  const ok=q.answers.includes(selected),pinned=s.academy.index[q.id]?.star;
  const pdf=link?.id===q.id&&link.expires>Date.now();
  return `<div class="between"><span class="gold">${z.mock?'模擬試験':modes[z.src]}　${index+1} / ${z.qs.length}</span>
   ${z.end?btn('back','結果へ'):btn('exit','終了')}</div>
   <div class="bar"><i style="width:${(index+1)*100/z.qs.length}%"></i></div>
   <section class="panel stack">
   <div class="between"><div><h3>${esc(title(q))}</h3><small class="muted" id="ac-elapsed">${duration((z.end||Date.now())-z.start)}</small></div>${ai?'':btn('star',pinned?'★ 保存済み':'☆ 保存','',pinned?'gold':'')}</div>
   ${past?`<p class="small muted">出題当時の問題です。図面・表は原本を優先してください。</p>
   ${q.pdf?pdf?`<a id="ac-signed" class="btn ac-link" rel="noopener noreferrer" target="_blank" href="${esc(link.url)}">原本PDFを開く · p.${q.page} ↗</a>`:btn('pdf','原本PDFのリンクを取得 · p.'+q.page,'','wide',loading?'disabled':''):'<small>原本未登録</small>'}`:''}
   <div class="ac-question">${esc(q.question)}</div>
   <div class="${past?'ac-numbers':'ac-choices'}">${q.options.map((o,i)=>btn('answer',
      `${past?'':'<b>'+ (i+1)+'</b>'}<span>${esc(o)}${done&&selected===i?' ✓':''}</span>`,
      i,done&&q.answers.includes(i)?'ac-right':selected===i?'ac-miss':'',done?'disabled':'')).join('')}</div>
   ${done?`<section class="ac-note"><h3 class="${ok?'ac-yes':'ac-no'}">${!q.answers.length?'正答未登録・採点保留':selected===-1?'見送り':ok?'正解':'不正解'}${q.answers.length?'　正答 '+q.answers.map(i=>i+1).join(' / '):''}</h3>
     <div class="ac-pre">${esc(q.explanation)}</div></section>
     ${z.src==='local'&&owner()?(q.comment?`<div class="ac-note"><h3>AI解説（参考）</h3><div class="ac-pre">${esc(q.comment)}</div></div>`:btn('explain','AIで詳しく見る（有料）','','wide',loading||aiCount(s)>=3?'disabled':'')):''}
     ${z.end?btn('back','結果へ戻る','','primary wide'):btn('next',index+1===z.qs.length?'結果を確認':'次の問題','','primary wide')}`:btn('answer','この問題を見送る','-1','wide')}
   <small class="muted">${ai?'AIが生成した練習問題です。解答は参考書等で検証してください。':past?'出典　公益財団法人 建築技術教育普及センター':'学院のオリジナル問題'}</small></section>`;
}
function report(a){
  const all=Object.values(a.index);
  const progress=subjects.map(topic=>{
    const items=all.filter(o=>o.topic===topic&&o.tries),n=items.reduce((v,o)=>v+o.tries,0),k=items.reduce((v,o)=>v+o.correct,0);
    return {topic,n,k};
  }).sort((a,b)=>(a.n?a.k/a.n:2)-(b.n?b.k/b.n:2));
  const trend=Array.from({length:7},(_,i)=>{
    const d=datePlus(RA.day(),i-6),x=a.days[d],rate=x?Math.round(100*x.correct/x.attempts):0;
    return `<div><small>${x?rate+'%':'—'}</small><div class="ac-hist"><i style="height:${rate}%"></i></div>${d.slice(5).replace('-','/')}</div>`;
  }).join('');
  const marks=all.filter(o=>o.star).length,errors=all.filter(o=>o.last===false).length,due=all.filter(o=>o.due<=RA.day()).length;
  return `<section class="panel stack"><h2>復習の目安</h2><div class="ac-stats"><div>復習時期<b>${due}</b></div><div>前回の誤答<b>${errors}</b></div><div>保存済み<b>${marks}</b></div></div>
  <p class="muted small">自主練習・過去問の出題条件で絞り込めます。復習間隔は正解で1・3・7・14・30日、誤答で翌日に戻ります。</p></section>
  <section class="panel stack"><h2>科目別正答率</h2>${progress.map(x=>`<div><div class="between"><span>${x.topic}</span><span>${x.k} / ${x.n}　${ratio(x.k,x.n)}</span></div><div class="bar"><i style="width:${x.n?x.k/x.n*100:0}%"></i></div></div>`).join('')}
  <h3>直近7日の正答率</h3><div class="ac-chart">${trend}</div></section>
  <section class="panel stack"><h2>解答履歴</h2>${a.history.slice(0,20).map(([t,key,ok,i])=>{
    const info=a.index[key],parts=key.slice(1).split('-');
    const text=key.startsWith('l')?'自主練習 '+key.slice(1):`${years[parts[0]]||''}年 No.${parts[2]}`;
    return `<div class="between small"><span class="${ok?'ac-yes':'ac-no'}">${ok?'○':'×'}</span><span>${esc(info?.topic)} · ${esc(text)}</span><span>#${i+1}　${esc(RA.day(t).slice(5))}</span></div>`;
  }).join('')||'まだ履歴がありません。'}<small class="muted">直近20件を表示。採点保留・見送り・AIは除外します。</small></section>`;
}
function course(s){
  const past=tab==='past',ai=tab==='ai',me=owner();
  const topics={all:'全科目'};
  for(const topic of subjects)if(!past||topic!=='環境・設備')topics[topic]=topic;
  const offline=(past||ai)&&!me;
  const count=ai?[1,3,5]:past?[1,3,5,10,25,50,100]:[1,3,5,10,25];
  const disabled=loading||offline||(ai&&aiCount(s)>=3)?'disabled':'';
  const controls=`<div class="grid">${select('topic','科目',topics,params.topic)}${select('count','問題数',Object.fromEntries(count.map(x=>[x,x+'問'])),count.includes(params.count)?params.count:5)}</div>`;
  const auth=offline?`<p>利用にはログインが必要です。</p>${jump('settings','設定へ','settings')}`:'';
  if(ai)return `<section class="panel stack"><h2>AI賢者</h2><p class="small">任意の外部AIを利用します。別途API料金が発生します。個人情報・過去問の本文・秘密情報は送信しないでください。</p>
    <span class="gold">本日の送信　${aiCount(s)} / 3 回</span><small class="muted">失敗時も端末の送信回数に含みます。サーバーの設定で制限される場合があります。</small>${auth}</section>
    <section class="panel stack"><h3>練習問題を作る</h3>${controls}${btn('generate','生成を依頼','','wide',disabled)}</section>
    <section class="panel stack"><h3>学習・仕事・生活の相談</h3>
    ${chat.map(m=>`<div class="ac-note"><b class="gold">${m.role==='user'?'あなた':'賢者'}</b><div class="ac-pre">${esc(m.content)}</div></div>`).join('')}
    <textarea id="ac-message" rows="4" maxlength="1000" placeholder="例　資格勉強の週間計画を立てたい" aria-label="相談内容"></textarea>
    ${btn('ask','相談する','','primary wide',disabled)}${btn('clear','会話を消去')}<small class="muted">会話はこの画面の一時記憶のみです。生成された答えは公式採点に利用しません。</small></section>`;
  return `<section class="panel stack"><div class="between"><h2>${past?'二級建築士　過去問':'建築の基礎演習'}</h2><span class="tag">${past?'非公開':'無料'}</span></div>
   ${past?'<small class="muted">科目「計画」には環境・設備も含まれます。年度を指定した模試は科目・問題番号順です。</small>':''}
   ${controls}
   ${past?select('year','実施年度',{all:'全年度',...Object.fromEntries(Object.entries(years).map(([k,v])=>[k,v+'年']))},params.year):''}
   ${select('filter','出題条件',filters,params.filter)}
   ${auth}${btn('begin',RA.icon('book')+' 演習を開始','','primary wide',disabled)}
   <small class="muted">対象が少ない場合は該当分だけ出題します。模擬試験では全問終了後に答えを表示します。</small>
   ${past?`<p class="small">${pack&&pack.owner===me?pack.rows.length+'問 読込済み':'開始時に非公開保管庫から読み込みます。'}<br>出典　<a href="https://www.jaeic.or.jp/shiken/2k/2k-mondai.html" target="_blank" rel="noopener noreferrer">建築技術教育普及センター</a></p>`:`<p class="small muted">計画・法規・施工・環境設備は各5問、構造は計算条件を変えた192問。法規の詳細は最新の法令集で確認してください。</p>`}</section>`;
}
function render(s){
  const stat=today(s);
  const timer=s.missions.timer?'<button class="between" data-act="go" data-id="timer"><span>'+RA.icon('clock')+' '+esc(s.missions.timer.name)+'</span><span class="gold" data-timeleft></span></button>':'<button data-act="go" data-id="timer">'+RA.icon('clock')+' 集中タイマー・学習時間を記録</button>';
  const alert=loading?`<section class="panel between" role="status">${esc(loading)}${btn('cancel','中止')}</section>`:warning?`<div class="ac-note" role="alert">${esc(warning)} ${btn('tab','自主練習へ','local')}</div>`:'';
  if(session&&(!session.owner||session.owner===owner()))return `<div class="ac-wrap stack">${timer}${alert}${question(s,session)}</div>`;
  return `<div class="ac-wrap stack">
   <section class="panel ac-intro stack">
     <div class="between"><h2>${RA.icon('book')}　王立学院</h2>${jump('timer',RA.modules.missions?.running(s)?'計測中':'集中する','clock')}</div>
     <div class="ac-stats"><div>今日の解答<b>${stat.attempts}問</b></div><div>正答率<b>${ratio(stat.correct,stat.attempts)}</b></div><div>報酬対象<b>${Math.min(10,stat.unique)} / 10</b></div></div>
   </section>
   <div class="tabs ac-tabs">${Object.entries(modes).map(([k,v])=>btn('tab',v,k,tab===k?'active':'')).join('')}</div>
   ${alert}${tab==='report'?report(s.academy):course(s)}
   ${tab==='local'||tab==='past'?'<section class="panel small muted">同じ問題の報酬は1日1回。最初の3問に各5 EXP、10問まで各強化結晶1個、2問ごとに1 AP。賢者の時間は集中タイマーで記録してください。</section>':''}</div>`;
}
function tick(){
  if(RA.route!=='academy')return;
  if(session?.owner&&session.owner!==owner()){logout();RA.refresh();return}
  const time=el('elapsed');
  if(time&&session&&!session.end)time.textContent=duration(Date.now()-session.start);
  if(link&&Date.now()>=link.expires){link=null;RA.refresh()}
}
RA.modules.academy={init,act,render,today,tick,logout,clear:logout};
})();
