# Kilnmark 交接文档（HANDOFF）

> **每个 task 结束必须更新本文件**，并与该 task 的提交一起入库（AGENTS.md 规则 13）。
> **每次会话开始先读本文件**，从「下一步」的第一动作继续，不凭记忆续做。
> 规则见 `docs/PROCESS.md` §6。只写恢复点，不写流水账——任务级轨迹看 Coding Plan 与 git 历史。

## 当前位置

| 项 | 值 |
|---|---|
| 里程碑 | **M1 内核与流水线移植** |
| 周期 | **R1 内核骨架 + FR-1**（未开始） |
| 阶段 | S0/S1 explore |
| 当前任务 | —（尚无 Coding Plan） |
| 更新时间 | 2026-12-31 |

## 已完成（最近）

- 2026-12-31 · 仓库初始化后的治理补齐（`5890112` → `e094a98`）：PRD 表格修复与 FR-10/FR-15 补充；新增 `docs/ARCHITECTURE.md`；AGENTS.md 规则 9–11（Grill / TDD）；ADR-0005、ADR-0009 **Accepted**（所有者在会话中同意）。
- 2026-12-31 · 本文件与 `docs/PROCESS.md` 建立；M1 周期拆分写入 `docs/ROADMAP.md`。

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

1. **启动 R1 周期 S0/S1 explore**：读 PRD FR-1（§3）、ADR-0005、`docs/ARCHITECTURE.md` §5/§9，以及 v3 的 `backend/tests/test_m13_1.py` 与 `backend/app/{db,llm,profiles,projects,main,cli}.py`。
2. **第一动作**：创建 `docs/requirements/R1.md`（标题 + 目标一段）与 `docs/research/R1.md`（v3 对照、约束、不确定点）。
3. 把不确定点整理成 Grill（规则 10）向所有者确认后，进入 S3/S4。

## 相关文件

- 流程 `docs/PROCESS.md` · 计划 `docs/ROADMAP.md` · 架构 `docs/ARCHITECTURE.md` · 需求 `docs/PRD.md`
- 任务交接文件（审计痕迹）：`docs/handoff/<rid>/<task-id>.md`，模板 `docs/handoff/_template.md`；R1 起每个 task 一份
- 本周期产物：`docs/requirements/R1.md`、`docs/research/R1.md`、`docs/spec/R1.md`、`docs/coding-plan/R1.md`、`docs/reports/R1.md`（待生成）
