import { addTask, createTask } from './board.js';

// Starter API: list and create only. TODO: filtering, PATCH, DELETE,
// health, validation status codes, ETag caching.
export function createStore(initial = []) {
  return { tasks: initial.map((t) => createTask(t)) };
}

export function handleApi(store, { method, path, body = null }) {
  const url = new URL(path, 'http://local');
  if (url.pathname === '/api/tasks' && method === 'GET') {
    return { status: 200, body: { tasks: store.tasks }, headers: { 'content-type': 'application/json' } };
  }
  if (url.pathname === '/api/tasks' && method === 'POST') {
    try {
      store.tasks = addTask(store.tasks, body ?? {});
      return { status: 201, body: { task: store.tasks.at(-1) }, headers: { 'content-type': 'application/json' } };
    } catch (err) {
      return { status: 400, body: { error: err.message }, headers: { 'content-type': 'application/json' } };
    }
  }
  return { status: 404, body: { error: 'not found' }, headers: { 'content-type': 'application/json' } };
}
