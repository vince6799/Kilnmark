# ADR-0010：数据层采用 SQLAlchemy Core + Alembic：方言无关访问与版本化迁移，为 PostgreSQL / MySQL 预留路径

---
id: 10
title: 数据层采用 SQLAlchemy Core + Alembic：方言无关访问与版本化迁移，为 PostgreSQL / MySQL 预留路径
status: Proposed
date: 2026-12-31
deciders: []
supersedes: [0005]
superseded_by: []
---

## Status

Proposed | Accepted | Deprecated | Superseded（由 ADR-NNNN 取代）
<!-- Accepted 时追加一行：Accepted by <人工姓名> on YYYY-MM-DD -->

## Context

ADR-0005 决定继续使用 SQLite，自研版本化迁移，并把数据访问集中到仓储层，"以便日后接入 Postgres 而不改服务层"；它以"新增依赖与部署复杂度"为由拒绝了 SQLAlchemy / Alembic。

2026-12-31，R1「内核骨架 + FR-1」在 S4 门禁前，所有者明确要求：**数据层必须为将来迁移到 PostgreSQL / MySQL 保留可落地的余地**，而不只是口头承诺。

盘点 v3（`ui-flow/backend/app/db.py`、`profiles.py`、`projects.py`）的数据访问方式，以下写法都是 SQLite 专有、仅靠"仓储层"无法变得可移植：

- 每个函数 `connect(data_dir)` 自开连接——PostgreSQL / MySQL 是连接池 + DSN，不是文件路径；
- SQL 用 `?` 占位符——sqlite3 是 qmark 风格，psycopg / pymysql 是 `%s` 格式；
- `PRAGMA foreign_keys / journal_mode`、`sqlite_master`、`INTEGER PRIMARY KEY AUTOINCREMENT`、`sqlite3.Row`——均为 SQLite 或其驱动专有；
- 自研迁移运行器需为每种方言手写 DDL 分支。

约束：NFR-1 要求单机、无外部服务（SQLAlchemy / Alembic 是库不是服务，不违反）；ADR-0007 要求后端可被 PyInstaller 冻结为 sidecar；ADR-0009 要求测试先行、按 FR 移植。

## Decision

我们将：

1. 引入 **SQLAlchemy Core**（仅 Core，**不使用 ORM**）作为数据访问与方言层：`create_engine(url)` 统一打开连接；R1 只实现并验证 `sqlite://`；`postgresql+psycopg://`、`mysql+pymysql://` 由 SQLAlchemy 原生支持，接入时只需安装驱动、运行迁移、跑同一套 pytest。
2. 引入 **Alembic** 管理版本化迁移，取代 ADR-0005 的自研 `schema_migrations` 运行器：迁移脚本用 `op.create_table` 等 Alembic 操作 + SQLAlchemy 通用类型（`Integer / Text / Boolean / DateTime`），不手写方言 DDL；版本记录在 `alembic_version` 表。
3. 保留 ADR-0005 的其余部分：SQLite 仍是 R1 的默认引擎（WAL + `busy_timeout=5000` 通过引擎事件钩子或 `connect_args` 设置，且只允许出现在 `db/connection.py`）；写操作短事务；`backend/app/db/repositories/` 是唯一书写查询的位置；服务层不出现任何 SQL 或 SQLAlchemy 表达式。
4. 查询一律用 SQLAlchemy 表达式（`Table` 元数据 + `select / insert / update / delete`）；**不引入** `declarative_base` / `Session` / `sessionmaker` / 懒加载；仓储函数返回普通映射（`RowMapping` → `dict`），与 v3 的 `sqlite3.Row` 用法保持相近，降低移植成本。
5. 时间戳继续在 Python 侧生成（沿用 v3 `_now()`），不依赖数据库时间函数；JSON 载荷列用 `sa.JSON`（PostgreSQL 下自动为 `jsonb`）还是沿用 `TEXT`，由 R1 Spec 决定并在迁移中固定。
6. **可移植性守卫**：仓储层与服务层源码不得出现方言专有 SQL（`PRAGMA`、`sqlite_master`、`AUTOINCREMENT`、`datetime('now')`、`||`、`json_*`），以 pytest 静态扫描强制；Alembic 迁移脚本不受此限制但必须使用通用类型。
7. 驱动按需引入：R1 只依赖 `sqlalchemy>=2,<3`、`alembic>=1,<2`；`psycopg` / `pymysql` 在真正接入 PostgreSQL / MySQL 的周期再添加，并在本 ADR 的 Compliance 追加该方言的测试证据。

