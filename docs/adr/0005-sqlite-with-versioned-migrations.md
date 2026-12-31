# ADR-0005：数据库继续使用 SQLite 并引入版本化迁移

---
id: 0005
title: 数据库继续使用 SQLite（WAL）并引入版本化迁移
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

v3 使用 SQLite（WAL）与 `db.py` 中的 `MIGRATIONS` 列表做增量加列；v4 新增用户、会话、令牌、角色、作业等十余张表，多用户并发写入增多，且需要可追溯的迁移历史。约束：单机/内网部署、零新增运行时依赖。

## Decision

我们将继续使用 SQLite：开启 WAL 与 `busy_timeout=5000`，写操作短事务；引入 `schema_migrations(version, name, applied_at)` 版本化迁移（每个迁移一个有序函数/SQL 文件，启动时按版本顺序应用，重复执行幂等），不再使用无版本的加列列表；数据访问集中到 `backend/app/db/` 仓储层，以便日后接入 Postgres 而不改服务层。

候选方案：
- 方案 A（采纳）：SQLite + 自研版本化迁移。
- 方案 B（被拒）：SQLAlchemy + Alembic + 可选 Postgres —— 被拒原因：新增依赖与部署复杂度，v4 单机场景不需要。
- 方案 C（被拒）：继续无版本 `MIGRATIONS` 列表 —— 被拒原因：无法表达建表/改表/数据回填的顺序与历史。

## Consequences

### 正面

- 零依赖、部署简单；迁移可追溯、可重放；为 Postgres 预留抽象层。
- 负面 / 风险：多用户高并发写入仍受单文件限制（v4 规模可接受）；仓储层需要一次重构。

## Compliance

- pytest：从 v3 数据目录升级到 v4 schema 的迁移测试；迁移幂等；并发写入压力测试（并行 3 任务 + 多会话）无 `database is locked`。
- `backend/app/db.py` 为受保护路径，变更须附 ADR。

## Links

- `docs/PRD.md` §9 FR-16；ADR-0006
