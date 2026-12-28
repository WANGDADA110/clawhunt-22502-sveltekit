import { addTask, createTask, filterTasks, moveTask, removeTask, updateTask } from './board.js';

// Framework-free API core. SvelteKit +server.js routes and the preview server
// both delegate here, so SSR, CSR and offline replay see identical semantics.
export function createStore(initial = []) {
  return { tasks: initial.map((t) => createTask(t)) };
}

function etagFor(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return `"${h.toString(16)}"`;
}

function reply(status, body, extraHeaders = {}) {
  return { status, body, headers: { 'content-type': 'application/json', ...extraHeaders } };
}

export function handleApi(store, { method, path, body = null, headers = {} }) {
  const url = new URL(path, 'http://local');
  const parts = url.pathname.split('/').filter(Boolean);
  const lowerHeaders = Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));

  if (url.pathname === '/api/health') {
    if (method !== 'GET') return reply(405, { error: 'method not allowed' });
    return reply(200, { ok: true, tasks: store.tasks.length });
  }

  if (parts[0] !== 'api' || parts[1] !== 'tasks' || parts.length > 3) {
    return reply(404, { error: 'not found' });
  }

  const id = parts[2] ? decodeURIComponent(parts[2]) : null;

  try {
    if (!id && method === 'GET') {
      const tasks = filterTasks(store.tasks, {
        query: url.searchParams.get('q') ?? '',
        status: url.searchParams.get('status') ?? 'all',
        tag: url.searchParams.get('tag') ?? '',
      });
      const payload = { tasks };
      const etag = etagFor(JSON.stringify(payload));
      if (lowerHeaders['if-none-match'] === etag) return reply(304, null, { etag });
      return reply(200, payload, { etag, 'cache-control': 'private, no-cache' });
    }
    if (!id && method === 'POST') {
      if (!body || typeof body !== 'object') return reply(400, { error: 'JSON body required' });
      store.tasks = addTask(store.tasks, body);
      return reply(201, { task: store.tasks.find((t) => t.id === body.id) });
    }
    if (id && method === 'PATCH') {
      if (!body || typeof body !== 'object') return reply(400, { error: 'JSON body required' });
      if (!store.tasks.some((t) => t.id === id)) return reply(404, { error: 'task not found' });
      store.tasks = body.status && Object.keys(body).length <= 2
        ? moveTask(store.tasks, id, body.status, body.updatedAt)
        : updateTask(store.tasks, id, body);
      return reply(200, { task: store.tasks.find((t) => t.id === id) });
    }
    if (id && method === 'DELETE') {
      if (!store.tasks.some((t) => t.id === id)) return reply(404, { error: 'task not found' });
      store.tasks = removeTask(store.tasks, id);
      return reply(204, null);
    }
    return reply(405, { error: 'method not allowed' });
  } catch (err) {
    if (/duplicate id/.test(err.message)) return reply(409, { error: err.message });
    return reply(400, { error: err.message });
  }
}
