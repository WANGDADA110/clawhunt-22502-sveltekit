# 模块关系与依赖

```
src/routes/+page.svelte ──┐
preview-server.mjs ───────┼──> src/lib/board.js    (纯函数：看板语义)
                          ├──> src/lib/layout.js   (纯函数：断点策略)
                          └──> src/lib/storage.js ──> board.js
src/routes/api/tasks/+server.js ──┐
src/routes/api/tasks/[id]/+server.js ┼──> src/lib/api.js ──> board.js
preview-server.mjs ───────────────┘
verifier/verify.mjs ──> 动态导入目标目录的 src/lib/*，并真实启动 preview-server.mjs
```

## 设计要点

- **单一语义来源**：SSR、CSR、API、离线重放全部调用 `board.js`，
  不存在“手机端一套、桌面端一套”的分叉逻辑。
- **框架无关核心**：`src/lib/*` 零依赖，Node 可直接导入测试；
  SvelteKit 路由只是薄适配层（`json()` 包装、参数提取）。
- **零依赖预览入口**：`preview-server.mjs` 用 Node 内置 http 服务同一套
  API 核心与响应式页面，保证无 registry 环境也能独立启动复现；
  有网络时可用锁定的 SvelteKit 依赖跑 `npm run dev`。
- **离线一致性**：本地存储损坏不崩溃；离线队列按 opId 去重、
  重放幂等；多端合并以 updatedAt 定胜负、平局取远端，保证收敛。
- **依赖锁定**：`package.json` 中 SvelteKit/Svelte/Vite 均为精确版本，
  核心逻辑与测试不依赖它们。