候选方案：

- 方案 A（采纳）：SQLAlchemy Core + Alembic——方言无关由成熟库保证，迁移脚本可在任何支持的数据库上重放，仓储层边界不变。
- 方案 B（被拒）：可移植子集 + 自研薄 shim（占位符转换、DDL 类型映射助手、方言无关的迁移运行器）—— 被拒原因：相当于重做 SQLAlchemy 方言层的一个子集，维护面与出错面更大；自研迁移运行器仍要为每种方言手写 DDL 分支。
- 方案 C（被拒）：SQLAlchemy ORM + Alembic —— 被拒原因：ORM 的 Session / 身份映射 / 懒加载与 v3 的显式 SQL 风格差异大，R1 移植范围显著扩大；Core 已足以获得方言无关性。ORM 可在后续周期按需引入，不需要改变本决策。
- 方案 D（被拒）：维持 ADR-0005，仅在文档中"预留" —— 被拒原因：所有者明确要求可落地、可验证的迁移路径，而非口头承诺。

## Consequences

### 正面

- 方言无关、占位符转换、类型映射、连接池由 SQLAlchemy 负责，不自研。
- Alembic 迁移脚本一次编写，`alembic upgrade head` 可在 SQLite / PostgreSQL / MySQL 上重放；`alembic downgrade` 支持回滚。
- 接入 PostgreSQL / MySQL 的工作量收敛为：装驱动 → 配置 URL → 跑迁移 → 跑同一套 pytest；服务层零改动。
- 可移植性守卫测试让 M2–M5 新增的每一张表、每一条查询自动受约束。

### 负面 / 风险

- 新增 2 个运行时依赖（SQLAlchemy、Alembic；Alembic 依赖 SQLAlchemy），与 ADR-0005 原本"零额外依赖"的取向相反——这是所有者明确要求的取舍。
- PyInstaller 冻结时 SQLAlchemy 存在动态导入，可能需要 hidden-imports 配置；ADR-0007（桌面端）实施时必须验证。
- 团队需要熟悉 SQLAlchemy Core 与 Alembic。
- v3 的 `connect(data_dir)` / `sqlite3.Row` / `?` 占位符调用需要改写（在 R1 范围内，受测试先行保护）；测试夹具 `init_db(data_dir)` 改为在临时目录上运行 Alembic 升级。
- ADR-0005 定义的 `schema_migrations` 表不再存在，`docs/ARCHITECTURE.md` §5.1 / §9.1 / §9.2 / §13 与 `docs/ROADMAP.md`、`docs/research/R1.md` 需同步修改。

## Compliance（如何验证本决策被执行）

- `backend/pyproject.toml` 的运行时依赖包含 `sqlalchemy>=2,<3` 与 `alembic>=1,<2`；**不包含** `psycopg*` / `pymysql`（直到对应接入周期）。
- 代码库中不存在 `declarative_base`、`sessionmaker`、`scoped_session`、`relationship(`（ORM 未被引入）。
- 守卫测试 `backend/tests/test_db_portability.py`：扫描 `backend/app/db/repositories/**/*.py` 与 `backend/app/services/**/*.py`，断言不匹配 `PRAGMA|sqlite_master|AUTOINCREMENT|datetime\('now'\)|\|\||json_extract|json_each`；`PRAGMA` 仅允许出现在 `backend/app/db/connection.py`。
- `backend/alembic/versions/` 下存在迁移脚本，且全部通过 `op.*` + 通用类型建表（无原生 SQL 建表）。
- 在空库上 `alembic upgrade head` 幂等（连续执行两次无异常、`alembic_version` 只有一行）；v3 `test_m13_1.py` 的 schema 测试改为断言 Alembic 建出的表集合。
- 同一套 pytest 在 SQLite 上全部通过。接入 PostgreSQL / MySQL 时在本节追加：驱动版本、迁移命令输出、pytest 结果。

## Links（可选）

- 取代 ADR-0005（SQLite + 自研版本化迁移）；保留其 WAL、短事务、仓储层三项。
- `docs/PRD.md` NFR-1、FR-16；`docs/ARCHITECTURE.md` §5.1、§9.2、§13；`docs/ROADMAP.md` M1 · R1。
- ADR-0007（PyInstaller sidecar，需验证 SQLAlchemy 冻结）；ADR-0009（测试先行移植）。
- `docs/grill/R1.md` G3（所有者于 2026-12-31 选定方案 B）。
