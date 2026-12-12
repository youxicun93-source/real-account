'use strict';
(() => {
  const SESSION = 'ra.v2.connection', BASE = 'ra.v2.synced', UNDO = 'ra.v2.before-replace';
  const TABLE = '/rest/v1/real_account_state_v2';
  const read = key => {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  };
  const clone = value => JSON.parse(JSON.stringify(value));
  const fail = message => { throw new Error(message); };
  const esc = value => RA.escape(String(value ?? ''));
  const date = ms => ms ? new Date(ms).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',hour12:false}) : '—';
  const uuid = id => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
  const validProject = url => /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url);
  function publicKey(key) {
    if (/^sb_publishable_[\w-]+$/.test(key)) return true;
    try {
      return key.split('.').length === 3 &&
        JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role === 'anon';
    } catch { return false; }
  }
  function saved() {
    const c = read(SESSION);
    return c && validProject(c.url) && publicKey(c.key) && uuid(c.user) && c.token && c.refresh ? c : null;
  }
  let session = saved(), epoch = 0, refreshPromise, syncing = false, again = false, timer, delay = 2500;
  let conflict = null, preview = null, pending = false, busyLogin = false, paused = false;
  let message = '', last = read(BASE)?.time;
  function assertSession(e) {
    if (!session || e !== epoch || saved()?.id !== session.id) fail('接続状態が変わりました。設定を再確認してください。');
  }
  function status() {
    return !session ? '端末保存' : paused ? '再接続' : conflict ? '同期競合' :
      syncing ? '同期中' : message ? '要確認' : pending ? '同期待ち' : '同期済み';
  }
  function paint() {
    document.querySelectorAll('[data-cloud-status]').forEach(el => el.textContent = status());
    const node = document.getElementById('ra-cloud-info');
    if (node) node.textContent = message || (!session ? '端末に保存しています。' :
      conflict ? '記録が異なるため、自動保存の送受信を停止しました。' :
      last ? '最終同期　' + date(last) : 'クラウドの記録を確認します。');
    const compare = document.getElementById('ra-cloud-compare');
    if (compare) compare.hidden = !conflict;
  }
  async function send(url, options = {}) {
    const ctl = new AbortController(), timeout = setTimeout(() => ctl.abort(), 24000);
    try {
      return await fetch(url,{ ...options, signal:options.signal || ctl.signal,
        cache:'no-store', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer' });
    } catch { fail('通信できません。圏外では端末に保存し、復帰後に再試行します。'); }
    finally { clearTimeout(timeout); }
  }
  async function token(c, grant, body) {
    const res = await send(c.url + '/auth/v1/token?grant_type=' + grant,
      { method:'POST', headers:{apikey:c.key,'Content-Type':'application/json'},body:JSON.stringify(body) });
    if (!res.ok) {
      if (grant === 'refresh_token' && (res.status === 400 || res.status === 401)) {
        paused = true;
        fail('認証期限が切れました。ログアウトしてから再接続してください。');
      }
      fail('ログインに失敗しました。入力内容をご確認ください。');
    }
    const data = await res.json();
    if (!data.access_token || !data.refresh_token || !uuid(data.user?.id) ||
        (c.user && c.user !== data.user.id)) fail('認証の応答が不正です。');
    return { ...c, user:data.user.id, token:data.access_token, refresh:data.refresh_token,
      expiry:Date.now() + (Number(data.expires_in) || 3600) * 1000 };
  }
  async function valid(e) {
    assertSession(e);
    if (paused) fail('ログインし直してください。');
    if (session.expiry > Date.now()+60000) return;
    if (!refreshPromise) {
      const work = async () => {
        assertSession(e);
        const c = saved();
        if (c.expiry > Date.now()+60000) { session=c; return; }
        const next = await token(c,'refresh_token',{refresh_token:c.refresh});
        assertSession(e);
        localStorage.setItem(SESSION,JSON.stringify(next)); session = next;
      };
      refreshPromise = (navigator.locks ? navigator.locks.request('ra.v2.auth',work) : work())
        .finally(() => { refreshPromise = null; });
    }
    await refreshPromise;
  }
  async function request(path, options = {}) {
    const e = epoch;
    if (!session) fail('設定からクラウドにログインしてください。');
    const statePath = path === TABLE || path.startsWith(TABLE+'?');
    const examPath = /^\/storage\/v1\/object\/(?:authenticated|sign)\/ra-exams\/[^?#]+$/.test(path);
    if (!(statePath || examPath || path === '/functions/v1/ra-tutor') ||
        /\.\.|%2e|%5c|[\\\x00-\x1f]/i.test(path)) fail('送信先が不正です。');
    await valid(e); assertSession(e);
    const headers = new Headers(options.headers);
    if (options.body && !headers.has('Content-Type')) headers.set('Content-Type','application/json');
    headers.set('apikey',session.key); headers.set('Authorization','Bearer '+session.token);
    const response = await send(session.url + path,{ ...options, headers });
    assertSession(e);
    return response;
  }
  function purge() {
    const a = RA.modules.academy;
    if (a?.logout) a.logout(); else a?.clear?.();
  }
  function switchTo(next) {
    epoch++; clearTimeout(timer); pending=!!next; paused=false; conflict=preview=null; message='';
    session=next; last=read(BASE)?.time; purge(); RA.close(); RA.refresh(); paint();
    if (session) schedule(50);
  }
  async function login() {
    if (busyLogin || session) return;
    const form = document.getElementById('ra-login');
    const url=form.elements.project.value.trim().replace(/\/$/,''), key=form.elements.publishable.value.trim(),
      email=form.elements.email.value.trim(), password=form.elements.password.value;
    form.elements.password.value='';
    if (!validProject(url) || !publicKey(key) || !email || !password)
      return RA.toast('プロジェクトのURL・公開キー・メール・パスワードをご確認ください。');
    busyLogin=true; message='認証中…'; paint();
    try {
      if (!window.isSecureContext || !crypto.subtle) fail('https または localhost で開いてください。');
      const c=await token({url,key,email,id:crypto.randomUUID()},'password',{email,password});
      if (session || saved()) fail('別のタブで接続が変わりました。設定をご確認ください。');
      const base=read(BASE);
      if (base && base.owner !== c.url+'/'+c.user)
        fail('別の利用者の記録とは同期できません。この端末で以前使ったアカウントに接続してください。');
      localStorage.setItem(SESSION,JSON.stringify(c));
      switchTo(c);
    } catch (err) { message=err.message; RA.toast(message); }
    finally { busyLogin=false; paint(); }
  }
  function disconnect() {
    const c=session;
    localStorage.removeItem(SESSION);
    switchTo(null);
    if (c) send(c.url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:c.key,Authorization:'Bearer '+c.token}})
      .catch(()=>{});
    RA.toast('この端末の接続を解除しました。ゲームの記録は残ります。');
  }

  // JSONB reorders object members. Compare canonical values, never raw serialized bytes.
  const canonical = obj => JSON.stringify(obj, (k,v) =>
    v && typeof v==='object' && !Array.isArray(v) ?
      Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])) : v);
  async function fingerprint(text) {
    const hash = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
    return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  }
  function check(data) {
    try {
      JSON.stringify(data,(k,v)=>{
        if (['__proto__','prototype','constructor'].includes(k)) fail('不正なキー');
        return v;
      });
      if (RA.validate(data) === false) fail('形式不正');
    } catch { fail('V2の記録を読み取れません。現在の記録は変更しません。'); }
    return data;
  }
  async function result(r,e) {
    if (r.status === 404) fail('V2保存テーブルが見つかりません。設定手順を確認してください。');
    if (r.status === 403) fail('保存権限がありません。本人用の設定を確認してください。');
    if (!r.ok) fail('同期できませんでした（HTTP '+r.status+'）。');
    const rows=await r.json(); assertSession(e);
    if (!Array.isArray(rows) || rows.length>1) fail('同期の応答が不正です。');
    return rows[0];
  }
  async function pull(e) {
    const row=await result(await request(TABLE+'?user_id=eq.'+session.user+'&select=revision,payload,updated_at'),e);
    if (!row) return null;
    if (!Number.isSafeInteger(row.revision) || row.revision < 1) fail('クラウドの版を確認できません。');
    check(row.payload); return row;
  }
  function schedule(ms) {
    clearTimeout(timer);
    if (session && !paused && !conflict) timer=setTimeout(()=>sync(),ms);
  }
  function keepUndo() {
    try { localStorage.setItem(UNDO,JSON.stringify({saved:Date.now(),data:RA.s})); }
    catch { fail('復元用コピーを保存する空き容量がありません。'); }
  }
  function replace(data) {
    check(data); keepUndo();
    if (RA.replace(clone(data))===false) fail('端末に保存できません。');
  }
  function clash(row) {
    pending=true; conflict=row; message='';
    RA.toast('記録が異なります。設定で内容を比較してください。');
  }
  async function sync(manual=false, choice=null) {
    if (!session || paused) return paint();
    if (syncing) { again=true; if (manual) RA.toast('同期中です。少しお待ちください。'); return; }
    if (conflict && !choice) { if (manual) compare(); return; }
    const e=epoch, owner=session.url+'/'+session.user;
    const baseline=localStorage.getItem(BASE);
    const unchanged = () => {
      assertSession(e);
      if (baseline !== localStorage.getItem(BASE))
        fail('別のタブが同期しました。保存状態を再確認します。');
    };
    syncing=true; again=false; message=''; paint();
    try {
      if (!navigator.onLine) fail('オフライン中。再接続後に同期します。');
      const row=await pull(e); unchanged();
      const current=localStorage.getItem('real-account-v2-state');
      if (current!==null && current!==JSON.stringify(RA.s))
        fail('他のタブで保存されています。再読み込み後に同期してください。');
      const base=read(BASE), rev=row?.revision || 0;
      if (base && base.owner!==owner) fail('保存先が異なります。自動送信を中止しました。');
      if (!row && (base || choice)) fail('以前の記録を取得できません。自動送信を中止しました。');
      const local=canonical(RA.s), remote=row && canonical(row.payload);
      const hash=await fingerprint(local), remoteHash=row && await fingerprint(remote);
      unchanged();
      if (local!==canonical(RA.s)) { again=true; return; }
      if (choice && (choice.local!==local || choice.rev!==rev || choice.remote!==remote)) {
        RA.close(); return clash(row);
      }
      let next=rev, accepted=local, serverHash=hash;
      if (!choice && base && rev===base.rev && hash===base.hash && remoteHash===(base.serverHash||base.hash)) {
        serverHash=remoteHash;
      } else if (remote!==local) {
        const dirty=!base || base.hash!==hash;
        if (!choice && row && (rev!==base?.rev && dirty || rev < base?.rev)) return clash(row);
        if (choice?.side==='remote' || (!choice && !dirty && rev>base.rev)) {
          replace(row.payload); accepted=canonical(RA.s); serverHash=remoteHash;
        } else {
          if (row && !choice && rev===base?.rev && remoteHash!==(base.serverHash||base.hash)) return clash(row);
          unchanged();
          if (local!==canonical(RA.s)) { again=true; return; }
          const data=check(JSON.parse(local));
          next=rev+1;
          const url=TABLE+(rev?'?user_id=eq.'+session.user+'&revision=eq.'+rev:'');
          const body={revision:next,payload:data,updated_at:new Date().toISOString()};
          if (!rev) body.user_id=session.user;
          const res=await request(url,{method:rev?'PATCH':'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(body)});
          const written=res.status===409 ? null : await result(res,e);
          assertSession(e);
          if (!written || written.revision!==next || canonical(written.payload)!==local) {
            const latest=await pull(e); assertSession(e);
            if (latest) return clash(latest);
            fail('再確認が必要です。同期を再試行してください。');
          }
        }
      }
      const acknowledged=await fingerprint(accepted); unchanged();
      last=Date.now();
      localStorage.setItem(BASE,JSON.stringify({owner,rev:next,hash:acknowledged,serverHash,time:last}));
      conflict=null; pending=canonical(RA.s)!==accepted; again=again||pending;
      delay=2500;
      if (choice) RA.close();
      if (manual) RA.toast('クラウドと同期しました。');
    } catch (err) {
      if (e===epoch) {
        message=err.message || '同期できませんでした。'; pending=true;
        if (manual) RA.toast(message);
        if (navigator.onLine && !conflict) { schedule(delay); delay=Math.min(delay*2,120000); }
      }
    } finally {
      syncing=false; paint();
      if (again || e!==epoch) schedule(600);
    }
  }

  function download(data,kind) {
    const link=document.createElement('a');
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    link.download='real-account-'+kind+'-'+RA.day()+'.json';
    link.href=url; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  function summary(s,title) {
    const day=RA.modules.missions.today(s);
    const items=Object.entries(s.items).filter(([id,n])=>RA.items[id] && n>0).map(([id,n])=>RA.items[id]+' ×'+n).join('、') || 'なし';
    const entry=(label,value)=>'<dt>'+label+'</dt><dd>'+esc(value)+'</dd>';
    return '<dl><strong class="gold">'+title+'</strong>'+
      entry('端末での更新時刻',date(s.updatedAt))+entry('レベル・累積EXP','Lv.'+RA.level(s)+' ・ '+s.xp)+
      entry('今日の記録',day.minutes+'分 ・ 任務'+day.done+'件')+entry('所持品',s.gold+' G ・ '+s.ap+' AP')+
      entry('素材・交換品',items)+entry('直近の報酬',s.history[0]?.label || 'なし')+'</dl>';
  }
  function compare() {
    if (!conflict) return;
    const remote=conflict.payload;
    preview={type:'cloud',rev:conflict.revision,remote:canonical(remote),local:canonical(RA.s)};
    RA.modal('記録を選択',`<div class="ra-cloud stack">
      <p class="ra-warn">採用した記録で両端末のセーブを揃えます。二つの記録は合算されません。必要に応じて両方を保存してください。</p>
      <div class="ra-compare">${summary(RA.s,'この端末')}${summary(remote,'クラウド #'+conflict.revision)}</div>
      <div class="grid"><button data-act="cloud:export">端末を保存</button><button data-act="cloud:exportRemote">クラウドを保存</button></div>
      <button data-act="cloud:remote">クラウドを採用</button>
      <button data-act="cloud:local">端末の記録を採用</button>
      </div>`);
  }
  function review(data,caption) {
    check(data);
    if (syncing) fail('同期後にもう一度お試しください。');
    if (conflict) fail('同期の競合を解決してから復元してください。');
    preview={type:'file',data,local:canonical(RA.s)};
    RA.modal('復元前の確認',`<div class="ra-cloud stack">
      <div class="ra-compare">${summary(RA.s,'現在')}${summary(data,esc(caption))}</div>
      <p>確定すると端末のゲーム記録を置き換えます。直前の記録を1件保存します。接続中は復元後の記録が同期されます。</p>
      <button data-act="cloud:export">現在の記録をJSON保存</button>
      <button class="primary" data-act="cloud:restore">この内容で復元</button>
    </div>`);
  }
  async function loadFile(file) {
    if (!file) return;
    try {
      if (file.size>20*1024*1024) fail('ファイルの容量が大きすぎます。');
      const data=JSON.parse(await file.text());
      if (data?.version===1) fail('Ver.1.2は元のアプリで復元してください。');
      review(data,'読み込んだ記録');
    } catch(err) { RA.toast(err instanceof SyntaxError?'JSONを読み取れません。':err.message); }
  }
  function render() {
    const undo=read(UNDO);
    return `<section class="panel stack ra-cloud">
      <div class="ra-cloud-status"><h2>クラウド同期</h2><span class="tag" data-cloud-status>${status()}</span></div>
      <div aria-live="polite" id="ra-cloud-info" class="small muted">${esc(message || (!session ? '端末に保存しています。' : conflict ? '記録を比較してください。' : last ? '最終同期　'+date(last) : '接続を確認します。'))}</div>
      ${session?`<div class="small">${esc(session.email)}</div>
        <button id="ra-cloud-compare" class="ra-cloud-retry primary" data-act="cloud:compare" ${conflict?'':'hidden'}>記録を比較する</button>
        <div class="grid"><button data-act="cloud:sync">今すぐ同期</button><button data-act="cloud:out">ログアウト</button></div>`:
        `<details><summary class="gold">既存アカウントでログイン</summary>
        <form class="ra-login" id="ra-login" method="post">
          <p class="small muted">初回はV2専用テーブルの準備が必要です。ログインすると端末の記録の同期を開始します。旧版のセーブには触れません。</p>
          ${read('real-account-cloud-v1') ? '<button type="button" data-act="cloud:prefill">旧版の接続先とメールを入力</button>' : ''}
          <label>Supabase Project URL<input name="project" type="url" required placeholder="https://….supabase.co" autocapitalize="off"></label>
          <label>Publishable key または anon key<input name="publishable" type="text" required autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sb_publishable_…"></label>
          <label>メールアドレス<input name="email" type="email" autocomplete="username" required></label>
          <label>パスワード<input name="password" type="password" autocomplete="current-password" required></label>
          <p class="small muted">認証セッションをこの端末に保存します。秘密キーは入力しないでください。</p>
          <button type="submit" class="primary">ログイン・同期</button>
        </form></details>`}
    </section>
    <section class="panel stack ra-cloud">
      <h2>バックアップ</h2>
      <div class="grid"><button data-act="cloud:export">JSON保存</button><button data-act="cloud:import">JSON読込</button></div>
      ${undo?'<button data-act="cloud:undo">置換前の記録を確認　'+esc(date(undo.saved))+'</button>':''}
      ${read('real-account-v1')?'<button data-act="cloud:legacy">Ver.1.2の記録を別途保存</button>':''}
      <p class="muted small">学習履歴などを含む個人用ファイルです。公開せず保管してください。認証情報と過去問の原本は含みません。</p>
    </section>`;
  }
  function act(s,cmd) {
    switch(cmd) {
      case 'prefill': {
        const old=read('real-account-cloud-v1'), form=document.getElementById('ra-login');
        if (!old || !validProject(old.url) || !publicKey(old.key)) fail('利用できる旧版設定がありません。');
        form.elements.project.value=old.url;
        form.elements.publishable.value=old.key;
        form.elements.email.value=old.email || '';
        form.elements.password.focus();
        break;
      }
      case 'sync': sync(true); break;
      case 'out':
        RA.confirm('ログアウト','この端末の記録は残り、自動同期と過去問の閲覧を停止します。',disconnect);
        break;
      case 'compare': compare(); break;
      case 'local':
      case 'remote': {
        if (preview?.type!=='cloud') return;
        const choice={...preview,side:cmd};
        RA.confirm('記録を確定',cmd==='local'?'クラウドをこの端末の記録で置き換えますか？':'端末の記録をクラウドから復元しますか？',()=>setTimeout(()=>sync(true,choice),0));
        break;
      }
      case 'export': download(check(RA.s),'v2'); break;
      case 'legacy': {
        const v1=read('real-account-v1');
        if (v1?.version!==1) fail('旧版の記録を確認できません。');
        download(v1,'v1'); break;
      }
      case 'exportRemote': if (conflict) download(check(conflict.payload),'cloud-v2'); break;
      case 'import': {
        preview=null;
        const input=document.createElement('input');
        input.type='file'; input.accept='.json,application/json'; input.onchange=()=>loadFile(input.files[0]); input.click(); break;
      }
      case 'undo': review(read(UNDO)?.data,'置換前'); break;
      case 'restore': {
        if (syncing || conflict || preview?.type!=='file' || preview.local!==canonical(RA.s))
          fail('記録が変わりました。もう一度読み込んでください。');
        replace(preview.data);
        preview=null; RA.close(); changed(); RA.toast('復元しました。'); break;
      }
    }
  }
  function changed() {
    if (!session) return;
    pending=true; paint(); schedule(900);
  }
  function start() {
    document.addEventListener('submit',ev=>{
      if (ev.target.id==='ra-login') { ev.preventDefault(); ev.stopImmediatePropagation(); login(); }
    },true);
    // These controls do not run in a game transaction; replace() commits independently.
    document.addEventListener('click',ev=>{
      const el=ev.target.closest('[data-act^="cloud:"]');
      if (!el) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
      try { act(RA.s,el.dataset.act.slice(6)); } catch(err) { RA.toast(err.message); }
    },true);
    window.addEventListener('online',()=>schedule(100));
    window.addEventListener('storage',ev=>{
      if (ev.key!==SESSION && ev.key!==null) return;
      const next=saved();
      if (next?.id!==session?.id) switchTo(next); else session=next;
    });
    document.addEventListener('visibilitychange',()=>{ if (!document.hidden) schedule(400); });
    if (session) { pending=true; schedule(100); }
    paint();
  }
  RA.modules.cloud={init:()=>({}),render,act,start,changed,status,request,
    loggedIn:()=>!!session && !paused,url:()=>session?.url || '',uid:()=>session?.user || null,
    identity:()=>session?.user || ''};
})();
