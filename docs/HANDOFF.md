# Kilnmark 交接文档（HANDOFF）

> **每个 task 结束必须更新本文件**，并与该 task 的提交一起入库（AGENTS.md 规则 13）。
> **每次会话开始先读本文件**，从「下一步」的第一动作继续，不凭记忆续做。
> 规则见 `docs/PROCESS.md` §6。只写恢复点，不写流水账——任务级轨迹看 Coding Plan 与 git 历史。

## 当前位置

| 项 | 值 |
|---|---|
| 里程碑 | **M1 内核与流水线移植** |
| 周期 | **R1 内核骨架 + FR-1** |
| 阶段 | **S5 r3 仍有 blocker → 升级人工裁决**（r3：1 blocker / 2 major / 6 minor；r1 18/18、r2 9/12 已解决） |
| 当前任务 | —（Coding Plan 待 Spec Approve 后生成） |
| 更新时间 | 2026-12-31 |

## 已完成（最近）

- 2026-12-31 · **R1 S5 r3 评审**（`docs/review/R1-spec-r3.md`）：has blocker 1/2/6；前两轮 27 条中 26 已解决。格式修复：恢复被回退的 ADR-0005、`adr.mjs` id 补零、md-check 新增 MD009（表格内禁反斜杠管道符）并消除 14 处。
- 2026-12-31 · **R1 S5 r2 评审**（全新会话，`docs/review/R1-spec-r2.md`）：r1 的 18 条 17 已解决 / 1 部分；新增 1 blocker（`env.py` 无参取引擎导致迁移跑到真实数据目录）、5 major（原样搬运声明与 v3 测试代码不符：`connect` 导出、`is_default` 清旧默认、`llm_profile_id` 字段、pydantic 422、201 响应字段）、6 minor；已全部修订为 **spec_version 3**（§7）。
- 2026-12-31 · **R1 S5 r1 评审**（全新会话，`docs/review/R1-spec-r1.md`）：has blocker —— 2 blocker（`on_conflict_do_update` 方言专有；`events.py` 在仓储层外写查询）、9 major、7 minor；已全部修订为 `docs/spec/R1.md` **spec_version 2**（§7 修订记录）；ARCHITECTURE §9.1 `events` 列名同步。
- 2026-12-31 · **治理：Markdown 格式守卫**（所有者要求，非 R1 周期任务，无 Coding Plan 任务号）：新增 `scripts/md-check.mjs`（12 条规则：表格列数、段落内管道符转义误用、围栏闭合、表格空行、标题层级、围栏语言、行内代码配对、相对链接、Mermaid ×4）+ `tests/md-check.test.mjs`（15 例）+ `adr.mjs` 索引渲染补空行（+1 例）；`npm run docs:check` 并串联进 `npm test`；修复仓库内 10 处真实格式问题；PROCESS §3.5 修正指引。Node 测试 4 → 20。
- 2026-12-31 · **R1 S4 门禁通过**，`docs/spec/R1.md` v1 已起草（`f849c98`）。
- 2026-12-31 · **R1 S3**：所有者在 S4 门禁前要求数据层为 PostgreSQL / MySQL 预留余地（grill G3 → 方案 B）；新建 **ADR-0010**「SQLAlchemy Core + Alembic」并取代 ADR-0005。
- 2026-12-31 · **R1 S2 grill 完成**（`docs/grill/R1.md`）：G1 `npm test` 串联 Node + pytest；G2 SQLite 文件名 `kilnmark.sqlite`。
- 2026-12-31 · 治理补齐（`5890112` → `8ada40f`）：PRD 修复；ARCHITECTURE / PROCESS / HANDOFF；AGENTS 规则 9–13；ADR-0005、0009 Accepted；M1 拆为 R1–R8。

## 测试状态

| 层 | 数量 | 基线要求 |
|---|---|---|
| pytest | 0 | M1 结束 ≥ 35（按 R1–R8 逐步累加：6 / +9 / +3 / +3 / +5 / +3 / +3 / +3） |
| `node --test` | 20 | R8 pack 移植后 ≥ 117 + 20（md-check 15 + adr 5 为治理测试，不计入 pack 基线） |
| E2E | 0 | R8 平台 E2E 通过 |

## 待决策 / 阻塞

- **R1 Spec r3 升级人工 —— 待所有者选择**（PROCESS §4.7：第 3 轮仍有 blocker）：A 按 r3 的 9 条出 Spec v4 并做 r4 复审（需同意突破「≤3 轮」上限）/ B 接受 v3 作为 Approve 基线，把 r3 的 1 blocker + 2 major 写入 Spec §6 作为 Coding Plan 必处理的已知偏差，不再复审 / C 暂停，所有者先人工阅读三份评审与 Spec v3。
- **额度约束（所有者 2026-12-31 告知）**：Agent 计划额度总量 10000，已用 8570，剩余约 1430。**在所有者做出上述选择之前，不要发起任何新的评审会话（`pi -p`）或其他大额操作**；下次会话开始时先读本文件，向所有者提出这一题（Grill 格式，选项 A/B/C），得到答复后再继续。
- r3 findings 摘要：① blocker：v3 测试导入 `app.profiles` / `app.projects`，与 Spec 的 `services/` 路径不符（需授权改 2 行导入 + 1 行 `text` 导入）；② major：守卫 ① 含 `PRAGMA` 但范围含 `connection.py`（自相矛盾）；③ major：`profile` 响应形状未定义（`has_key` 等）。
- 评审会话副作用：r3 会话期间 `docs/adr/0005` 被回退到初始版本（未提交），已 `git checkout HEAD --` 恢复；后续评审提示词需明确禁止 `git checkout / restore / stash`。
- 网络：GitHub 443 超时，`66e6ae3` 之后提交待推送。
- 已决定（2026-12-31）：ADR 文件的 YAML frontmatter 位置**保持现状**（在 `# 标题` 之后），不改成表格也不上移；本地预览器把它合并成一行属渲染器限制，GitHub 渲染正常。后续不要再提此问题。R1 方向已全部落定（ADR-0009、0010 Accepted；grill G1–G3 已澄清）。
- 提醒：M2 开工前需人工 Accept ADR-0003、0004、0006（不阻塞 M1）；M4 前需验证 SQLAlchemy 的 PyInstaller 冻结（ARCHITECTURE §15 第 1a 项）。

## 下一步

1. **下次会话第一动作**：向所有者提出「r3 升级裁决」一题（A / B / C，见上「待决策」），**不要**在此之前发起评审或写 Spec。
2. 若选 A：按 `docs/review/R1-spec-r3.md` 的 9 条修订为 Spec v4（§7 追加 r3 记录）→ 全新会话 r4 复审 → clean 后进入 S7。若选 B：在 Spec §6 追加「已知偏差」三条 → 直接进入 S7。若选 C：等待所有者指示。
3. **S7 人工 Approve**（所有者在对话中确认）→ **S8 Coding Plan**（人工确认粒度与 `files` 白名单）→ TDD。

## 相关文件

- 流程 `docs/PROCESS.md` · 计划 `docs/ROADMAP.md` · 架构 `docs/ARCHITECTURE.md` · 需求 `docs/PRD.md`
- 任务交接文件（审计痕迹）：`docs/handoff/<rid>/<task-id>.md`，模板 `docs/handoff/_template.md`；R1 起每个 task 一份
- 本周期产物：`docs/requirements/R1.md` ✓、`docs/research/R1.md` ✓、`docs/grill/R1.md` ✓、`docs/spec/R1.md`（下一步）、`docs/coding-plan/R1.md`、`docs/reports/R1.md`（待生成）
