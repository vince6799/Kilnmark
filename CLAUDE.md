# CLAUDE.md — Kilnmark（内容与 AGENTS.md 保持一致）

> 适用于所有 Agent（Claude Code / Codex / Pi / Cursor 等）。规则权威定义：`docs/adr/README.md`；需求：`docs/PRD.md`；里程碑：`docs/ROADMAP.md`。

## 硬规则

1. **ADR 先行**：架构性变更（数据模型、状态机、门禁与边界、安全模型、技术栈、打包部署、CLI/Skill 契约、CI）必须先在 `docs/adr/` 创建 Proposed ADR（`node scripts/adr.mjs new "..."`），由人工 `accept` 后才能实现。
2. **不得自评 Accepted，但可代为执行**：Agent 不得自行决定任何 ADR 的 Accept / Reject / Deprecate / Supersede。只有当所有者在**当前对话中明确表示同意**某条具体 ADR 后，Agent 才可代为执行 `KILNMARK_HUMAN_CONFIRM=yes node scripts/adr.mjs accept NNNN --by "vince6799"`，并在提交信息中注明「所有者于 <日期> 在会话中同意」。`--by` 必须是所有者姓名，不得用 Agent 名；所有者未明确点头的 ADR 一律保持 Proposed。
3. **人工门禁不可替代**：门禁的**决定**只能由人做出——ADR Accept、Spec Approve、归类确认、UI Approve/Reject、最终验收均如此。Agent 可以代为敲命令（规则 2），但不能代替决定、不能替所有者选择接受哪条；`deciders`/`by` 不得是 Agent 名。
4. **需求来源**：只实现 `docs/PRD.md` 中有编号的需求（FR-x / NFR-x）；新增需求先改 PRD（§9 之后章节为受保护内容，需附 ADR 或 `--adr-not-needed`）。
5. **测试基线**：每个里程碑的测试数量不得低于上一里程碑（pytest / `node --test` / E2E）；提交前 `npm run adr:check && npm test` 必须通过。
6. **技术栈**：后端 Python 3.12 + FastAPI + SQLite；前端 React + Vite；Node 侧零运行时依赖。
7. **Git**：提交作者 `vince6799 <vince6799@users.noreply.github.com>`；不自动 push/pull 到远端（除非用户要求）；远端只允许 `origin`。
8. **回复语言**：中文；文件路径写清楚；改动前先读相关 ADR 与 PRD 章节。写完含表格的 Markdown 后必须复查格式：每个表格用脚本核对列数一致；**单元格内不要出现 `|`**（命令列表用 ` · ` 或 `、` 分隔，二选一用两个代码段）；只有当管道符本身就是内容（如 shell 操作符 `|`、`||`）时才用 `\|` 转义，并在 GitHub 预览确认；代码段外的 `\|` 是 bug（段落里直接写 `|`）。写完运行 `npm run docs:check`，报错时按脚本输出的「修正指引」处理（全规则见 `docs/PROCESS.md` §3.5）。 <!-- md-check:allow -->
9. **不瞎猜，不确定即 Grill**：探索、设计、实现过程中遇到任何不确定——需求含义、方案取舍、边界与默认值、与现有代码 / ADR / 测试的冲突、PRD 未覆盖的事项——**不得靠猜测或推测自行决定，也不得「先做了再改」**；必须停下来，按规则 10 的格式向人工提问（Grill，即 PRD §2 GrillMe 在 Agent ↔ 人工之间的用法），得到答复后才能继续。能从代码、PRD、ADR、测试中查证的事实先自己查证，不要把可查证的事拿来问。
10. **Grill 问题格式**：**每次只问一个问题**——多个问题拆成多轮，上一题得到答复后再问下一题，不要一次抛出（所有者一次只关注一题）。**不限定总问题数**：结束条件是「事实已澄清、可以动手」，不是问满某个数量；答复引出新问题时继续追问。反过来，能自己查证的不问（规则 9），一个都不多问。问题按「最阻塞下一步」优先排序。每个问题都是选择题，给出 **≥ 2 个可选方案**（不提开放式问题）；每个方案写明做法、理由、优点、缺点 / 风险；**明确标出推荐方案及推荐原因**（推荐不等于决定，仍由人工选）。模板见下方「Grill 模板」，追问技巧见 `docs/PROCESS.md` §3.4。
11. **TDD**：所有实现遵循 Red → Green → Refactor：先写对应该 FR 的测试（pytest / `node --test` / E2E，按所在层选择）并**实际运行确认它失败**（Red），再写最小实现使其通过（Green），最后重构；回复中要展示 Red 的失败输出与 Green 的通过输出作为证据。禁止先写实现再补测试；没有 Red 证据的代码不得提交；测试数量按规则 5 只增不减。
12. **开发流程**：按 `docs/PROCESS.md` 执行——explore → grill → ADR（含 clean-agent 评审）→ 人工 Accept → 下一步决定 → Spec → clean-agent Review ⇄ 修复（≤3 轮）→ 人工 Approve（有意见走归类）→ Coding Plan → **人工确认 Coding Plan** → TDD → clean-agent Code Review ⇄ 修复（≤3 轮）→ 报告 → 人工验收。每个需求周期的产物落盘到 PRD §4 规定的 `docs/` 路径；评审必须用**全新会话**（只给产物与评审标准，不给过程对话）；技术选型只在 S3 ADR 做，不提前到 explore 之前。
13. **交接文档（两份）**：① **滚动恢复点** `docs/HANDOFF.md`（当前位置 / 已完成 / 测试状态 / 待决策 / 下一步第一动作 / 相关文件）——每个 task 结束、每个阶段切换、任何中断 / 阻塞 / 待决策出现时必须更新并与提交一起入库；每次会话开始**先读**它，从「下一步」继续，不凭记忆续做。② **任务审计痕迹** `docs/handoff/<rid>/<task-id>.md`（模板 `docs/handoff/_template.md`：RED / GREEN 提交哈希、`test_command` 与输出摘要、实际变更文件须 ⊆ `files` 白名单、偏离、解锁的下游任务、评审结论）——每个 task GREEN 提交后必须写入并与提交一起入库，**写后不改**（仅评审结论可在 S9 后补记）。

## Grill 模板

```markdown
### Grill 第 <n> 轮：<问题一句话>

| 方案 | 做法 | 理由 | 优点 | 缺点 / 风险 |
|------|------|------|------|-------------|
| A（推荐） | … | … | … | … |
| B | … | … | … | … |
| C | … | … | … | … |

**推荐 A**，原因：…。
请回复选项字母（可补充说明）。后续若还有需要澄清的事实，会继续逐题追问；没有则进入下一步。
```

## 本地校验

```bash
npm run adr:check     # ADR 编号/章节/状态/索引/受保护路径
npm run docs:check    # Markdown 渲染格式（表格/围栏/标题/链接/Mermaid）
npm test              # docs:check + node --test（R1 起再串联 pytest）
```
