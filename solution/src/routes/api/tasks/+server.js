import { json } from '@sveltejs/kit';
import { createStore, handleApi } from '$lib/api.js';

export const store = createStore([
  { id: 'seed-1', title: '检查手机端布局', status: 'todo', priority: 1, tags: ['mobile'], createdAt: 1, updatedAt: 1 },
  { id: 'seed-2', title: '核对离线同步', status: 'doing', priority: 2, tags: ['sync'], createdAt: 2, updatedAt: 2 },
]);

function respond(result) {
  return result.body === null
    ? new Response(null, { status: result.status, headers: result.headers })
    : json(result.body, { status: result.status, headers: result.headers });
}

export function GET({ url, request }) {
  return respond(handleApi(store, {
    method: 'GET', path: url.pathname + url.search,
    headers: Object.fromEntries(request.headers),
  }));
}

export async function POST({ request }) {
  return respond(handleApi(store, { method: 'POST', path: '/api/tasks', body: await request.json().catch(() => null) }));
}
