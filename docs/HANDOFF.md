# Kilnmark 交接文档（HANDOFF）

> **每个 task 结束必须更新本文件**，并与该 task 的提交一起入库（AGENTS.md 规则 13）。
> **每次会话开始先读本文件**，从「下一步」的第一动作继续，不凭记忆续做。
> 规则见 `docs/PROCESS.md` §6。只写恢复点，不写流水账——任务级轨迹看 Coding Plan 与 git 历史。

## 当前位置

| 项 | 值 |
|---|---|
| 里程碑 | **M1 内核与流水线移植** |
| 周期 | **R1 内核骨架 + FR-1** |
| 阶段 | **S2 grill**（进行中） |
| 当前任务 | —（Coding Plan 待 Spec Approve 后生成） |
| 更新时间 | 2026-12-31 |

## 已完成（最近）

- 2026-12-31 · **R1 S0/S1 explore 完成**：`docs/requirements/R1.md`（目标 / 范围 / 验收）、`docs/research/R1.md`（v3 对照与处置、已决定约束、风险、待澄清 G1–G2）。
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

1. **R1 S2 grill**：待所有者答复 G1（`npm test` 是否串 pytest）→ 再问 G2（SQLite 文件名）；每题答复后用一句话记入 `docs/grill/R1.md`。
2. 事实澄清后进入 **S3**：R1 无新增架构决策（分层 / 迁移 / 鉴权均已由 ADR-0005 / 0009 与 ARCHITECTURE 决定），预计无需新 ADR；直接 **S4 下一步决定**（所有者确认方向）→ 生成 `docs/spec/R1.md`。
3. 第一动作（grill 结束后）：创建 `docs/grill/R1.md` 汇总已澄清事实，然后起草 Spec。

## 相关文件

- 流程 `docs/PROCESS.md` · 计划 `docs/ROADMAP.md` · 架构 `docs/ARCHITECTURE.md` · 需求 `docs/PRD.md`
- 任务交接文件（审计痕迹）：`docs/handoff/<rid>/<task-id>.md`，模板 `docs/handoff/_template.md`；R1 起每个 task 一份
- 本周期产物：`docs/requirements/R1.md` ✓、`docs/research/R1.md` ✓、`docs/grill/R1.md`（进行中）、`docs/spec/R1.md`、`docs/coding-plan/R1.md`、`docs/reports/R1.md`（待生成）
