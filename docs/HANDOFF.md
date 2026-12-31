# Kilnmark 交接文档（HANDOFF）

> **每个 task 结束必须更新本文件**，并与该 task 的提交一起入库（AGENTS.md 规则 13）。
> **每次会话开始先读本文件**，从「下一步」的第一动作继续，不凭记忆续做。
> 规则见 `docs/PROCESS.md` §6。只写恢复点，不写流水账——任务级轨迹看 Coding Plan 与 git 历史。

## 当前位置

| 项 | 值 |
|---|---|
| 里程碑 | **M1 内核与流水线移植** |
| 周期 | **R1 内核骨架 + FR-1** |
| 阶段 | **S3 ADR-0010 已起草（Proposed），待所有者 Accept** |
| 当前任务 | —（Coding Plan 待 Spec Approve 后生成） |
| 更新时间 | 2026-12-31 |

## 已完成（最近）

- 2026-12-31 · **R1 S3**：所有者在 S4 门禁前要求数据层为 PostgreSQL / MySQL 预留余地（grill G3 → 方案 B）；新建 **ADR-0010**「SQLAlchemy Core + Alembic」并取代 ADR-0005（0005 → Superseded，双向链接）。ADR-0010 正文已写完，等待所有者 Accept。
- 2026-12-31 · **R1 S2 grill 完成**（`docs/grill/R1.md`）：G1 `npm test` 串联 Node + pytest；G2 SQLite 文件名 `kilnmark.sqlite`。
- 2026-12-31 · 治理补齐（`5890112` → `8ada40f`）：PRD 修复；ARCHITECTURE / PROCESS / HANDOFF；AGENTS 规则 9–13；ADR-0005、0009 Accepted；M1 拆为 R1–R8。

## 测试状态

| 层 | 数量 | 基线要求 |
|---|---|---|
| pytest | 0 | M1 结束 ≥ 35（按 R1–R8 逐步累加：6 / +9 / +3 / +3 / +5 / +3 / +3 / +3） |
| `node --test` | 4 | R8 pack 移植后 ≥ 117 |
| E2E | 0 | R8 平台 E2E 通过 |

## 待决策 / 阻塞

- **ADR-0010 等待所有者 Accept**（阻塞 R1 Spec 与实现）。Accept 后需同步：ARCHITECTURE §5.1 / §9.1 / §9.2 / §13（`schema_migrations` → Alembic；技术栈加 SQLAlchemy / Alembic；"明确不引入"列表删去 SQLAlchemy / Alembic）、ROADMAP（M1 前置 ADR 改为 0009 + 0010；R1 行）、PRD §11 加 ADR-0010 行、`docs/research/R1.md` §2 迁移格式。
- 提醒：M2 开工前需人工 Accept ADR-0003、0004、0006（不阻塞 M1）。

## 下一步

1. 所有者审阅 ADR-0010 → 明确同意后，Agent 代为执行 `accept 0010`（规则 2）。
2. Accept 后立即同步文档（见上「待决策」），提交，然后回到 **S4 下一步决定**（所有者确认方向）→ 起草 `docs/spec/R1.md`。
3. 第一动作（Accept 后）：按 ADR-0010 修改 ARCHITECTURE §5.1 分层图中的 `db/migrations` 节点与 §9.2 迁移小节。

## 相关文件

- 流程 `docs/PROCESS.md` · 计划 `docs/ROADMAP.md` · 架构 `docs/ARCHITECTURE.md` · 需求 `docs/PRD.md`
- 任务交接文件（审计痕迹）：`docs/handoff/<rid>/<task-id>.md`，模板 `docs/handoff/_template.md`；R1 起每个 task 一份
- 本周期产物：`docs/requirements/R1.md` ✓、`docs/research/R1.md` ✓、`docs/grill/R1.md` ✓、`docs/spec/R1.md`（下一步）、`docs/coding-plan/R1.md`、`docs/reports/R1.md`（待生成）
