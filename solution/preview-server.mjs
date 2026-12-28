// Zero-dependency preview: runs anywhere Node >= 18 runs, no install step.
// It serves the same API core and responsive/accessible board semantics as
// the SvelteKit routes, for environments without registry access.
import { createServer } from 'node:http';
import { createStore, handleApi } from './src/lib/api.js';

const store = createStore([
  { id: 'seed-1', title: '检查手机端布局', status: 'todo', priority: 1, tags: ['mobile'], createdAt: 1, updatedAt: 1 },
  { id: 'seed-2', title: '核对离线同步', status: 'doing', priority: 2, tags: ['sync'], createdAt: 2, updatedAt: 2 },
  { id: 'seed-3', title: '桌面端验收', status: 'done', priority: 3, tags: ['desktop'], createdAt: 3, updatedAt: 3 },
]);

const page = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>跨端任务看板</title>
<style>
  body{font-family:system-ui,sans-serif;margin:1rem}
  .board{display:grid;grid-template-columns:repeat(3,1fr);gap:1rem}
  button,input{min-height:44px;min-width:44px}
  button:focus-visible,input:focus-visible{outline:3px solid currentColor;outline-offset:2px}
  @media (max-width:1023px){.board{grid-template-columns:repeat(2,1fr)}}
  @media (max-width:639px){.board{grid-template-columns:1fr}}
  @media (prefers-reduced-motion:reduce){*{transition:none;animation:none}}
</style></head><body>
<main><h1>任务看板</h1>
<p role="status" aria-live="polite" id="net">在线</p>
<label>搜索 <input id="q" type="search" aria-label="搜索任务"></label>
<section class="board" aria-label="任务看板" id="board"></section></main>
<script>
let tasks=[];
try{tasks=JSON.parse(localStorage.getItem('board')||'{"tasks":[]}').tasks||[]}catch{tasks=[]}
function render(){
  const q=document.getElementById('q').value.toLowerCase();
  document.getElementById('board').innerHTML=['todo','doing','done'].map(s=>{
    const items=tasks.filter(t=>t.status===s&&t.title.toLowerCase().includes(q));
    return '<div class="column" aria-label="'+s+'"><h2>'+s+' ('+items.length+')</h2>'+
      items.map(t=>'<article><p>'+t.title.replace(/[<>&]/g,'')+'</p>'+
        ['todo','doing','done'].filter(x=>x!==s).map(x=>
          '<button type="button" aria-label="把 '+t.title.replace(/"/g,'')+' 移到 '+x+'" data-id="'+t.id+'" data-to="'+x+'">'+x+'</button>').join('')+
        '</article>').join('')+'</div>';
  }).join('');
  document.querySelectorAll('button[data-id]').forEach(b=>b.onclick=()=>move(b.dataset.id,b.dataset.to));
}
async function refresh(){
  try{const r=await fetch('/api/tasks');if(!r.ok)throw 0;tasks=(await r.json()).tasks;
    localStorage.setItem('board',JSON.stringify({version:1,tasks}));
    document.getElementById('net').textContent='在线';
  }catch{document.getElementById('net').textContent='离线，改动已保存在本机';}
  render();
}
async function move(id,status){
  tasks=tasks.map(t=>t.id===id?{...t,status}:t);
  localStorage.setItem('board',JSON.stringify({version:1,tasks}));render();
  try{const r=await fetch('/api/tasks/'+id,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({status,updatedAt:Date.now()})});
    if(!r.ok)throw 0;
  }catch{const q=JSON.parse(localStorage.getItem('board-queue')||'[]');
    q.push({opId:id+'-'+Date.now(),type:'move',id,status});localStorage.setItem('board-queue',JSON.stringify(q));
    document.getElementById('net').textContent='离线，改动已保存在本机';}
}
document.getElementById('q').addEventListener('input',render);
addEventListener('online',refresh);refresh();
</script></body></html>`;

const port = Number(process.env.PORT || 5173);
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://local');
  if (url.pathname === '/') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(page);
    return;
  }
  let raw = '';
  for await (const chunk of req) raw += chunk;
  let body = null;
  try { body = raw ? JSON.parse(raw) : null; } catch { body = null; }
  const result = handleApi(store, { method: req.method, path: req.url, body, headers: req.headers });
  res.writeHead(result.status, result.headers);
  res.end(result.body === null ? '' : JSON.stringify(result.body));
}).listen(port, () => console.log(`preview http://127.0.0.1:${port}`));
