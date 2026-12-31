# ADR-0001：采用 ADR 记录架构决策

---
id: 0001
title: 采用 ADR 记录架构决策（参考 adr.github.io）
status: Accepted
date: 2026-12-29
deciders: [vince6799]
supersedes: []
superseded_by: []
---

## Status

Accepted by vince6799 on 2026-12-29（仓库所有者在初始化本仓库时明确要求采用 ADR 开发规则，参考 https://adr.github.io）

## Context

Kilnmark 是从 `ui-flow` v3.0.0 演进而来的多 Agent 研发协作平台，涉及数据模型、状态机、人工门禁、安全模型、桌面打包等多个架构性决策。上一个仓库的经验表明：没有决策记录时，平台/工具包边界、技术栈、门禁规则等关键取舍会在多个里程碑间反复漂移；而让 Agent 自行「拍板」会绕过人工治理。需要一套轻量、可审计、对 Agent 友好的决策记录制度。

## Decision

我们将用 `docs/adr/NNNN-title.md` 记录架构决策，约定参考 adr.github.io：

- 文件命名采用 adr-tools 约定（四位连续编号 + kebab-case 标题）；章节采用 MADR 结构（Status / Context / Decision / Consequences），并补充 `Compliance`（如何验证决策被执行）与 frontmatter（`id/title/status/date/deciders/supersedes/superseded_by`）供工具校验。
- 状态机 `Proposed → Accepted`（另有 `Rejected`、`Deprecated`、`Superseded`）；Agent 只能创建 Proposed，`Accepted` 只能由人工通过 `scripts/adr.mjs accept --by <人工姓名>` 设置，deciders 不得为 Agent 名。
- 架构性变更（数据模型、状态机、门禁与边界、安全模型、技术栈、打包部署、CLI/Skill 契约、CI 架构）必须先有 ADR；受保护路径变更在 CI 中校验需附带 ADR 或显式 `--adr-not-needed`。
- 提供零依赖的 `scripts/adr.mjs`（new/list/accept/reject/deprecate/supersede/index/check）与 `node --test` 测试。

候选方案：
- 方案 A（采纳）：ADR + 自带零依赖脚本与 CI 校验；轻量、与 Node 测试基线一致、Agent 可读可写但不可自批。
- 方案 B（被拒）：直接使用 `adr-tools`（bash）——需要额外安装、校验能力弱、CI 环境需 bash 依赖，被拒原因：增加环境依赖且无法表达「人工 Accept」门禁。
- 方案 C（被拒）：把决策写进 PRD/PLAN 的「决策」章节——不可独立追溯、无状态机、容易被改写，被拒原因：缺少审计与取代链。

## Consequences

### 正面

- 每个架构决策有编号、状态、决策人与时间，可被 PRD/代码/CI 引用。
- Agent 与人的职责清晰：Agent 起草 Proposed，人拍板 Accepted。
- 零运行时依赖，CI 可自动校验编号、章节、状态、索引与取代链。

### 负面 / 风险

- 每次架构变更多一步写 ADR；需要保持索引同步（由脚本与 CI 保证）。
- 若 ADR 写得空泛会流于形式：通过「候选 ≥2 + 被拒原因 + Compliance」校验缓解。

## Compliance

- `node scripts/adr.mjs check` 在 CI 中必须通过：编号连续、五段必填、Accepted 必须有人工 deciders 与日期、supersedes/superseded_by 双向一致、索引一致。
- 受保护路径变更（`backend/app/db.py`、`backend/app/main.py`、`auth*`、`rbac*`、`desktop/**`、`.github/workflows/**` 等）必须同批新增/修改 ADR 或标注 `--adr-not-needed`。
- `tests/adr.test.mjs` 覆盖：创建、接受、Agent 名拒绝、非 TTY 拒绝、取代链、索引、受保护路径覆盖。

## Links

- https://adr.github.io/ ；`docs/PRD.md` §11；`docs/ROADMAP.md`
