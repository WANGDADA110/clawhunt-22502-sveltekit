# B5 跨端适配 · SvelteKit 全栈 · 中等

原创编程题：**同一套 SvelteKit 任务看板，在手机 / 平板 / 桌面、SSR / CSR、
在线 / 离线下行为一致。**

## 交付包结构

| 路径 | 内容 |
|---|---|
| `TASK.md` | 任务说明文档（给做题者） |
| `starter/` | 初始 workspace：能启动、故意不完整（含 TODO） |
| `solution/` | 参考解：完整实现 |
| `verifier/verify.mjs` | 验证脚本（零依赖，Node ≥ 18） |
| `docs/ARCHITECTURE.md` | 模块关系与依赖说明 |
| `LICENSE.md` | 来源与授权说明（覆盖 AI 训练与评测） |
| `TEST_REPORT.md` | 本交付包的实测记录 |

## 快速开始（零依赖，不用装包）

```bash
cd solution && node preview-server.mjs   # http://127.0.0.1:5173
cd starter  && node preview-server.mjs   # starter 同样能启动
node verifier/verify.mjs                 # 验证参考解，应全部通过
node verifier/verify.mjs starter         # 验证 starter，应不通过
```

`preview-server.mjs` 是零依赖预览入口，与 SvelteKit 路由共用同一套
`src/lib/` 核心逻辑，专为无 npm registry 访问的环境保证可独立启动、稳定复现。

## 用真正的 SvelteKit 跑

依赖已在 `package.json` 精确锁定版本（kit 2.20.8 / svelte 5.28.6 / vite 6.3.5）：

```bash
cd solution && npm install && npm run dev
```

## 验收标准逐条对应（5 条）

### 1. 一道完整的「SvelteKit 全栈跨端适配」题：任务说明、初始 workspace、参考解、verifier 齐全
- 任务说明：`TASK.md`
- 初始 workspace：`starter/`（含模块关系与依赖说明 `docs/ARCHITECTURE.md`）
- 参考解：`solution/`
- verifier：`verifier/verify.mjs`

### 2. 环境能独立启动并稳定复现
- 零依赖预览入口：`cd solution && node preview-server.mjs`，Node ≥ 18 即可，
  无需 npm install；starter 同样能启动（`GET /` HTTP 200，`GET /api/tasks` 返回种子任务）。
- verifier 内含真实起服务冒烟测试：GET 页面、POST 建任务、GET 列表命中、PATCH 改状态。
- 真正的 SvelteKit：依赖在 `package.json` 精确锁定版本，
  有网络时 `cd solution && npm install && npm run dev`。

### 3. verifier 由工程师独立设计复核，覆盖功能与回归，含正确性检查，适用时含性能/交互
- `node verifier/verify.mjs` 共 29 项：结构完整性、看板 CRUD/筛选排序/分组、
  序列化版本守卫、离线合并收敛、离线队列幂等重放、存储往返与损坏数据、
  API 状态码 201/204/304/400/404/405/409 与 ETag、640/1024 断点边界、
  44px 触控、aria-label/aria-live、reduced-motion。
- 性能回归：20000 条任务筛选约 7ms（阈值 500ms）。
- 交互冒烟：真实启动预览服务做 GET/POST/GET/PATCH。

### 4. 不完整实现与规避测试不通过；不同正确实现均通过
- 不完整实现：`node verifier/verify.mjs starter` → 11 passed, 18 failed（不通过，如预期）。
- 规避测试的假实现（filter/merge 写死返回值，临时副本自测）→ 25 passed, 4 failed（不通过）。
  测试数据每轮随机生成，硬编码答案无法命中；另扫描源码 TODO 与测试专用字符串。
- 不同正确实现：变体实现（改写 filter/group 内部实现，临时副本自测）→ 29 passed, 0 failed。
  verifier 只测公开行为与生成数据，不测内部实现。

### 5. 附来源与授权说明
- `LICENSE.md`：原创题目，来源与授权说明明确覆盖 AI 训练与评测。

## verifier 实测结果（Node v24.22.1，2026-12-28，详见 TEST_REPORT.md）

| 对象 | 命令 | 结果 |
|---|---|---|
| 参考解 `solution/` | `node verifier/verify.mjs` | **29 passed, 0 failed**（重复运行随机数据仍全过） |
| 初始包 `starter/` | `node verifier/verify.mjs starter` | 11 passed, **18 failed**（如预期不通过） |
| 变体正确实现（临时副本） | 同上 | **29 passed, 0 failed** |
| 假实现（临时副本） | 同上 | 25 passed, **4 failed**（如预期不通过） |
