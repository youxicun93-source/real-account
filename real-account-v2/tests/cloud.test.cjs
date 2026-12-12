// node --test tests/cloud.test.cjs  (Node 18+, no network or database)
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const source = readFileSync(join(__dirname, '../v2/cloud.js'), 'utf8');
const project = 'https://demo.supabase.co', owner = '11111111-1111-1111-1111-111111111111';
const auth = { url: project, user: owner, key: 'sb_publishable_mock', token: 'mock-token',
  refresh: 'mock-refresh', expiry: Date.now() + 600000, id: 'mock-session' };
const session = 'ra.v2.connection', undo = 'ra.v2.before-replace', base = 'ra.v2.synced';
const game = xp => ({ version: 2, xp, items: {}, history: [], rev: 0, updatedAt: 1 });
const row = (revision, xp) => ({ revision, payload: game(xp) });
const jwt = role => 'mock.' + Buffer.from(JSON.stringify({role})).toString('base64url') + '.mock';

function setup({ connected = true, legacy = {}, server = null, secure = true } = {}) {
  const db = new Map(Object.entries(legacy));
  if (connected) db.set(session, JSON.stringify(auth));
  const storage = {
    getItem: k => db.get(k) ?? null,
    setItem: (k,v) => db.set(k, v),
    removeItem: k => db.delete(k)
  };
  const timers = new Map(), events = {}, ops = [];
  let id = 0, fileInput, download;
  const form = { id: 'ra-login', elements: { project: {value: project}, publishable: {value: auth.key},
    email: {value: 'user@example.test'}, password: {value: '', focus() {}} } };
  const h = {
    server, ops, storage, form: form.elements, purges: 0,
    read: k => JSON.parse(storage.getItem(k)),
    emit: name => events[name](),
    async next() {
      const [n,task] = [...timers].sort((a,b) => a[1].ms - b[1].ms)[0] || [];
      assert.ok(task, 'Expected a scheduled operation');
      timers.delete(n);
      await task.fn();
    },
    async login() {
      form.elements.password.value = 'mock-pass';
      events.submit({target: form, preventDefault(){}, stopImmediatePropagation(){}});
      await new Promise(resolve => setImmediate(resolve));
    },
    async load(text, size = text.length) {
      h.act('import');
      fileInput.files = [{size, text: async () => text}];
      await fileInput.onchange();
    },
    async export(cmd = 'export') {
      h.act(cmd);
      return JSON.parse(await download.text());
    }
  };
  const listen = (name, fn) => { events[name] = fn; };
  const ctx = {
    window: {isSecureContext: secure, addEventListener: listen},
    document: {
      addEventListener: listen, body: {appendChild(){}},
      getElementById: id => id === form.id ? form : null, querySelectorAll: () => [],
      createElement: tag => tag === 'input' ? (fileInput = {click(){}}) : {click(){}, remove(){}}
    },
    navigator: {onLine: true}, crypto: webcrypto, Headers, AbortController, TextEncoder,
    localStorage: storage, atob, Blob, URL: {createObjectURL(blob) { download = blob; return 'blob:mock'; }, revokeObjectURL(){}},
    setTimeout(fn,ms) { timers.set(++id,{fn,ms}); return id; },
    clearTimeout: n => timers.delete(n),
    // This isolated VM never receives the host's fetch implementation.
    async fetch(url,opts) {
      const path = url.slice(project.length), method = opts.method || 'GET';
      const body = opts.body && JSON.parse(opts.body);
      ops.push({url,method,path,body,opts});
      if (h.intercept) {
        const response = h.intercept(method,path);
        if (response) return response;
      }
      if (path.startsWith('/auth/v1/token?')) return Response.json({
        user: {id: owner}, access_token: 'new-token', refresh_token: 'new-refresh',
        expires_in: path.includes('password') ? 30 : 3600
      });
      if (!path.startsWith('/rest/v1/real_account_state_v2')) return Response.json({});
      if (method === 'GET') return Response.json(h.server ? [h.server] : []);
      if (method === 'POST' && h.server) return new Response('',{status:409});
      if (method === 'PATCH' && !path.endsWith('revision=eq.' + h.server?.revision)) return Response.json([]);
      h.server = body;
      return Response.json([body]);
    }
  };
  const app = ctx.RA = {
    s: game(3), modules: {missions:{today:()=>({done:1, minutes:9})}, academy:{logout(){ h.purges++; }}},
    validate(s) { if (s.version !== 2 || !Number.isInteger(s.xp)) throw Error('Invalid state'); },
    escape: String, level: () => 1, day: () => '2026-01-01',
    close(){}, refresh(){}, toast(m) { h.notice = m; }, confirm(t,d,fn) { fn(); },
    modal(title) { h.modal = title; }, replace(s) { app.s = s; return true; }
  };
  vm.runInNewContext(source, ctx, {filename: 'v2/cloud.js'});
  const cloud = app.modules.cloud;
  Object.assign(h,{cloud, app, network: ctx.navigator, act: cmd => cloud.act(app.s,cmd),
    async save(xp) { app.s.xp = xp; cloud.changed(); await h.next(); }});
  cloud.start();
  return h;
}

