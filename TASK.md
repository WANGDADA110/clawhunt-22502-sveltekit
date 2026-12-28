# 任务：跨端一致的 SvelteKit 任务看板（中等）

## 背景

一个任务看板要在四种条件下行为一致：手机窄屏与桌面宽屏、服务端渲染与
客户端渲染、在线与离线。很多实现只在桌面在线时正常，一到手机或断网就
丢数据、布局崩、状态对不上。本题要求把核心逻辑抽成与框架无关的纯模块，
页面、API、离线存储共用同一套语义。

## 起点

`starter/` 能启动（`node preview-server.mjs`），但核心模块故意不完整，
代码里标了 TODO。你的任务是补全它，使 verifier 全部通过：

```bash
node verifier/verify.mjs starter
```

## 要求

### 1. 看板核心 `src/lib/board.js`（纯函数，不可变更新）

- 任务字段：`id`（非空字符串）、`title`（去空白后非空、≤120 字）、
  `status` ∈ `todo|doing|done`、`priority` ∈ `1|2|3`（1 最高）、
  `tags`（去空白、转小写、去重）、`createdAt`、`updatedAt`。
- `addTask` 拒绝重复 id；`moveTask/updateTask/removeTask` 对未知 id 报错；
  `updateTask` 不能改 id；所有更新返回新数组，不改原数组。
- `filterTasks` 支持关键词（标题或标签、大小写不敏感）、status、tag 过滤，
  结果按 priority 升序、createdAt 升序、id 字典序排序。
- `groupByStatus` / `boardCounts` 三列分组与计数一致。
- `serializeBoard/deserializeBoard` 带 `version: 1`，拒绝未知版本与重复 id。
- `mergeTasks(local, remote)`：按 id 合并，`updatedAt` 新者胜，平局取 remote，
  结果与合并顺序无关（多端收敛）。
- `applyOfflineQueue`：重放 add/move/update/remove 操作必须幂等——
  同一队列重放两次结果不变；单条坏操作不阻断整个队列。

### 2. 跨端布局 `src/lib/layout.js`

- 断点：`<640` mobile，`640–1023` tablet，`≥1024` desktop；非法宽度报错。
- 列数 1/2/3；手机底部导航、其余侧边导航；触控目标最小 44px；
  支持 `prefers-reduced-motion`。

### 3. API 核心 `src/lib/api.js`

框架无关的 `handleApi(store, {method, path, body, headers})`，SvelteKit
`+server.js` 与预览服务都委托给它：

- `GET /api/health`；`GET /api/tasks?q=&status=&tag=`（带 ETag，
  `If-None-Match` 命中返回 304）；`POST /api/tasks` 201，
  重复 id 409、校验失败 400；`PATCH /api/tasks/:id` 200/404；
  `DELETE` 204/404；未知路径 404；方法不对 405。

### 4. 本地持久化 `src/lib/storage.js`

- storage 适配器接口与 localStorage 一致；看板存取往返一致；
  本地数据损坏时返回空数组而不是崩溃。
- 离线队列持久化存储、按 `opId` 去重、可清空。

### 5. 页面 `src/routes/+page.svelte` 与预览页

- viewport meta；639px / 1023px 两档媒体查询切 1/2/3 列；
  按钮与输入框最小 44px；可见焦点样式；
  `aria-label`、`aria-live` 状态播报；搜索框；
  离线时改动落 localStorage 并入队，恢复在线后同步；
  `prefers-reduced-motion` 时关动画。

## 约束

- 核心模块零外部依赖，Node ≥ 18 可直接运行与测试。
- 不许针对测试写死答案：verifier 每轮生成随机数据，
  并扫描源码中的测试专用字符串。
- 性能：20000 条任务筛选 < 500ms。

## 评分

verifier 全过为通过。只测公开行为与页面语义，不测内部实现，
任何满足规格的实现均可通过。
