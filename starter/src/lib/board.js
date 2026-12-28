// Starter: intentionally incomplete. See ../../TASK.md for the full spec.
export const STATUSES = ['todo', 'doing', 'done'];

export function validateTask(task) {
  // TODO: validate id, title, status, priority and tags.
  return task && task.title ? [] : ['title is required'];
}

export function createTask(input) {
  const task = {
    id: String(input?.id ?? ''), title: String(input?.title ?? ''),
    status: input?.status ?? 'todo', priority: input?.priority ?? 2,
    tags: input?.tags ?? [], createdAt: input?.createdAt ?? 0,
    updatedAt: input?.updatedAt ?? input?.createdAt ?? 0,
  };
  const errors = validateTask(task);
  if (errors.length) throw new Error(errors.join('; '));
  return task;
}

export function addTask(tasks, input) {
  // TODO: reject duplicate ids.
  return [...tasks, createTask(input)];
}

export function moveTask(tasks, id, status) {
  // TODO: validate status, report unknown ids, stamp updatedAt.
  return tasks.map((t) => (t.id === id ? { ...t, status } : t));
}

export function updateTask(tasks, id, patch) {
  return tasks.map((t) => (t.id === id ? { ...t, ...patch, id: t.id } : t));
}

export function removeTask(tasks, id) {
  return tasks.filter((t) => t.id !== id);
}

export function sortTasks(tasks) {
  return [...tasks]; // TODO: priority, then createdAt, then id.
}

export function filterTasks(tasks, { query = '' } = {}) {
  // TODO: status and tag filters, case-insensitive tag search, sorting.
  return tasks.filter((t) => t.title.includes(query));
}

export function groupByStatus(tasks) {
  const groups = { todo: [], doing: [], done: [] };
  for (const t of tasks) if (groups[t.status]) groups[t.status].push(t);
  return groups;
}

export function boardCounts(tasks) {
  const g = groupByStatus(tasks);
  return { todo: g.todo.length, doing: g.doing.length, done: g.done.length, total: tasks.length };
}

export function serializeBoard(tasks) {
  return JSON.stringify({ version: 1, tasks });
}

export function deserializeBoard(text) {
  return JSON.parse(text).tasks; // TODO: version and duplicate checks.
}

export function mergeTasks(local, remote) {
  return [...local, ...remote]; // TODO: dedupe by id, newer updatedAt wins.
}

export function applyOfflineQueue(tasks, queue) {
  return tasks; // TODO: idempotent replay of add/move/update/remove.
}
