# 任务交接 · <rid> / <task-id>

> **写后不改**的审计痕迹；仅「评审结论」一节可在 S9 Code Review 后补记。
> 复制本模板为 `docs/handoff/<rid>/<task-id>.md`（文件名 = Coding Plan 中的任务 id），在该任务 GREEN 提交后填写并与提交一起入库。规则见 `AGENTS.md` 规则 13、`docs/PROCESS.md` §6。

| 项 | 值 |
|---|---|
| 任务 | `<task-id>` — <title> |
| 周期 / 阶段 | <rid> / S8 TDD |
| Coding Plan 条目 | `docs/coding-plan/<rid>.md` → `tasks[<task-id>]` |
| 开始 / 结束 | <YYYY-MM-DD HH:MM> / <YYYY-MM-DD HH:MM> |
| 分支 / worktree | `task/<id>` / `<local_dir>/.worktrees/<id>` |
| 执行者 | <Agent / 会话标识>（仅记录；审批人另由人工门禁记录） |

## 提交

| 阶段 | commit | 说明 |
|---|---|---|
| RED | `<hash>` | 仅测试文件；`test_command` 按预期失败 |
| GREEN | `<hash>` | 最小实现；`test_command` 通过 |
| fix（如有） | `<hash>` | Code Review 修复；冻结测试、测试全绿 |

## 测试证据

- `test_command`：`<命令>`
- RED 输出摘要：<失败断言 1–3 行>
- GREEN 输出摘要：<通过数 / 用时>

## 实际变更文件

<列表。必须 ⊆ Coding Plan 该任务的 `files` 白名单；若超出，在「偏离」中说明原因与批准来源>

## 偏离 / 未解决

- 与 Spec 或 Coding Plan 的偏差、`blocking_question` 记录、遗留问题。无则写「无」。

## 解锁的下游任务

- 按 `depends_on` 解锁的任务 id。无则写「无」。

## 评审结论（S9 后补记）

| 轮次 | findings（blocker / major / minor） | 处理 |
|---|---|---|
| r1 | <数量与要点，或 clean> | <fix commit / 无需处理> |
