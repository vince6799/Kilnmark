# ADR-0006：后台作业采用进程内 worker 与持久化 jobs 表

---
id: 0006
title: 后台作业采用进程内 worker 线程池 + 持久化 jobs 表
status: Proposed
date: 2026-12-29
deciders: []
supersedes: []
superseded_by: []
---

## Status

Proposed

## Context

v3 中 `build/start`、`code-review`、`code-review/fix`、`tasks/:id/run` 是同步 HTTP 请求，构建可能持续数分钟；多用户与工作台「运行中任务」需要异步作业、进度流与重启恢复。

## Decision

我们将把这些操作改为 `202 + job_id` 的后台作业：`jobs` 表持久化（id、project、requirement、action、status、payload、result、owner_user_id、时间戳）；进程内 worker 线程池（大小取 `max_concurrency`）执行；前端通过 `GET /api/jobs/:id` 与 SSE 跟踪；服务重启后 `running → interrupted`，可一键重试（沿用 Task 恢复语义）。

候选方案：
- 方案 A（采纳）：进程内 worker + jobs 表。
- 方案 B（被拒）：Celery/RQ 等外部队列 —— 被拒原因：需要 Redis 等额外服务，与零依赖、单机部署冲突。
- 方案 C（被拒）：独立 worker 进程 —— 被拒原因：v4 单机无需；留作扩展。

## Consequences

### 正面

- 长任务不阻塞 HTTP；工作台可展示运行中任务；重启可恢复。
- 负面 / 风险：现有 E2E 时序需改为等待作业完成；单进程 worker 数受并发上限约束。

## Compliance

- pytest/E2E：`build/start` 返回 202 与 job_id；SSE 进度；重启后 interrupted 并可重试；作业归属用户记录正确。

## Links

- `docs/PRD.md` §9 FR-11、FR-13；ADR-0005
