# Kilnmark（窑印）

> *Framed in the kiln, sealed at the gate.* —— 入窑有架，出窑有印。

面向个人或公司内部部署的 **AI Agent 研发协作平台**：把需求调研、ADR 决策、Spec 评审、TDD 开发、UI 变体与人工门禁、Code Review 整合为**可控、可审计**的多 Agent 研发流水线。UI 开发工作流（原 `ui-flow`）是平台的第一个 workflow pack。

- 名字：**Kiln**（窑）= 受控的分阶段过程；**Mark**（印）= 每个门禁由具体的人签章；口号里的 **Frame**（架）= Agent 运行时的边界。
- 状态：**从零重建中**（源于 `ui-flow` v3.0.0 的完整需求基线，见 `docs/PRD.md`）。

## 文档

| 文档 | 内容 |
|------|------|
| [`docs/PRD.md`](docs/PRD.md) | 完整产品需求：v3 已实现功能（平台内核、full-dev S0–S10、Web、CLI、`ui-flow pack`）+ v4 新增（账号、RBAC、工作台、桌面端、更名） |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | 高层架构（HLD）：上下文 / 容器 / 部署视图、内核分层与模块、鉴权链路、Agent 沙箱边界、流水线状态机、数据与安全架构、pack 集成、未决事项（只综合 PRD 与 ADR，不引入新决策） |
| [`docs/PROCESS.md`](docs/PROCESS.md) | 开发流程：explore → grill → ADR → Spec → Coding Plan → TDD → Review → 人工验收的全环节、六个人工门禁、clean-agent 评审规范、任务粒度标准、技术选型时点、M1 周期拆分 |
| [`docs/HANDOFF.md`](docs/HANDOFF.md) | 交接文档：当前进度恢复点（每个 task 结束更新；每次会话开始先读） |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | 里程碑与验收 |
| [`docs/adr/README.md`](docs/adr/README.md) | ADR 开发规则（参考 [adr.github.io](https://adr.github.io)）与索引 |

## 开发规则（摘要）

- 架构决策先写 ADR（`npm run adr -- new "..."`），Agent 只能起草 **Proposed**；**Accept 的决定只能由人工做出**（在对话中明确同意某条 ADR），Agent 可代为执行 `node scripts/adr.mjs accept NNNN --by "<姓名>"`。
- `npm run adr:check && npm test` 必须通过；受保护路径变更必须附带 ADR 或 `--adr-not-needed`。
- 不确定的事不瞎猜：按 Grill 格式向人工提问（≥ 2 个方案 + 优缺点 + 推荐），确认后再做；实现遵循 TDD（先写失败测试，再写实现）。
- 开发按 `docs/PROCESS.md` 走完整周期，Coding Plan 须人工确认后再 TDD；每个 task 结束更新 `docs/HANDOFF.md`（恢复点）并写一份 `docs/handoff/<rid>/<task>.md`（审计痕迹），会话开始先读 HANDOFF。

## 快速开始（仓库脚手架阶段）

```bash
npm install            # 无运行时依赖，仅用于 scripts
npm run adr -- list
npm test
```

后端 / 前端 / CLI 将在 M1 起按 PRD 分阶段移植，使用方式届时更新。
