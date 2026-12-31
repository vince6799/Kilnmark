# Kilnmark 路线图

> 需求以 `docs/PRD.md` 为准；每个里程碑开始前，相关 ADR 必须 Accepted（见 `docs/adr/README.md`）。

| 里程碑 | 内容 | 对应需求 | 前置 ADR | 验收摘要 |
|--------|------|----------|----------|----------|
| **M0 仓库与治理初始化**（已完成） | 新仓库、PRD、ADR 规则与工具、CI | — | ADR-0001、0002 | `npm run adr:check && npm test` 通过 |
| **M1 内核与流水线移植** | 测试先行，移植 v3 平台内核、Agent 运行时、full-dev S0–S10、CLI `kilnmark`（含 `code-agent` 别名）、`ui-flow pack` 与其测试 | FR-1～FR-8、FR-15（别名部分） | ADR-0005、0009 | pytest ≥ 35、Node ≥ 117、E2E 通过；`kilnmark --version` |
| **M2 账号、RBAC 与后台作业** | root 引导、账号密码登录、会话、API Token、权限码与角色、项目级作用域、审批绑定用户、后台作业 + SSE 进度 | FR-9、FR-10、FR-13、FR-16 | ADR-0003、0004、0006 | PRD §10 可测断言 ⑩ 全部通过；旧 E2E 改为多用户版本 |
| **M3 工作台与 UI 重组** | 工作台四模块、审批中心、三区导航、权限驱动 UI、pack 门禁代理、审计日志、个人设置 | FR-11、FR-12 | ADR-0004（代理审批补充） | 两角色 E2E；待办/作业/指标一致；pack approve 记录登录用户 |
| **M4 桌面客户端** | Tauri v2 壳、sidecar 生命周期、首次运行向导、远程模式、托盘、通知 | FR-14 | ADR-0007、0008 | 三平台安装包免命令行可用；通知直达节点 |
| **M5 更名迁移与 4.0.0 发布** | 数据目录迁移、品牌与文档、`ui-flow` 旧仓库归档指引、CHANGELOG 4.0.0 | FR-15 | ADR-0002 | 旧目录自动迁移；旧命令别名可用并提示迁移 |

## 待拍板（Proposed）

ADR-0003 ～ ADR-0009 等待人工评审与 Accept；若需调整默认方案，直接修改对应 ADR 的 Decision 后再 Accept，或新建 ADR 取代。
