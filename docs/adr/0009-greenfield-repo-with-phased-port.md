# ADR-0009：从零建立 Kilnmark 仓库，按 PRD 分阶段移植并重写 v3 已验证模块

---
id: 0009
title: 从零建立 Kilnmark 仓库，按 PRD 分阶段移植并重写 v3 已验证模块
status: Accepted
date: 2026-12-29
deciders: [vince6799]
supersedes: []
superseded_by: []
---

## Status

Accepted

Accepted by vince6799 on 2026-12-31

## Context

所有者决定从零开始，在新仓库 `Kilnmark` 重新开发；`ui-flow` v3.0.0 已有经过 35 个 pytest 与 117 个 Node 测试验证的后端内核、full-dev 流水线、Web 控制台、CLI 与 `ui-flow pack`。需要决定是完全重写还是移植。

## Decision

我们将按 PRD 的功能编号分阶段移植并重写：每个里程碑先把对应 FR 的**验收测试**搬过来（pytest / node:test / E2E），再迁移实现并在新架构约束（账号/RBAC/后台作业）下重构；不直接整仓复制。`ui-flow pack`（Node `scripts/`、`skills/`、`specs/`、`packages/ui*`、`web/`）按协议原样移植并保持旧测试通过。

候选方案：
- 方案 A（采纳）：测试先行、按 FR 分阶段移植 + 重构。
- 方案 B（被拒）：整仓复制后改名 —— 被拒原因：会把单用户 token 设计与同步长请求等遗留架构一起带入。
- 方案 C（被拒）：完全重写不移植 —— 被拒原因：丢弃已验证的门禁、沙箱与 pack 协议细节，风险与周期不可接受。

## Consequences

### 正面

- 保留已验证行为；新架构从第一天就受测试约束。
- 负面 / 风险：移植期间功能不完整；需维护「FR → 测试 → 实现」的对照表。

## Compliance

- `docs/ROADMAP.md` 中每个里程碑列出移植的 FR 编号与测试数量；CI 测试数不低于上一次 milestone。

## Links

- `docs/PRD.md` §3–§9；`docs/ROADMAP.md`
