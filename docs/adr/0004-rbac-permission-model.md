# ADR-0004：RBAC 权限模型（权限码 + 内置角色 + 项目级作用域）

---
id: 0004
title: RBAC 权限模型：权限码 + 内置角色 + 项目级作用域
status: Proposed
date: 2026-12-29
deciders: []
supersedes: []
superseded_by: []
---

## Status

Proposed

## Context

v4 需要三类权限：项目管理（新建/修改/启动暂停）、工作流审批（ADR Accept、Spec Approve、UI Approve/Reject、最终验收）、AI 模型管理（LLM Profile、Endpoint、密钥）。权限需支持按角色或按用户分配，并覆盖平台门禁与 `ui-flow pack` 门禁；Agent 不可越权自批。

## Decision

我们将采用权限码模型：

- 权限码：`project:create/update/run/archive`、`gate:adr:accept`、`gate:spec:approve`、`gate:spec:classify`、`gate:next-decision`、`gate:report:accept`、`gate:ui:decide`、`llm:profile:manage`、`secret:manage`、`user:manage`、`role:manage`、`settings:manage`、`requirement:create`、`task:run`、`task:cancel`、`event:read`。
- 内置角色（不可删除）：`admin`（全部）、`gatekeeper`（只读 + 全部 `gate:*`）、`developer`（建项目/需求、运行任务与构建，无审批权）、`viewer`（只读）、`model-manager`（LLM 与密钥）。
- 分配：`user_roles(user_id, role_id, scope_type 'global'|'project', scope_id)`，支持全局或限定单个项目。
- 执行点：FastAPI 依赖 `require_perm(code, scope)` + 服务层二次校验；无权限返回 403 与所需权限码。
- 项目状态 `active / paused / archived`，暂停的项目拒绝新任务运行与构建启动。
- pack 的 approve/reject/waiver/ADR accept 由平台后端代理，校验 `gate:ui:decide` 后调用 pack API 并注入登录用户为 `by`。

候选方案：
- 方案 A（采纳）：权限码 + 角色 + 作用域。
- 方案 B（被拒）：仅固定角色 —— 被拒原因：无法表达「只能审批某项目」或组合权限。
- 方案 C（被拒）：ACL 逐资源授权 —— 被拒原因：实现与运维成本高，v4 无此需求。

## Consequences

### 正面

- 可按角色或按用户、全局或单项目授权；与现有门禁一一对应。
- pack 门禁纳入同一权限体系。

### 负面 / 风险

- 前端需按权限显隐/禁用控件，可能与后端矩阵漂移（后端为唯一权威）。

## Compliance

- pytest：developer 审批 403（HTTP 与服务层）、gatekeeper 成功并记录 `actor_user_id`；项目级作用域隔离；暂停项目拒绝运行。
- E2E：两个角色登录后菜单与按钮状态符合矩阵。

## Links

- `docs/PRD.md` §9 FR-10、FR-12；ADR-0003
