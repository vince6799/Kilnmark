# Kilnmark 开发流程（PROCESS）

| 项目 | 内容 |
|------|------|
| 文档 | Kilnmark 自身的开发流程：从探索到人工验收的完整环节、门禁、评审规范、计划层级、交接机制 |
| 版本 | 1.0（2026-12-31） |
| 依据 | `docs/PRD.md` §4（full-dev S0–S10）、§2（Gate 定义）、§10（可测断言）；`AGENTS.md` 硬规则 1–13 |
| 适用范围 | Kilnmark 仓库自身的开发（M1 起）。流程原型即 PRD §4 的 full-dev 流水线；M1–M3 把该流水线建成工具后，逐步从「Agent 手工执行」切换为「工具驱动」，环节与门禁不变 |
| 与 PRD 的差异 | 本流程在 PRD §4 之上加了三处，均为**我们自己开发流程的选择**，不改产品需求：① ADR 草拟后加一次 clean-agent 结构/取舍评审（§4.3）；② Coding Plan 生成后、TDD 前加一道轻量人工确认（§4.9）；③ 每个 task 结束更新交接文档（§6） |

> 阅读约定：§1 一张图看全貌；§2 三个计划层级；§3 评审与粒度规范；§4 逐阶段说明；§5 技术选型时点；§6 交接文档；§7 M1 周期拆分；§8 当前工具现状。

---

## 1. 总览

```text
explore (S0/S1) ──────────────────────────────────────────────┐
  │                                                           │
  ▼                                                           │
grill 澄清需求 (S2)                                            │
  │                                                           │
  ▼                                                           │
ADR：候选 ≥2 + 被拒理由 (S3)                                    │
  │                                                           │
  ▼                                                           │
clean-agent 审 ADR 结构与取舍诚实性 ── 有 findings ──► 修订 ──┐   │
  │                                                       │   │
  ▼ ◄─────────────────────────────────────────────────────┘   │
人工 Accept ADR (S3)                                ◄── 门禁 ──┤
  │                                                           │
  ▼                                                           │
人工「下一步决定」(S4)                              ◄── 门禁 ──┤
  │                                                           │
  ▼                                                           │
Spec：PRD / HLD / LLD (S4)                                     │
  │                                                           │
  ▼                                                           │
clean-agent Review ⇄ 修复，≤3 轮，第 3 轮仍 blocker 升级人工 (S5) │
  │                                                           │
  ▼                                                           │
人工 Approve Spec (S7)                              ◄── 门禁 ──┤
  │                                                           │
  ├─ 无意见 ──► 继续                                           │
  │                                                           │
  └─ 有意见 ──► 人工归类确认 (S6)                     ◄── 门禁 ──┤
                 ├─ spec-only      ──► 修订 Spec，回 S5        │
                 └─ adr-impacting  ──► 重开全部 ADR，回 S3 ─────┘
  │
  ▼
Coding Plan：任务依赖图 + files / test_command / allowed_commands 白名单 (S8)
  │
  ▼
人工确认 Coding Plan（粒度 / 顺序 / 并行结构）     ◄── 轻量确认（本流程新增）
  │
  ▼
TDD：逐任务 RED commit ──► GREEN commit ──► 更新 HANDOFF + 写任务交接文件 (S8)
  │
  ▼
clean-agent Code Review ⇄ 修复且保持测试全绿，≤3 轮 (S9)
  │
  ▼
开发报告 + Unresolved Issues 表 (S10)
  │
  ▼
人工最终验收（有未解决问题需显式 waive）           ◄── 门禁 ──┘
  │
  ▼
按需 push（仅人工要求时；AGENTS.md 规则 7）
```

**六个人工门禁**（与 PRD §2 一致）：ADR Accept、下一步决定、Spec Approve、归类确认、UI Approve/Reject（pack）、最终验收。**决定只能由人做出**；Agent 在所有者于对话中明确同意后可代为执行命令（AGENTS.md 规则 2）。

---

## 2. 三个计划层级

"拆分成尽可能小的任务、分阶段开发"分布在三个层级、三个时间点，不要混在一起：

