import { json } from '@sveltejs/kit';
import { handleApi } from '$lib/api.js';
import { store } from '../+server.js';

function respond(result) {
  return result.body === null
    ? new Response(null, { status: result.status, headers: result.headers })
    : json(result.body, { status: result.status, headers: result.headers });
}

export async function PATCH({ params, request }) {
  return respond(handleApi(store, {
    method: 'PATCH', path: `/api/tasks/${params.id}`,
    body: await request.json().catch(() => null),
  }));
}

export function DELETE({ params }) {
  return respond(handleApi(store, { method: 'DELETE', path: `/api/tasks/${params.id}` }));
}
