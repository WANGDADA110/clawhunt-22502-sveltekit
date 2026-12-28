# 实测报告

环境：Node v24.22.1（要求 ≥ 18），零外部依赖，未执行 npm install。
日期：2026-12-28。

## 结果汇总

| 对象 | 命令 | 结果 | 退出码 |
|---|---|---|---|
| 参考解 `solution/` | `node verifier/verify.mjs` | **29 passed, 0 failed** | 0 |
| 参考解（重复运行，随机数据） | 同上 | **29 passed, 0 failed** | 0 |
| 初始包 `starter/` | `node verifier/verify.mjs starter` | 11 passed, **18 failed**（如预期不通过） | 1 |
| 变体正确实现（临时副本，改写 filter/group 内部实现） | `node verifier/verify.mjs /tmp/variant-22502` | **29 passed, 0 failed** | 0 |
| 假实现（临时副本，filter/merge 返回写死结果） | `node verifier/verify.mjs /tmp/fake-22502` | 25 passed, **4 failed**（如预期不通过） | 1 |

变体与假实现仅在临时目录自测，未进入交付包。

## 覆盖范围（29 项）

- 结构完整性 9 项：package.json、预览入口、四个核心模块、
  Svelte 页面、两个 API 路由文件。
- 看板正确性：字段规范化与校验、不可变更新、重复 id、
  移动/更新/删除规则、筛选排序、分组计数、序列化版本守卫、
  离线合并收敛、离线队列幂等重放。
- 跨端：640/1024 断点边界、1/2/3 列、手机底部导航、
  44px 触控目标、reduced-motion。
- 存储：往返一致、损坏数据不崩溃、队列持久化与 opId 去重。
- API：CRUD、201/204/304/400/404/405/409 状态码、筛选、ETag。
- 页面语义：viewport、639px/1023px 媒体查询、aria-label、
  aria-live、44px、localStorage 离线落盘（Svelte 页与预览页各一份）。
- 防规避：测试数据每轮随机生成；扫描源码 TODO 与测试专用字符串。
- 性能回归：20000 条任务筛选约 7ms（阈值 500ms）。
- 交互冒烟：真实启动预览服务，GET 页面、POST 建任务、
  GET 列表命中、PATCH 改状态。

## starter 可启动性

`node starter/preview-server.mjs` 独立启动，`GET /` 返回 HTTP 200，
`GET /api/tasks` 返回种子任务；其不完整性体现在核心逻辑 TODO，
verifier 18 项失败正是做题者要补的内容。

## 未覆盖 / 风险

- 未实际 `npm install` SvelteKit 依赖链（环境无 registry 保证）；
  Svelte 页面与 `+server.js` 按 SvelteKit 2 约定编写并经人工核对，
  核心逻辑由零依赖预览与 verifier 实测。买方有网络时可
  `npm install && npm run dev` 复核框架层。
- 浏览器端离线同步为页面代码实现，未做真实浏览器自动化测试；
  其依赖的队列/合并/存储语义已在 Node 层全覆盖。
