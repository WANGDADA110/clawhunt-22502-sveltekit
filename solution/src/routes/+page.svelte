<script>
  import { onMount } from 'svelte';
  import { groupByStatus, boardCounts } from '$lib/board.js';
  import { layoutForWidth } from '$lib/layout.js';
  import { createOfflineQueue, loadBoard, saveBoard } from '$lib/storage.js';

  let tasks = [];
  let query = '';
  let online = true;
  let width = 1280;
  $: groups = groupByStatus(tasks.filter((t) => t.title.toLowerCase().includes(query.toLowerCase())));
  $: counts = boardCounts(tasks);
  $: layout = layoutForWidth(width, {
    reducedMotion: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  });

  async function refresh() {
    try {
      const res = await fetch('/api/tasks');
      if (!res.ok) throw new Error('api');
      tasks = (await res.json()).tasks;
      online = true;
      saveBoard(localStorage, 'board', tasks);
    } catch {
      online = false;
      tasks = loadBoard(localStorage, 'board');
    }
  }

  async function move(task, status) {
    const op = { opId: `${task.id}-${Date.now()}`, type: 'move', id: task.id, status, updatedAt: Date.now() };
    tasks = tasks.map((t) => (t.id === task.id ? { ...t, status } : t));
    saveBoard(localStorage, 'board', tasks);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: 'PATCH', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status, updatedAt: op.updatedAt }),
      });
      if (!res.ok) throw new Error('api');
      online = true;
    } catch {
      online = false;
      createOfflineQueue(localStorage).push(op);
    }
  }

  onMount(() => {
    width = innerWidth;
    const onResize = () => (width = innerWidth);
    addEventListener('resize', onResize);
    addEventListener('online', refresh);
    refresh();
    return () => removeEventListener('resize', onResize);
  });
</script>

<svelte:head><title>跨端任务看板</title><meta name="viewport" content="width=device-width, initial-scale=1" /></svelte:head>

<main data-breakpoint={layout.breakpoint}>
  <header>
    <h1>任务看板</h1>
    <p role="status" aria-live="polite">{online ? '在线' : '离线，改动已保存在本机'} · 共 {counts.total} 项</p>
    <label>搜索 <input bind:value={query} type="search" aria-label="搜索任务" /></label>
  </header>
  <section class="board" aria-label="任务看板">
    {#each ['todo', 'doing', 'done'] as status}
      <div class="column" aria-label={status}>
        <h2>{status} ({groups[status].length})</h2>
        {#each groups[status] as task (task.id)}
          <article>
            <p>{task.title}</p>
            {#each ['todo', 'doing', 'done'] as target}
              {#if target !== status}
                <button type="button" aria-label={`把 ${task.title} 移到 ${target}`} on:click={() => move(task, target)}>{target}</button>
              {/if}
            {/each}
          </article>
        {/each}
      </div>
    {/each}
  </section>
</main>

<style>
  .board { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
  button, input { min-height: 44px; min-width: 44px; }
  button:focus-visible, input:focus-visible { outline: 3px solid currentColor; outline-offset: 2px; }
  @media (max-width: 1023px) { .board { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 639px) { .board { grid-template-columns: 1fr; } }
  @media (prefers-reduced-motion: reduce) { * { transition: none; animation: none; } }
</style>