test('V1 connection requires explicit login, exports separately and remains byte-identical', async () => {
  const legacy = {
    'real-account-v1': JSON.stringify({version:1, xp:9000}),
    'real-account-cloud-v1': JSON.stringify({...auth, email:'old@example.test', access_token:'legacy-access'})
  };
  const h = setup({connected:false, legacy});
  assert.equal(h.cloud.loggedIn(),false);
  assert.match(h.cloud.render(),/cloud:prefill/);
  h.act('prefill');
  assert.equal(h.form.email.value,'old@example.test');
  assert.equal(h.form.password.value,'');
  assert.equal(h.ops.length,0);
  await h.login();
  await h.next();
  assert.deepEqual(h.ops.filter(o=>!o.path.startsWith('/auth/')).map(o => [new URL(o.url).pathname,o.method]), [
    ['/rest/v1/real_account_state_v2','GET'], ['/rest/v1/real_account_state_v2','POST']
  ]);
  assert.equal(h.server.user_id,owner);
  assert.deepEqual(h.server.payload,game(3));
  assert.deepEqual(await h.export(),game(3));
  assert.deepEqual(await h.export('legacy'),{version:1, xp:9000});
  await h.load(legacy['real-account-v1']);
  assert.match(h.notice,/Ver.1.2/);
  assert.throws(()=>h.act('restore'));
  h.act('out');
  for (const [key,raw] of Object.entries(legacy)) assert.equal(h.storage.getItem(key),raw);
});

test('invalid URL, secret/service role keys and insecure context never send credentials', async () => {
  for (const [url,key,secure] of [
    ['https://demo.supabase.co.evil.test',auth.key,true], ['http://demo.supabase.co',auth.key,true],
    [project,'sb_secret_mock',true], [project,jwt('service_role'),true], [project,auth.key,false]
  ]) {
    const h = setup({connected:false, secure});
    h.form.project.value = url;
    h.form.publishable.value = key;
    await h.login();
    assert.equal(h.ops.length,0);
    assert.equal(h.form.password.value,'');
    assert.equal(h.read(session),null);
  }
});

test('anon login, single refresh for concurrent requests and local logout', async () => {
  const h = setup({connected:false});
  h.form.publishable.value = jwt('anon');
  await h.login();
  assert.equal(h.cloud.uid(),owner);
  assert.doesNotMatch(h.storage.getItem(session),/mock-pass/);
  await Promise.all(['/functions/v1/ra-tutor','/storage/v1/object/authenticated/ra-exams/exam-db.json']
    .map(path=>h.cloud.request(path)));
  assert.equal(h.ops.filter(o=>o.path.includes('grant_type=refresh_token')).length,1);
  for (const {opts} of h.ops.slice(-2)) {
    assert.equal(opts.headers.get('Authorization'),'Bearer new-token');
    assert.equal(opts.redirect,'error');
    assert.equal(opts.credentials,'omit');
    assert.equal(opts.cache,'no-store');
  }
  const total = h.ops.length;
  for (const path of ['https://evil.test/a','/rest/v1/real_account_state','/storage/v1/../auth',
    '/storage/v1/%2e%2e/%2e%2e/auth/v1/user', '/rest/v1/real_account_state_v2_other']) {
    await assert.rejects(h.cloud.request(path));
  }
  assert.equal(h.ops.length,total);
  const before = h.purges;
  h.act('out');
  assert.equal(h.purges,before+1);
  assert.equal(h.read(session),null);
  await assert.rejects(h.cloud.request('/functions/v1/ra-tutor'));
});

