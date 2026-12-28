import { deserializeBoard, serializeBoard } from './board.js';

// Storage adapters: localStorage in the browser, in-memory in tests/SSR.
// Same interface, so offline behaviour does not depend on the surface.
export function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

export function saveBoard(storage, key, tasks) {
  storage.setItem(key, serializeBoard(tasks));
}

export function loadBoard(storage, key) {
  const raw = storage.getItem(key);
  if (!raw) return [];
  try {
    return deserializeBoard(raw);
  } catch {
    return []; // Corrupt local data must never brick the app; server copy wins.
  }
}

export function createOfflineQueue(storage, key = 'board-queue') {
  const read = () => {
    try {
      const parsed = JSON.parse(storage.getItem(key) ?? '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };
  return {
    push(op) {
      const queue = read();
      if (op.opId && queue.some((q) => q.opId === op.opId)) return queue;
      queue.push(op);
      storage.setItem(key, JSON.stringify(queue));
      return queue;
    },
    list: read,
    clear() {
      storage.removeItem(key);
      return [];
    },
  };
}
