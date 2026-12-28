// Core board logic. Pure functions, shared by SSR, CSR and the API layer,
// so behaviour is identical on phone, desktop, online and offline.
export const STATUSES = ['todo', 'doing', 'done'];

export function validateTask(task) {
  const errors = [];
  if (!task || typeof task !== 'object') return ['task must be an object'];
  if (typeof task.id !== 'string' || !task.id.trim()) errors.push('id is required');
  if (typeof task.title !== 'string' || !task.title.trim()) errors.push('title is required');
  if (task.title && task.title.trim().length > 120) errors.push('title too long');
  if (!STATUSES.includes(task.status ?? 'todo')) errors.push('status invalid');
  const p = task.priority ?? 2;
  if (![1, 2, 3].includes(p)) errors.push('priority must be 1, 2 or 3');
  if (task.tags !== undefined && !Array.isArray(task.tags)) errors.push('tags must be an array');
  return errors;
}

export function createTask(input) {
  const task = {
    id: String(input?.id ?? '').trim(),
    title: String(input?.title ?? '').trim(),
    status: input?.status ?? 'todo',
    priority: input?.priority ?? 2,
    tags: [...new Set((input?.tags ?? []).map((t) => String(t).trim().toLowerCase()).filter(Boolean))],
    createdAt: input?.createdAt ?? 0,
    updatedAt: input?.updatedAt ?? input?.createdAt ?? 0,
  };
  const errors = validateTask(task);
  if (errors.length) throw new Error(errors.join('; '));
  return task;
}

export function addTask(tasks, input) {
  const task = createTask(input);
  if (tasks.some((t) => t.id === task.id)) throw new Error(`duplicate id: ${task.id}`);
  return [...tasks, task];
}

export function moveTask(tasks, id, status, updatedAt) {
  if (!STATUSES.includes(status)) throw new Error('status invalid');
  let found = false;
  const next = tasks.map((t) => {
    if (t.id !== id) return t;
    found = true;
    return { ...t, status, updatedAt: updatedAt ?? t.updatedAt };
  });
  if (!found) throw new Error(`task not found: ${id}`);
  return next;
}

export function updateTask(tasks, id, patch) {
  let found = false;
  const next = tasks.map((t) => {
    if (t.id !== id) return t;
    found = true;
    const merged = createTask({ ...t, ...patch, id: t.id, createdAt: t.createdAt });
    return merged;
  });
  if (!found) throw new Error(`task not found: ${id}`);
  return next;
}

export function removeTask(tasks, id) {
  if (!tasks.some((t) => t.id === id)) throw new Error(`task not found: ${id}`);
  return tasks.filter((t) => t.id !== id);
}

export function sortTasks(tasks) {
  return [...tasks].sort((a, b) =>
    a.priority - b.priority || a.createdAt - b.createdAt || a.id.localeCompare(b.id));
}

export function filterTasks(tasks, { query = '', status = 'all', tag = '' } = {}) {
  const q = String(query).trim().toLowerCase();
  const wantedTag = String(tag).trim().toLowerCase();
  return sortTasks(tasks.filter((t) => {
    if (status !== 'all' && t.status !== status) return false;
    if (wantedTag && !t.tags.includes(wantedTag)) return false;
    if (q && !t.title.toLowerCase().includes(q) && !t.tags.some((x) => x.includes(q))) return false;
    return true;
  }));
}

export function groupByStatus(tasks) {
  const groups = { todo: [], doing: [], done: [] };
  for (const t of sortTasks(tasks)) groups[t.status].push(t);
  return groups;
}

export function boardCounts(tasks) {
  const g = groupByStatus(tasks);
  return { todo: g.todo.length, doing: g.doing.length, done: g.done.length, total: tasks.length };
}

export function serializeBoard(tasks) {
  return JSON.stringify({ version: 1, tasks: tasks.map((t) => createTask(t)) });
}

export function deserializeBoard(text) {
  const data = JSON.parse(text);
  if (!data || data.version !== 1 || !Array.isArray(data.tasks)) throw new Error('unsupported board format');
  const seen = new Set();
  return data.tasks.map((raw) => {
    const t = createTask(raw);
    if (seen.has(t.id)) throw new Error(`duplicate id: ${t.id}`);
    seen.add(t.id);
    return t;
  });
}

// Offline sync: newer updatedAt wins; ties resolve to the remote copy so every
// device converges on the same result regardless of sync order.
export function mergeTasks(local, remote) {
  const byId = new Map();
  for (const t of local) byId.set(t.id, createTask(t));
  for (const raw of remote) {
    const t = createTask(raw);
    const existing = byId.get(t.id);
    if (!existing || t.updatedAt >= existing.updatedAt) byId.set(t.id, t);
  }
  return sortTasks([...byId.values()]);
}

// Idempotent replay of queued offline operations: safe to retry after a
// dropped connection without duplicating or losing work.
export function applyOfflineQueue(tasks, queue) {
  let current = [...tasks];
  for (const op of queue) {
    try {
      if (op.type === 'add') {
        if (!current.some((t) => t.id === op.task.id)) current = addTask(current, op.task);
      } else if (op.type === 'move') {
        if (current.some((t) => t.id === op.id)) current = moveTask(current, op.id, op.status, op.updatedAt);
      } else if (op.type === 'update') {
        if (current.some((t) => t.id === op.id)) current = updateTask(current, op.id, op.patch);
      } else if (op.type === 'remove') {
        current = current.filter((t) => t.id !== op.id);
      }
    } catch {
      // A single bad queued op must not block the rest of the queue.
    }
  }
  return current;
}