test('offline edits survive reconnect, revision filtering and canonical JSONB key sorting', async () => {
  const h = setup();
  await h.next();
  h.network.onLine = false;
  await h.save(7);
  assert.equal(h.server.payload.xp,3);
  h.network.onLine = true;
  h.emit('online');
  await h.next();
  assert.equal(h.server.payload.xp,7);
  assert.equal(h.server.revision,2);
  assert.match(h.ops.at(-1).path,new RegExp('user_id=eq.'+owner+'&revision=eq.1$'));
  h.server.payload = Object.fromEntries(Object.entries(h.server.payload).reverse());
  h.emit('visibilitychange');
  await h.next();
  assert.equal(h.cloud.status(),'同期済み');
  assert.equal(h.server.revision,2);
  h.server = row(3,11);
  h.emit('visibilitychange');
  await h.next();
  assert.equal(h.app.s.xp,11);
  assert.equal(h.read(undo).data.xp,7);
});

test('divergent saves pause sync, stale choice is rejected and replacing local keeps undo', async () => {
  const h = setup();
  await h.next();
  h.server = row(2,20);
  await h.save(12);
  assert.equal(h.cloud.status(),'同期競合');
  h.act('compare');
  assert.deepEqual(await h.export('exportRemote'),game(20));
  h.server = row(3,21);
  h.act('local');
  await h.next();
  assert.equal(h.cloud.status(),'同期競合');
  assert.equal(h.server.payload.xp,21);
  h.act('compare');
  h.act('remote');
  await h.next();
  assert.equal(h.app.s.xp,21);
  assert.equal(h.read(undo).data.xp,12);
  assert.equal(h.cloud.status(),'同期済み');
});

test('competing first insert or zero-row PATCH causes conflict, retries only with explicit selection', async () => {
  for (const race of ['POST','PATCH']) {
    const h = setup();
    if (race === 'PATCH') await h.next();
    h.intercept = method => {
      if (method === race) { h.server = row(5,30); h.intercept = null; }
    };
    await h.save(8);
    assert.equal(h.cloud.status(),'同期競合');
    assert.equal(h.server.payload.xp,30);
    assert.equal(h.app.s.xp,8);
    h.act('compare');
    h.act('local');
    await h.next();
    assert.equal(h.server.payload.xp,8);
    assert.equal(h.server.revision,6);
  }
});

test('edits during an upload schedule a second write with the newly acknowledged revision', async () => {
  const h = setup();
  await h.next();
  h.intercept = method => {
    if (method === 'PATCH') { h.intercept = null; h.app.s.xp = 10; h.cloud.changed(); }
  };
  await h.save(8);
  assert.equal(h.server.payload.xp,8);
  await h.next();
  assert.equal(h.server.payload.xp,10);
  assert.equal(h.server.revision,3);
});

test('missing, malformed, foreign or stale records never trigger a blind upload', async () => {
  for (const scenario of ['missing','malformed','owner','tab']) {
    const h = setup();
    await h.next();
    if (scenario === 'missing') h.server = null;
    if (scenario === 'malformed') h.server = row(2,'bad');
    if (scenario === 'owner') h.storage.setItem(base, JSON.stringify({...h.read(base),owner:'other'}));
    // Independent devices may have produced different states with the same game revision.
    if (scenario === 'tab') h.storage.setItem('real-account-v2-state', JSON.stringify(game(9)));
    await h.save(5);
    assert.equal(h.app.s.xp,5);
    assert.equal(h.cloud.status(),'要確認');
    assert.deepEqual(h.ops.map(o=>o.method),['GET','POST','GET']);
  }
});

test('file review is mandatory, invalid or stale previews cannot restore, undo recovers saved data', async () => {
  const h = setup({connected:false});
  const text = JSON.stringify(game(42));
  await h.load(text);
  assert.equal(h.modal,'復元前の確認');
  assert.equal(h.app.s.xp,3);
  h.app.s.xp = 4;
  assert.throws(()=>h.act('restore'));
  for (const [raw,size] of [['{'],[text,21*1024*1024],['{"version":2,"xp":"bad"}'],
    ['{"version":2,"xp":15,"items":{"__proto__":{}}}']]) {
    await h.load(text);
    await h.load(raw,size);
    assert.throws(()=>h.act('restore'));
    assert.equal(h.app.s.xp,4);
  }
  await h.load(text);
  h.act('restore');
  assert.equal(h.app.s.xp,42);
  assert.equal(h.read(undo).data.xp,4);
  h.act('undo');
  h.act('restore');
  assert.equal(h.app.s.xp,4);
  assert.equal(h.ops.length,0);
});

test('when storage is full, failing to retain an undo snapshot blocks restore', async () => {
  const h = setup({connected:false});
  await h.load(JSON.stringify(game(42)));
  h.storage.setItem = () => {throw Error('quota');};
  assert.throws(()=>h.act('restore'),/空き容量/);
  assert.equal(h.app.s.xp,3);
});