| 层级 | 产物 | 发生时间 | 粒度 | 门禁 |
|---|---|---|---|---|
| ① 项目分期 | `docs/ROADMAP.md` 的里程碑（M1–M5）及其周期拆分（§7） | PRD 定稿后、任何 ADR 之前 | 里程碑 = 一组 FR + 前置 ADR；周期 = 一轮完整 S0–S10 | 人工拍板 ROADMAP |
| ② 需求内拆任务 | **Coding Plan** `docs/coding-plan/<rid>.md`：Markdown 内唯一 YAML `tasks[{id, title, prompt, depends_on, files, acceptance, test_command, allowed_commands}]` | **Spec Approve 之后、TDD 之前（S8）** | 任务 = 一次 RED→GREEN、一个 worktree、一对 commit | 轻量人工确认（§4.9） |
| ③ 任务内步骤 | Agent 的 TDD 循环 | 执行每个任务时 | Red / Green / Refactor | 机读门禁：测试先失败再通过 |

**为什么 ② 在 Spec Approve 之后**：拆任务的依据是 Spec 的 LLD；Spec 没 Approve 就拆，是在猜。**为什么 ① 在 ADR 之前**：里程碑决定哪些 ADR 必须先 Accept（ROADMAP 的「前置 ADR」列）。

---

## 3. 评审与粒度规范

### 3.1 clean-agent review（每轮全新会话，PRD §10 ⑧）

**无上下文 ≠ 无输入。** 每个 review 会话只给三类输入，不给开发过程的对话历史：

| review 类型 | 被审产物 | 必给输入 | 评审标准（findings 分 blocker / major / minor） |
|---|---|---|---|
| ADR review | `docs/adr/NNNN-*.md` | ADR 本身、PRD 相关章节、`docs/adr/README.md` | Context 是否陈述真实约束；候选 ≥2 且被拒理由成立；Consequences 的负面是否诚实；Compliance 是否可验证。**不审「决定对不对」**——那是人工 Accept 的事 |
| Spec review | `docs/spec/<rid>.md` | Spec、PRD 相关 FR、已 Accept 的 ADR、`docs/ARCHITECTURE.md` | 是否覆盖全部 FR；有无自相矛盾或与 ADR 冲突；LLD 是否可实现、可测；安全/边界要求是否落实 |
| Code review | 任务的 diff | diff、Spec、Coding Plan 中该任务条目、red/green 测试输出 | 是否符合 Spec；测试是否真覆盖 acceptance；有无越出 `files` 白名单；有无引入未批准的依赖；错误处理与脱敏 |

**输出**：`docs/review/<rid>-{adr|spec|code}-r<N>.md`，固定为 findings 表（`severity / location / finding / suggestion`）+ 一句总结（clean / has blocker）。工具建成后改为 PRD §4 的 JSON 格式。

**循环**：有 blocker → 修订 → 新会话复审；**≤3 轮**；第 3 轮仍有 blocker → 停止，升级人工（进入待决策，写入 HANDOFF）。

### 3.2 任务粒度标准（Coding Plan 的每个任务）

满足以下五条即"足够小"，**不是越小越好**——每个任务都有 worktree、commit、review 的固定开销，并行上限默认 3（PRD FR-1.5）：

1. `files` 白名单 ≤ 3–5 个文件
2. `test_command` 指向单个测试文件，几十秒内跑完
3. `acceptance` 是一条可机检的断言
4. 一个 Agent 会话不丢上下文就能做完（一个 prompt 能写清楚）
5. 依赖图**宽而浅**（可并行），不要串成一条链

**拆不动的信号**：某个任务怎么拆都别扭、或 Spec 某处写不细——不是拆分问题，是 **Spec 有问题**。正确动作是回到「人工意见 → S6 归类」（spec-only 修订 / adr-impacting 重开 ADR），而不是硬拆。

### 3.3 TDD（AGENTS.md 规则 11）

每个任务严格 Red → Green → Refactor：先写对应该任务 `acceptance` 的测试并**实际运行确认失败**，再写最小实现使其通过，最后重构；回复中展示 red 失败输出与 green 通过输出。RED 阶段只写测试并提交 red commit；GREEN 阶段冻结测试文件只写实现并提交 green commit（PRD §4 S8）。修 Code Review findings 时**冻结 red 测试文件**，修后必须重跑测试全绿（PRD §4 S9）。

### 3.4 追问技巧（Grill 的内容方法论）

规则 10 约束的是**形式**（每次一题、选择题、推荐）；本节约束**问什么、怎么跟**：

