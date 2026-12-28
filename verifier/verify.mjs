#!/usr/bin/env node
// Usage: node verifier/verify.mjs [targetDir]   (default: ../solution)
// Exit 0 = pass, 1 = fail. Zero dependencies, Node >= 18.
// Test data is generated per run, so hard-coded/canned answers cannot pass.
import { readFileSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const target = resolve(process.argv[2] ?? join(here, '..', 'solution'));
const seed = Math.floor(Math.random() * 1e9);
const tag = `t${seed}`;
let passed = 0, failed = 0;
const failures = [];

function check(name, fn) {
  try {
    const r = fn();
    if (r === false) throw new Error('assertion false');
    passed++; console.log(`PASS ${name}`);
  } catch (err) {
    failed++; failures.push(`${name}: ${err.message}`);
    console.log(`FAIL ${name}: ${err.message}`);
  }
}
const eq = (a, b, msg = '') => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`);
};
const throws = (fn, msg = '') => {
  try { fn(); } catch { return; }
  throw new Error(`expected throw ${msg}`);
};

for (const f of ['package.json', 'preview-server.mjs', 'src/lib/board.js', 'src/lib/layout.js',
  'src/lib/api.js', 'src/lib/storage.js', 'src/routes/+page.svelte',
  'src/routes/api/tasks/+server.js', 'src/routes/api/tasks/[id]/+server.js']) {
  check(`structure: ${f} exists`, () => existsSync(join(target, f)) || (() => { throw new Error('missing'); })());
}

const board = await import(pathToFileURL(join(target, 'src/lib/board.js')));
const layout = await import(pathToFileURL(join(target, 'src/lib/layout.js')));
const api = await import(pathToFileURL(join(target, 'src/lib/api.js')));
const storage = await import(pathToFileURL(join(target, 'src/lib/storage.js')));

const mk = (id, extra = {}) => board.createTask({
  id, title: `${tag} task ${id}`, status: 'todo', priority: 2,
  tags: ['Alpha'], createdAt: 100, updatedAt: 100, ...extra,
});

// --- board correctness ---
check('createTask trims and normalises tags', () => {
  const t = board.createTask({ id: ' a ', title: '  Hello  ', tags: [' Foo ', 'foo', ''] });
  eq([t.id, t.title, t.tags, t.status, t.priority], ['a', 'Hello', ['foo'], 'todo', 2]);
});
check('validateTask rejects bad input', () => {
  throws(() => board.createTask({ id: '', title: 'x' }));
  throws(() => board.createTask({ id: 'x', title: '  ' }));
  throws(() => board.createTask({ id: 'x', title: 'y', status: 'nope' }));
  throws(() => board.createTask({ id: 'x', title: 'y', priority: 9 }));
});
check('addTask is immutable and rejects duplicates', () => {
  const a = [mk('1')];
  const b = board.addTask(a, mk('2'));
  eq([a.length, b.length], [1, 2]);
  throws(() => board.addTask(b, mk('2')));
});
check('moveTask validates and stamps', () => {
  const moved = board.moveTask([mk('1')], '1', 'done', 555);
  eq([moved[0].status, moved[0].updatedAt], ['done', 555]);
  throws(() => board.moveTask([mk('1')], 'ghost', 'done'));
  throws(() => board.moveTask([mk('1')], '1', 'sideways'));
});
check('update/remove keep identity rules', () => {
  const tasks = [mk('1'), mk('2')];
  eq(board.updateTask(tasks, '1', { title: 'New', id: 'hacked' })[0].id, '1');
  eq(board.removeTask(tasks, '1').map((t) => t.id), ['2']);
  throws(() => board.removeTask(tasks, 'ghost'));
});
check('filter: query/status/tag, case-insensitive, sorted', () => {
  const tasks = [
    mk('b', { title: `${tag} Beta report`, priority: 3, createdAt: 2, tags: ['work'] }),
    mk('a', { title: `${tag} alpha report`, priority: 1, createdAt: 9, tags: ['home'] }),
    mk('c', { title: `${tag} gamma`, status: 'done', priority: 1, createdAt: 1, tags: ['work'] }),
  ];
  eq(board.filterTasks(tasks, { query: 'REPORT' }).map((t) => t.id), ['a', 'b']);
  eq(board.filterTasks(tasks, { status: 'done' }).map((t) => t.id), ['c']);
  eq(board.filterTasks(tasks, { tag: 'WORK' }).map((t) => t.id), ['c', 'b']);
  eq(board.filterTasks(tasks, { query: 'work' }).map((t) => t.id), ['c', 'b']);
});
check('group/counts agree', () => {
  const tasks = [mk('1'), mk('2', { status: 'doing' }), mk('3', { status: 'done' }), mk('4')];
  eq(board.boardCounts(tasks), { todo: 2, doing: 1, done: 1, total: 4 });
  eq(Object.values(board.groupByStatus(tasks)).flat().length, 4);
});
check('serialize roundtrip and format guard', () => {
  const tasks = [mk('1'), mk('2', { status: 'done' })];
  eq(board.deserializeBoard(board.serializeBoard(tasks)).map((t) => t.id), ['1', '2']);
  throws(() => board.deserializeBoard('{"version":99,"tasks":[]}'));
  throws(() => board.deserializeBoard(board.serializeBoard([mk('1'), mk('1')])));
});
check('merge: newer wins, tie converges, no duplicates', () => {
  const local = [mk('1', { title: 'old', updatedAt: 10 }), mk('2', { updatedAt: 5 })];
  const remote = [mk('1', { title: 'new', updatedAt: 20 }), mk('3', { updatedAt: 1 })];
  const merged = board.mergeTasks(local, remote);
  eq(merged.length, 3);
  eq(merged.find((t) => t.id === '1').title, 'new');
  eq(board.mergeTasks(remote, local).find((t) => t.id === '1').title, 'new');
});
check('offline queue replay is idempotent', () => {
  const queue = [
    { opId: 'o1', type: 'add', task: mk('9') },
    { opId: 'o2', type: 'move', id: '9', status: 'doing', updatedAt: 200 },
    { opId: 'o3', type: 'remove', id: 'ghost' },
    { opId: 'o4', type: 'move', id: 'ghost', status: 'done' },
  ];
  const once = board.applyOfflineQueue([mk('1')], queue);
  const twice = board.applyOfflineQueue(once, queue);
  eq(once.map((t) => [t.id, t.status]), twice.map((t) => [t.id, t.status]));
  eq(once.find((t) => t.id === '9').status, 'doing');
});

// --- layout / cross-device ---
check('breakpoints at boundaries', () => {
  eq([0, 375, 639].map(layout.breakpointForWidth), ['mobile', 'mobile', 'mobile']);
  eq([640, 768, 1023].map(layout.breakpointForWidth), ['tablet', 'tablet', 'tablet']);
  eq([1024, 1440].map(layout.breakpointForWidth), ['desktop', 'desktop']);
  throws(() => layout.breakpointForWidth(-1));
  throws(() => layout.breakpointForWidth(NaN));
});
check('columns/nav/touch/motion policy', () => {
  eq([375, 768, 1280].map(layout.columnsForWidth), [1, 2, 3]);
  eq(layout.layoutForWidth(375).nav, 'bottom');
  eq(layout.layoutForWidth(1280).nav, 'side');
  eq(layout.layoutForWidth(375, { reducedMotion: true }).motion, 'reduced');
  if (!layout.isTouchTargetOk(44) || layout.isTouchTargetOk(43)) throw new Error('44px rule');
});

// --- storage ---
check('storage roundtrip, corrupt data, queue dedupe', () => {
  const s = storage.createMemoryStorage();
  storage.saveBoard(s, 'b', [mk('1')]);
  eq(storage.loadBoard(s, 'b').map((t) => t.id), ['1']);
  s.setItem('b', '{corrupt');
  eq(storage.loadBoard(s, 'b'), []);
  const q = storage.createOfflineQueue(s);
  q.push({ opId: 'x', type: 'move', id: '1', status: 'done' });
  q.push({ opId: 'x', type: 'move', id: '1', status: 'done' });
  eq(q.list().length, 1);
  eq(storage.createOfflineQueue(s).list().length, 1); // persisted, not in-memory only
  q.clear(); eq(q.list(), []);
});

// --- API ---
check('api CRUD + status codes', () => {
  const store = api.createStore([]);
  eq(api.handleApi(store, { method: 'GET', path: '/api/health' }).status, 200);
  const created = api.handleApi(store, { method: 'POST', path: '/api/tasks', body: mk('1') });
  eq(created.status, 201);
  eq(api.handleApi(store, { method: 'POST', path: '/api/tasks', body: mk('1') }).status, 409);
  eq(api.handleApi(store, { method: 'POST', path: '/api/tasks', body: { id: '2', title: '' } }).status, 400);
  eq(api.handleApi(store, { method: 'POST', path: '/api/tasks', body: null }).status, 400);
  const patched = api.handleApi(store, { method: 'PATCH', path: '/api/tasks/1', body: { status: 'doing', updatedAt: 300 } });
  eq([patched.status, patched.body.task.status], [200, 'doing']);
  eq(api.handleApi(store, { method: 'PATCH', path: '/api/tasks/ghost', body: { status: 'done' } }).status, 404);
  eq(api.handleApi(store, { method: 'DELETE', path: '/api/tasks/1' }).status, 204);
  eq(api.handleApi(store, { method: 'DELETE', path: '/api/tasks/1' }).status, 404);
  eq(api.handleApi(store, { method: 'PUT', path: '/api/tasks' }).status, 405);
  eq(api.handleApi(store, { method: 'GET', path: '/api/nope' }).status, 404);
});
check('api filtering and ETag 304', () => {
  const store = api.createStore([mk('1'), mk('2', { status: 'done', tags: ['work'] })]);
  eq(api.handleApi(store, { method: 'GET', path: '/api/tasks?status=done' }).body.tasks.map((t) => t.id), ['2']);
  eq(api.handleApi(store, { method: 'GET', path: '/api/tasks?tag=work' }).body.tasks.map((t) => t.id), ['2']);
  const first = api.handleApi(store, { method: 'GET', path: '/api/tasks' });
  if (!first.headers.etag) throw new Error('missing etag');
  eq(api.handleApi(store, { method: 'GET', path: '/api/tasks', headers: { 'if-none-match': first.headers.etag } }).status, 304);
});

// --- page / accessibility / responsive source checks ---
const page = readFileSync(join(target, 'src/routes/+page.svelte'), 'utf8');
const preview = readFileSync(join(target, 'preview-server.mjs'), 'utf8');
for (const [label, src] of [['+page.svelte', page], ['preview', preview]]) {
  check(`${label}: viewport, breakpoints, a11y, offline`, () => {
    for (const needle of ['width=device-width', '639px', '1023px', 'aria-label', 'aria-live',
      'prefers-reduced-motion', '44px', 'localStorage']) {
      if (!src.includes(needle)) throw new Error(`missing ${needle}`);
    }
  });
}
check('no TODO / test-specific strings in target source', () => {
  const all = ['src/lib/board.js', 'src/lib/layout.js', 'src/lib/api.js', 'src/lib/storage.js']
    .map((f) => readFileSync(join(target, f), 'utf8')).join('\n');
  if (/TODO|FIXME/.test(all)) throw new Error('unfinished marker present');
  if (all.includes(tag) || /verify\.mjs|clawhunt/i.test(all)) throw new Error('test-specific code present');
});

// --- performance regression ---
check('performance: filter 20000 tasks under 500ms', () => {
  const many = Array.from({ length: 20000 }, (_, i) =>
    mk(String(i), { title: `${tag} item ${i}`, priority: (i % 3) + 1, createdAt: i }));
  const start = performance.now();
  const out = board.filterTasks(many, { query: 'item 199' });
  const ms = performance.now() - start;
  if (!out.length) throw new Error('no results');
  if (ms > 500) throw new Error(`too slow: ${ms.toFixed(1)}ms`);
  console.log(`     filter 20000 in ${ms.toFixed(1)}ms, ${out.length} hits`);
});

// --- live server smoke test (interaction) ---
async function liveTest() {
  const port = 20000 + (seed % 20000);
  const child = spawn(process.execPath, ['preview-server.mjs'], {
    cwd: target, env: { ...process.env, PORT: String(port) }, stdio: 'ignore',
  });
  try {
    let html = null;
    for (let i = 0; i < 50 && !html; i++) {
      try { const r = await fetch(`http://127.0.0.1:${port}/`); if (r.ok) html = await r.text(); } catch {}
      if (!html) await new Promise((r) => setTimeout(r, 100));
    }
    if (!html) throw new Error('preview server did not start');
    if (!html.includes('width=device-width')) throw new Error('no viewport in served page');
    const post = await fetch(`http://127.0.0.1:${port}/api/tasks`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(mk(`live-${seed}`)),
    });
    if (post.status !== 201) throw new Error(`POST status ${post.status}`);
    const list = await (await fetch(`http://127.0.0.1:${port}/api/tasks?q=${tag}`)).json();
    if (!list.tasks.some((t) => t.id === `live-${seed}`)) throw new Error('created task not listed');
    const patch = await fetch(`http://127.0.0.1:${port}/api/tasks/live-${seed}`, {
      method: 'PATCH', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'done', updatedAt: 999 }),
    });
    if (patch.status !== 200) throw new Error(`PATCH status ${patch.status}`);
  } finally {
    child.kill();
  }
}
try {
  await liveTest();
  passed++; console.log('PASS live preview server: page + POST/GET/PATCH');
} catch (err) {
  failed++; failures.push(`live server: ${err.message}`);
  console.log(`FAIL live preview server: ${err.message}`);
}

console.log(`\n${passed} passed, ${failed} failed (target: ${target})`);
if (failures.length) console.log('Failures:\n- ' + failures.join('\n- '));
process.exit(failed ? 1 : 0);
