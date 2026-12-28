import { deserializeBoard, serializeBoard } from './board.js';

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
  return raw ? deserializeBoard(raw) : []; // TODO: survive corrupt data.
}

export function createOfflineQueue(storage, key = 'board-queue') {
  // TODO: persist queue, dedupe by opId.
  let queue = [];
  return {
    push(op) { queue.push(op); return queue; },
    list: () => queue,
    clear() { queue = []; return queue; },
  };
}
