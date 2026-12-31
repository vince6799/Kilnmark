# CLAUDE.md — Kilnmark（内容与 AGENTS.md 保持一致）

> 适用于所有 Agent（Claude Code / Codex / Pi / Cursor 等）。规则权威定义：`docs/adr/README.md`；需求：`docs/PRD.md`；里程碑：`docs/ROADMAP.md`。

## 硬规则

1. **ADR 先行**：架构性变更（数据模型、状态机、门禁与边界、安全模型、技术栈、打包部署、CLI/Skill 契约、CI）必须先在 `docs/adr/` 创建 Proposed ADR（`node scripts/adr.mjs new "..."`），由人工 `accept` 后才能实现。
2. **不得自评 Accepted**：永远不要执行 `node scripts/adr.mjs accept|reject|deprecate|supersede`；把命令打印给人工执行。不要设置 `KILNMARK_HUMAN_CONFIRM=yes`。
3. **人工门禁不可替代**：ADR Accept、Spec Approve、归类确认、UI Approve/Reject、最终验收只能由人完成；`deciders`/`by` 不得是 Agent 名。
4. **需求来源**：只实现 `docs/PRD.md` 中有编号的需求（FR-x / NFR-x）；新增需求先改 PRD（§9 之后章节为受保护内容，需附 ADR 或 `--adr-not-needed`）。
5. **测试基线**：每个里程碑的测试数量不得低于上一里程碑（pytest / `node --test` / E2E）；提交前 `npm run adr:check && npm test` 必须通过。
6. **技术栈**：后端 Python 3.12 + FastAPI + SQLite；前端 React + Vite；Node 侧零运行时依赖。
7. **Git**：提交作者 `vince6799 <vince6799@users.noreply.github.com>`；不自动 push/pull 到远端（除非用户要求）；远端只允许 `origin`。
8. **回复语言**：中文；文件路径写清楚；改动前先读相关 ADR 与 PRD 章节。

## 本地校验

```bash
npm run adr:check     # ADR 编号/章节/状态/索引/受保护路径
npm test              # node --test
```