1. **含糊答复要具体化**：出现「大概」「看情况」「一般来说」时，追问一个具体例子或数字（「能举一个最近的例子吗？」「上限是多少？」），直到能写成 Spec 里的验收断言。
2. **假设要么查证、要么变成选项**：回答若建立在未验证的假设上（「应该支持 X 吧」），先自己查证（规则 9）；查不到就把假设拆成选项让所有者选。
3. **每题结束复述已澄清的事实**：用一句话写进 `docs/grill/<rid>.md`（「已澄清：…」），下一题前确认无误；这是 Spec 的直接输入，也是「答复引出新问题」的触发点。
4. **问边界，不问要不要**：不问「要不要做 X」（开放式、容易随口答「要」），问「X 的边界在哪 / 触发条件是什么 / 超出时怎么办」，并把常见边界做成选项。

R3 实现产品 GrillMe（PRD §4 S2）的 Sub-Agent 提示词时，这四条可直接复用。

### 3.5 Markdown 格式自检（`npm run docs:check`）

写完任何 Markdown 后运行 `npm run docs:check`（已串联进 `npm test`）。脚本报错时输出 `文件:行号 [规则] 说明` 与修正指引，按下表处理后重跑直到 ✓。**不提供自动修正**：可安全自动改的规则会损坏正则 / 字面内容，手工修只需几秒。规则正文见 `scripts/md-check.mjs` 头部。

| 规则 | 含义 | 修法 |
|---|---|---|
| MD001 | 表格列数与表头不一致（几乎总是代码段里有裸管道符） | 命令列表改 ` · ` 或 `、`；二选一拆两个代码段；管道符本身是内容（shell 操作符、正则）时移到表格外的小节或代码块；漏写分隔则补齐 |
| MD002 | 段落代码段内出现反斜杠管道符（转义误用，GitHub 会原样显示反斜杠） | 转义误用 → 直接改为管道符；正则等字面内容 → 行末或上一行加 `<!-- md-check:allow -->` |
| MD003 | 代码围栏未闭合 | 找到最后一个未闭合的围栏，补上配对的 `` ``` `` 或 `~~~` |
| MD004 | 表格前后缺空行（多数渲染器不识别为表格） | 表格首行前、末行后各加一个空行 |
| MD005 | 标题层级跳跃 / 重复 H1 | 按 # → ## → ### 逐级；每文件一个 # |
| MD006 | 开围栏缺语言标记 | 写成 `` ```bash `` / `` ```mermaid `` / `` ```text ``；确无语言用 `` ```text `` |
| MD007 | 行内反引号不配对 | 补上缺失的 `；需显示反引号本身用双反引号包裹 |
| MD008 | 相对链接目标不存在 | 改正路径或创建目标文件（锚点不检查） |
| MD009 | 表格单元格内出现反斜杠管道符（GitHub 能渲染，多数本地预览器会切坏表格） | 改写单元格避开管道符：命令列表用 ` · `，类型标注用 `Optional[X]`，正则 / 操作符清单移到表格外；确需保留时行末加 `<!-- md-check:allow -->` |
| MD011 | Mermaid 首行不是合法图类型 | 以 flowchart / graph / stateDiagram-v2 / sequenceDiagram / erDiagram 等开头 |
| MD012 | flowchart 节点标签含 ( ) [ ] { } 却未加引号 | 写成 `ID["标签 (x)"]` |
| MD013 | subgraph 与 end 不配对 | 每个 subgraph 补一个 end |
| MD014 | 时序图消息行缺「箭头 + 冒号」；ER 图关系行语法错误 | 示例见表后代码块 |

抑制：行末或上一行加 `<!-- md-check:allow -->`，该行跳过所有行级规则（MD003 / MD013 为块级，不可抑制）。Mermaid 检查是**常见错误类别的静态检查**，不是完整解析；渲染仍以 GitHub 预览为准。

MD014 示例（合法写法）：

```text
sequenceDiagram：  A->>B: 文本
erDiagram：        users ||--o{ sessions : has
```

---

## 4. 逐阶段说明

