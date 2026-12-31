# 架构决策记录（ADR）

本仓库使用 ADR（Architecture Decision Record）记录所有架构性决策，约定参考 [adr.github.io](https://adr.github.io)（文件命名来自 adr-tools，章节结构来自 MADR，并补充少量 frontmatter 供工具校验）。

## 规则（任何 Agent 与开发者都必须遵守）

1. **ADR 先行**：架构性变更（协议/数据模型、状态机、门禁与边界规则、安全模型、技术栈、打包与部署、Skill/CLI 契约、CI 架构）必须先有 ADR，再写代码。
2. **状态机**：`Proposed → Accepted`；也可 `Rejected`、`Deprecated`、`Superseded`（必须由新 ADR 取代并双向链接）。状态只能通过 `scripts/adr.mjs` 修改，不要手改 Status 行。
3. **人工拍板**：Agent 只能创建 `Proposed`；`Accepted` 必须由人工执行 `node scripts/adr.mjs accept <NNNN> --by "<人工姓名>"`（交互确认，或由人工设置 `KILNMARK_HUMAN_CONFIRM=yes`）。`deciders` 不得为 Agent 名（黑名单：agent、assistant、bot、ai、claude、codex、cursor、copilot、pi、glm、gpt、llm）。
4. **编号与命名**：`docs/adr/NNNN-title-with-dashes.md`，编号从 `0001` 连续递增，标题小写 kebab-case；文件创建后不改名。
5. **内容要求**：`Status / Context / Decision / Consequences / Compliance` 五段必填；候选方案 ≥2 且被拒方案写明原因（可写在 Decision 中）。
6. **索引一致**：任何增改后运行 `node scripts/adr.mjs index` 同步本页表格；`node scripts/adr.mjs check` 在 CI 中校验。
7. **需求来源**：产品需求以 `docs/PRD.md` 为准，里程碑以 `docs/ROADMAP.md` 为准；ADR 不可与已 Accepted 的 ADR 冲突，冲突时先写新 ADR 取代旧的。

## 工具

```bash
node scripts/adr.mjs new "use sqlite with versioned migrations"   # 创建下一篇 Proposed ADR
node scripts/adr.mjs list
node scripts/adr.mjs accept 0003 --by "张三"                      # 人工：TTY 确认或 KILNMARK_HUMAN_CONFIRM=yes
node scripts/adr.mjs reject 0003 --by "张三"
node scripts/adr.mjs deprecate 0004 --by "张三"
node scripts/adr.mjs supersede 0002 --by "张三" --with "new title" # 新建 ADR 并双向链接
node scripts/adr.mjs index                                          # 重新生成本页索引
node scripts/adr.mjs check [--changed files.txt] [--adr-not-needed] # 校验编号/章节/状态/索引/链接；受保护路径变更须附 ADR
```

受保护路径（变更时同批必须新增或修改 ADR，或显式 `--adr-not-needed`）：`backend/app/db.py`、`backend/app/main.py`、`backend/app/auth*`、`backend/app/rbac*`、`docs/PRD.md` 的 §9 之后章节、`desktop/**`、`.github/workflows/**`、`packages/**`、`skills/**`、`specs/**`。

## 索引

<!-- adr-index:start -->

| ADR | 标题 | 状态 | 日期 | 决策人 | 文件 |
|-----|------|------|------|--------|------|
| 0001 | 采用 ADR 记录架构决策（参考 adr.github.io） | Accepted | 2026-12-29 | vince6799 | [0001-record-architecture-decisions.md](0001-record-architecture-decisions.md) |
| 0002 | 产品命名 Kilnmark（窑印）与 ui-flow 兼容策略 | Accepted | 2026-12-29 | vince6799 | [0002-product-naming-kilnmark-and-rebrand.md](0002-product-naming-kilnmark-and-rebrand.md) |
| 0003 | 账号密码认证、服务端会话与绑定用户的 API Token | Proposed | 2026-12-29 | — | [0003-authentication-sessions-and-api-tokens.md](0003-authentication-sessions-and-api-tokens.md) |
| 0004 | RBAC 权限模型：权限码 + 内置角色 + 项目级作用域 | Proposed | 2026-12-29 | — | [0004-rbac-permission-model.md](0004-rbac-permission-model.md) |
| 0005 | 数据库继续使用 SQLite（WAL）并引入版本化迁移 | Superseded | 2026-12-29 | vince6799 | [0005-sqlite-with-versioned-migrations.md](0005-sqlite-with-versioned-migrations.md) |
| 0006 | 后台作业采用进程内 worker 线程池 + 持久化 jobs 表 | Proposed | 2026-12-29 | — | [0006-background-jobs-in-process-workers.md](0006-background-jobs-in-process-workers.md) |
| 0007 | 桌面客户端采用 Tauri v2 + PyInstaller sidecar，支持本机与远程两种模式 | Proposed | 2026-12-29 | — | [0007-desktop-packaging-tauri-sidecar.md](0007-desktop-packaging-tauri-sidecar.md) |
| 0008 | 多用户下的 LLM 密钥管理：服务端集中存储、只写不读、静态加密 | Proposed | 2026-12-29 | — | [0008-secrets-management-multi-user.md](0008-secrets-management-multi-user.md) |
| 0009 | 从零建立 Kilnmark 仓库，按 PRD 分阶段移植并重写 v3 已验证模块 | Accepted | 2026-12-29 | vince6799 | [0009-greenfield-repo-with-phased-port.md](0009-greenfield-repo-with-phased-port.md) |
| 0010 | 数据层采用 SQLAlchemy Core + Alembic：方言无关访问与版本化迁移，为 PostgreSQL / MySQL 预留路径 | Accepted | 2026-12-31 | vince6799 | [0010-sqlalchemy-core-alembic-postgresql-mysql.md](0010-sqlalchemy-core-alembic-postgresql-mysql.md) |

<!-- adr-index:end -->
