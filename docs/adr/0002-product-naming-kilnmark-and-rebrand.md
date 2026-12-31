# ADR-0002：产品命名 Kilnmark 与从 ui-flow 的兼容策略

---
id: 0002
title: 产品命名 Kilnmark（窑印）与 ui-flow 兼容策略
status: Accepted
date: 2026-12-29
deciders: [vince6799]
supersedes: []
superseded_by: []
---

## Status

Accepted by vince6799 on 2026-12-29（产品名由仓库所有者在 2026-12-29 的规划讨论中拍板）

## Context

`ui-flow` 这个名字局限于「UI 开发工作流」，而 v3.0 起系统已是通用的 Code Agent Platform（需求 → 调研 → Grill → ADR → Spec → TDD → Code Review → 报告 → 人工验收）。新名字需要同时表达三层含义：受控的分阶段过程（窑 Kiln）、由具体人签章的门禁（印 Mark/Signet）、有边界的 Agent 运行时（架 Trellis）。候选包括 Signet、Kiln、Trellis、Council、Quorum、Steward、Atelier、Switchyard 以及融合词 Kilnmark、Saggar、Firemark、Inkiln；Forge/Foundry/Loom/Conductor/Harbor/Helm/Tower/Gantry/Stagehand/Foreman 因重名被排除。

## Decision

我们将产品命名为 **Kilnmark**（中文「窑印」，Slogan：*Framed in the kiln, sealed at the gate.* / 入窑有架，出窑有印），CLI 主命令为 `kilnmark`，数据目录为 `~/.kilnmark`。

兼容策略：
- `ui-flow` 作为 **UI 开发 workflow pack 的名称**保留：`ui-flow.config.json`、`.uiflow-toolkit`、`specs/<feature>/`、`skills/` 等协议文件不改，业务仓库零改动；`ui-flow` 命令仅作为 pack 入口保留。
- `code-agent` 作为过渡 CLI 别名保留一个大版本，之后移除。
- 首次启动检测 `~/.code-agent-studio` 并自动迁移（复制 SQLite 与 `secrets.json`，不删除旧目录）。
- 旧仓库 `vince6799/ui-flow` 归档并在 README 指向新仓库；版本号从 4.0.0 开始。

候选方案：
- 方案 A（采纳）：Kilnmark —— 一个词同时承载「窑（过程）」与「印（签章）」，口号补足「架」，无重名，CLI 8 个字母。
- 方案 B（被拒）：Signet 作为产品名、Kiln/Trellis 作为子系统名 —— 需要解释三个词的关系，被拒原因：所有者偏好单一融合词。
- 方案 C（被拒）：保留 `ui-flow` 并加副标题 —— 被拒原因：名字仍局限于 UI 阶段。

## Consequences

### 正面

- 名字与「可控、可审计、人工门禁」的定位一致；pack 名称与平台名称分离，职责清晰。
- 旧用户通过别名与协议文件零改动过渡。

### 负面 / 风险

- 需要在文档、CLI、前端品牌、数据目录等多处更名；外部链接需迁移（旧仓库归档指引）。
- 「Kilnmark」需在发布前完成商标/重名检索。

## Compliance

- CLI `kilnmark --version` 与 `code-agent` 别名同时可用；`ui-flow` pack 命令保留并有测试。
- 首次启动迁移测试：存在 `~/.code-agent-studio` 时自动迁移到 `~/.kilnmark`。
- 文档与前端品牌一致性由 E2E 冒烟检查（页面标题包含 Kilnmark）。

## Links

- `docs/PRD.md` §1、§9 FR-15