| 阶段 | 目的 | 输入 | 动作 | 产物 | 门禁 / 出口 |
|---|---|---|---|---|---|
| **4.1 S0/S1 explore** | 弄清问题与约束 | PRD 相关 FR / NFR、`docs/ARCHITECTURE.md`、v3 对应实现与测试 | 读代码与文档；必要时做**限时 spike**验证不确定的候选（结果记入 research） | `docs/requirements/<rid>.md`（标题 + 一段目标）、`docs/research/<rid>.md`（发现、约束、风险、v3 对照） | 无；不确定的点进入 grill |
| **4.2 S2 grill** | 澄清**需求**（不选方案） | research 中的不确定点 | 按 AGENTS.md 规则 10 提问：**每次只问一题**（多题分多轮，答复后再问下一题）、每题 ≥2 选项、优缺点、推荐；**不限定总题数**，以「事实澄清到可以动手」为结束条件，答复引出新问题就继续追问；只问真正阻塞下一步的问题，按阻塞程度排序；参考 7 维度检查是否有遗漏：goal / users / scope / acceptance / constraints / edge_cases / non_functional | `docs/grill/<rid>.md`（问答记录 + 已澄清的事实陈述） | 事实已澄清到可以动手（不设题数上限） |
| **4.3 S3 ADR** | 记录**方案选择** | grill 确认后的需求、约束 | 若本周期涉及架构性变更（AGENTS.md 规则 1 列举的八类）：`node scripts/adr.mjs new "..."` 起草 Proposed；候选 ≥2、被拒给理由；五段齐全 | `docs/adr/NNNN-*.md` | `npm run adr:check` 通过 → clean-agent ADR review（§3.1）→ findings 清零 |
| **4.4 S3 人工 Accept** | 人工做决定 | ADR + review 结论 | 所有者在对话中明确同意 → Agent 代为执行 `accept`（规则 2） | ADR status → Accepted | **门禁** |
| **4.5 S4 下一步决定** | 人工对技术方向放行 | 已 Accept 的 ADR | 所有者确认"按此方向写 Spec" | `docs/decisions/<rid>.md` 追加 `next_decision` 记录 | **门禁** |
| **4.6 S4 Spec** | 写清做什么、怎么做 | 需求 + ADR + ARCHITECTURE | 生成 PRD 增量 / HLD（模块、接口、数据）/ LLD（到文件与函数级，足以拆任务） | `docs/spec/<rid>.md`（带 `spec_version`） | 无；进入 review |
| **4.7 S5 自动 Review** | 全新会话审 Spec | §3.1 Spec review 输入 | clean-agent 出 findings；有 blocker → 修订 Spec、`spec_version+1` → 新会话复审；≤3 轮 | `docs/review/<rid>-spec-r<N>.md` | clean，或第 3 轮升级人工 |
| **4.8 S7 人工 Approve（含 S6 归类分支）** | 人工放行 Spec | Spec + 各轮 review | 所有者直接 Approve，或提出意见 → Agent 给出归类建议（`adr-impacting` / `spec-only`）+ 理由 → 人工确认归类：`spec-only` 修订 Spec 回 S5；`adr-impacting` **重开全部 ADR**（status → Proposed、清空审批时间、下游 `stale=1`）回 S3 | `spec.approved` / `adrs.reopened` + `downstream.stale` 记录 | **门禁**（Approve 或归类确认） |
| **4.9 S8 Coding Plan** | 拆成尽可能小的任务 | Spec（主要是 LLD）、§3.2 粒度标准 | 生成 YAML 任务依赖图；校验字段齐全、依赖存在、无环、`test_command` 在 `allowed_commands` 前缀内 | `docs/coding-plan/<rid>.md` | **轻量人工确认**（本流程新增）：以 Grill 形式给出任务数、粒度、并行结构、每个任务的 `files` 白名单；所有者确认后再进入 TDD |
| **4.10 S8 TDD Build** | 逐任务 Red → Green | Coding Plan 中已确认的任务 | 按 `depends_on` 调度（并行 ≤ `max_concurrency`）；每任务独立分支 `task/<id>` + worktree；RED 提交 → GREEN 提交；**每个任务结束更新 HANDOFF（§6）** | 每任务 red commit + green commit + 测试输出证据 | 全部任务 green，或 `build_failed` |
| **4.11 S9 Code Review** | 全新会话审代码 | §3.1 Code review 输入 | clean-agent 出 findings；有 blocker → 冻结 red 测试、修实现、重跑测试全绿、fix commit → 新会话复审；≤3 轮 | `docs/review/<rid>-code-r<N>.md` + fix commits | clean，或第 3 轮升级人工 |
| **4.12 S10 报告 + 人工验收** | 汇总证据，人工收尾 | 全周期产物 | 生成报告：概览、ADR 表、Spec Review 轮次、任务与 red/green 提交、Code Review、测试结果、**Unresolved Issues 表** | `docs/reports/<rid>.md` | **门禁**：所有者验收；有未解决问题需显式 waive |
| **4.13 提交与推送** | 入库 | — | 提交随各阶段发生（ADR、Spec、plan、red/green、fix、report 各自提交）；作者 `vince6799`（规则 7）；**不自动 push**，仅人工要求时推送 | — | — |

---

