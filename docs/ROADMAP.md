# Kilnmark 路线图

> 需求以 `docs/PRD.md` 为准；每个里程碑开始前，相关 ADR 必须 Accepted（见 `docs/adr/README.md`）。

| 里程碑 | 内容 | 对应需求 | 前置 ADR | 验收摘要 |
|--------|------|----------|----------|----------|
| **M0 仓库与治理初始化**（已完成） | 新仓库、PRD、ADR 规则与工具、CI | — | ADR-0001、0002 | `npm run adr:check && npm test` 通过 |
| **M1 内核与流水线移植** | 测试先行，移植 v3 平台内核、Agent 运行时、full-dev S0–S10、CLI `kilnmark`（含 `code-agent` 别名）、`ui-flow pack` 与其测试 | FR-1～FR-8、FR-15（别名部分） | ADR-0009、0010 | pytest ≥ 35、Node ≥ 117、E2E 通过；`kilnmark --version` |
| **M2 账号、RBAC 与后台作业** | root 引导、账号密码登录、会话、API Token、权限码与角色、项目级作用域、审批绑定用户、后台作业 + SSE 进度 | FR-9、FR-10、FR-13、FR-16 | ADR-0003、0004、0006 | PRD §10 可测断言 ⑩ 全部通过；旧 E2E 改为多用户版本 |
| **M3 工作台与 UI 重组** | 工作台四模块、审批中心、三区导航、权限驱动 UI、pack 门禁代理、审计日志、个人设置 | FR-11、FR-12 | ADR-0004（代理审批补充） | 两角色 E2E；待办/作业/指标一致；pack approve 记录登录用户 |
| **M4 桌面客户端** | Tauri v2 壳、sidecar 生命周期、首次运行向导、远程模式、托盘、通知 | FR-14 | ADR-0007、0008 | 三平台安装包免命令行可用；通知直达节点 |
| **M5 更名迁移与 4.0.0 发布** | 数据目录迁移、品牌与文档、`ui-flow` 旧仓库归档指引、CHANGELOG 4.0.0 | FR-15 | ADR-0002 | 旧目录自动迁移；旧命令别名可用并提示迁移 |

### M1 周期拆分

M1 按 v3 已验证的里程碑边界切成 **8 个需求周期**，每个周期独立走完整 S0–S10（见 `docs/PROCESS.md`），边界与 v3 测试文件一一对应，测试基线天然对齐 pytest ≥ 35。周期按序进行（后一周期依赖前一周期的服务层），R6 与 R7 可互换；进度恢复点见 `docs/HANDOFF.md`。

| 周期 | 范围 | 对应需求 | v3 来源（测试文件） | pytest 累计 | 依赖 |
|---|---|---|---|---|---|
| R1 内核骨架 + FR-1 | SQLAlchemy Core + Alembic 骨架（引擎 / URL、SQLite WAL、Alembic 迁移、仓储层、可移植性守卫测试）、settings、LLM Profile 与 secrets、projects（`local_dir` / `origin` / `check`）、鉴权（M1 沿用一次性 token）、`serve` | FR-1.1–1.6、ADR-0010 | `test_m13_1.py`（6）+ 守卫测试 | 6+ | — |
| R2 Agent 运行时 + 任务 API | LLM 客户端、沙箱（files / shell / env）、GitOps（worktree / commit / 锁）、Agent loop 与 blocking_question、TaskScheduler（依赖图 / 并发 / 恢复）、任务 API 与 CLI `task` | FR-2.1–2.9 | `test_m13_2.py`（6）、`test_m13_3.py`（3） | 15 | R1 |
| R3 full-dev S0–S3 | 需求与自动调研、GrillMe、ADR 三域草拟与人工 Accept | §4 S0–S3 | `test_m14_1.py`（3） | 18 | R1、R2 |
| R4 full-dev S4–S7 | 下一步决定、Spec 生成、自动 Review ⇄ 修复、人工意见归类、Spec Approve | §4 S4–S7 | `test_m14_2.py`（3） | 21 | R3 |
| R5 full-dev S8–S10 | Coding Plan、TDD Build（red / green 证据）、Code Review ⇄ 修复、开发报告、人工验收 | §4 S8–S10 | `test_m14_3.py`（5） | 26 | R4 |
| R6 CLI 对等 + 别名 | `kilnmark` 全命令组、`code-agent` 过渡别名、`--json`、人工门禁 `--by --confirm` | §6、FR-15（别名） | `test_m15_2.py`（3） | 29 | R2–R5 |
| R7 Web 控制台 + SSE | events / SSE / artifacts API、React 六页面、静态托管与 SPA 回落 | §5 | `test_m15_1.py`（3） | 32 | R3–R5 |
| R8 pack 移植 + E2E + 安全回归 | `ui-flow pack` 原样移植（scripts / skills / specs / packages / design / web）并保持旧测试通过；平台 E2E；安全回归；CI 顺序 | §7、§10、NFR-5 | `test_m15_security.py`（3）、Node `tests/*.test.mjs`（≥ 117）、`platform-e2e` | 35 | R1–R7 |

## 待拍板（Proposed）

ADR-0003、0004、0006（M2 前置）、0007、0008（M4 前置）等待人工评审与 Accept；ADR-0009、0010 已 Accepted（2026-12-31）；ADR-0005 已被 0010 取代。若需调整默认方案，直接修改对应 ADR 的 Decision 后再 Accept，或新建 ADR 取代。
