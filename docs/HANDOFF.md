# Kilnmark 交接文档（HANDOFF）

> **每个 task 结束必须更新本文件**，并与该 task 的提交一起入库（AGENTS.md 规则 13）。
> **每次会话开始先读本文件**，从「下一步」的第一动作继续，不凭记忆续做。
> 规则见 `docs/PROCESS.md` §6。只写恢复点，不写流水账——任务级轨迹看 Coding Plan 与 git 历史。

## 当前位置

| 项 | 值 |
|---|---|
| 里程碑 | **M1 内核与流水线移植** |
| 周期 | **R1 内核骨架 + FR-1** |
| 阶段 | **S4 下一步决定**（待所有者确认方向后生成 Spec） |
| 当前任务 | —（Coding Plan 待 Spec Approve 后生成） |
| 更新时间 | 2026-12-31 |

## 已完成（最近）

- 2026-12-31 · **R1 S2 grill 完成**（`docs/grill/R1.md`）：G1 `npm test` 串联 Node + pytest；G2 SQLite 文件名 `kilnmark.sqlite`（ARCHITECTURE §3 / §9.3 同步修正）。S3 无需新 ADR（分层 / 迁移 / 鉴权已由 ADR-0005 / 0009 与 ARCHITECTURE 决定）。
- 2026-12-31 · 治理补齐（`5890112` → `8ada40f`）：PRD 修复；ARCHITECTURE / PROCESS / HANDOFF；AGENTS 规则 9–13；ADR-0005、0009 Accepted；M1 拆为 R1–R8。

## 测试状态

| 层 | 数量 | 基线要求 |
|---|---|---|
| pytest | 0 | M1 结束 ≥ 35（按 R1–R8 逐步累加：6 / +9 / +3 / +3 / +5 / +3 / +3 / +3） |
| `node --test` | 4 | R8 pack 移植后 ≥ 117 |
| E2E | 0 | R8 平台 E2E 通过 |

## 待决策 / 阻塞

- 无阻塞。
- 提醒：M2 开工前需人工 Accept ADR-0003、0004、0006（不阻塞 M1）。

## 下一步

1. **S4 下一步决定**（门禁）：所有者确认「按调研结论与已澄清事实写 R1 Spec」后，生成 `docs/spec/R1.md`（PRD 增量 / HLD：模块与接口 / LLD：到文件与函数级，足以拆任务）。
2. Spec 写完后进入 **S5 clean-agent review**（全新会话，≤3 轮）→ **S7 人工 Approve** → **S8 Coding Plan**（人工确认）→ TDD。
3. 第一动作（门禁通过后）：起草 `docs/spec/R1.md`，LLD 需覆盖 `package.json` 脚本、`backend/pyproject.toml`、`db/connection + migrations + repositories`、`api/routers + dependencies`、`services/{profiles,projects}`、`cli.py` R1 子集、`conftest.py` 与 `test_m13_1.py` 的 1 行改动。

## 相关文件

- 流程 `docs/PROCESS.md` · 计划 `docs/ROADMAP.md` · 架构 `docs/ARCHITECTURE.md` · 需求 `docs/PRD.md`
- 任务交接文件（审计痕迹）：`docs/handoff/<rid>/<task-id>.md`，模板 `docs/handoff/_template.md`；R1 起每个 task 一份
- 本周期产物：`docs/requirements/R1.md` ✓、`docs/research/R1.md` ✓、`docs/grill/R1.md` ✓、`docs/spec/R1.md`（下一步）、`docs/coding-plan/R1.md`、`docs/reports/R1.md`（待生成）