## 5. 技术选型的时点

**原则一：先有约束，再选技术。** explore + grill 产出的 NFR（部署形态、依赖约束、安全基线、团队技能）是选型的输入；先选技术再找需求会把不匹配的约束硬塞进去。（Kilnmark 自身的例子：ADR-0005 拒绝 SQLAlchemy/Alembic，理由是"零依赖、单机"——这是 PRD §1.4 与 NFR-1 先定下的约束。）

**原则二：选型分两层，时点不同。**

| 层 | 内容 | 时点 | 形式 |
|---|---|---|---|
| 基础选型 | 语言、框架、数据库、构建/打包、前端栈 | 新项目的**第一批 ADR**，第一个 Spec 之前 | ADR（候选 ≥2、被拒理由）+ 写进 PRD NFR |
| 局部选型 | 某个算法、库、组件的实现方式 | 各需求自己的 S3 | 同上；可用 `adr-impacting` 归类重开 |

**原则三：不确定的候选在 explore 阶段做限时 spike**（S1 调研产出），用结果喂 ADR；决定本身仍以 ADR 记录。

**两个人工触点**：S3 Accept ADR（记录"选了什么、为什么、拒绝了什么"）→ S4 下一步决定（PRD 原文"人工确认技术选型/方案"，人工对这个方向放行后才能写 Spec）。

Kilnmark 的基础选型已完成（NFR-1 + ADR-0005/0006/0007），M1 不再选型。

---

## 6. 交接文档（HANDOFF）

**目的**：任何会话退出后，下一个会话读一个文件就能从正确的位置继续，不靠记忆；同时每个任务留下写后不改的审计痕迹。

两份文件，分工不同：

| 文件 | 性质 | 写什么 | 何时写 | 何时读 |
|---|---|---|---|---|
| `docs/HANDOFF.md` | **滚动恢复点**（随时覆盖） | 现在在哪、下一步第一动作、待决策、测试状态；链接到最近一份任务交接文件 | 每个 task 结束、阶段切换、中断 / 阻塞 / 待决策出现时 | 每次会话开始先读 |
| `docs/handoff/<rid>/<task-id>.md` | **任务审计痕迹**（写后不改，仅「评审结论」可在 S9 后补记） | 任务 id / 标题 / 时间 / 分支与 worktree / RED 与 GREEN 提交哈希 / `test_command` 与输出摘要 / 实际变更文件（须 ⊆ `files` 白名单）/ 与 Spec 或 Plan 的偏离 / 解锁的下游任务 / Code Review 结论 | 该 task GREEN 提交后，与提交一起入库 | 审计时；接手下游任务前读上游的「偏离」 |

**任务交接文件模板**：`docs/handoff/_template.md`；文件名 = Coding Plan 中的任务 id（如 `docs/handoff/R1/T01.md`）。

**两文件的分工**：滚动文件只写恢复点，不重复流水账；任务级事实（哈希、输出、偏离）全部进任务交接文件，不进滚动文件。

---

## 7. M1 周期拆分

M1 范围大（FR-1～FR-8、FR-15 别名、CLI、Web、pack），按 v3 已验证的里程碑边界切成 **8 个需求周期**，每个周期独立走完整 S0–S10；边界与 v3 测试文件一一对应，测试基线天然对齐 ROADMAP 的 pytest ≥ 35。详见 `docs/ROADMAP.md`「M1 周期拆分」。

---

## 8. 当前工具现状

| 环节 | 现在（M1 开发期） | 工具建成后（M1–M3） |
|---|---|---|
| ADR 起草 / 校验 / 接受 | `scripts/adr.mjs`（已有） | 同 |
| 需求 / 调研 / grill / Spec / review / plan / report | Agent 手工执行，产物按 PRD §4 路径落盘（`docs/requirements·research·grill·spec·review·coding-plan·reports/`） | R3（S0–S3）、R4（S4–S7）、R5（S8–S10）逐步接管 |
| TDD 证据 | 回复中展示 red/green 输出；commit message 记录 | `task_runs.red_tests / green_tests` 机读证据 |
| 人工门禁 | 对话中明确同意 → Agent 代为执行 | 平台 UI / CLI 门禁（校验会话用户） |
| HANDOFF | `docs/HANDOFF.md`（滚动恢复点）+ `docs/handoff/<rid>/<task-id>.md`（任务审计痕迹）手工维护 | 平台事件流 + 工作台「我的待办」接管恢复点；任务交接文件由 `task_runs` 机读证据自动生成 |
