# Kilnmark 系统架构（HLD）

| 项目 | 内容 |
|------|------|
| 文档 | Kilnmark 高层架构设计（High-Level Design） |
| 版本 | 1.0-draft（2026-12-31），对应 `docs/PRD.md` 4.0-draft |
| 依据 | `docs/PRD.md`（FR-1～FR-16、NFR-1～NFR-6）、`docs/adr/0001`～`0010` |
| 状态 | **综合文档，不引入新决策**：每一处设计都回溯到 PRD 编号或 ADR；标注 `[ADR-xxxx Proposed]` 的部分在该 ADR 被 Accept 前可能调整；PRD 与 ADR 均未覆盖的事项集中列在 §15，需先走 ADR 流程 |
| 关系 | PRD 回答「做什么」，ADR 回答「为什么这样选」，本文回答「系统如何组成、边界在哪、各部分如何协作」；里程碑落地顺序见 `docs/ROADMAP.md` |

> 阅读约定：§2–§4 是结构与部署视图；§5–§8 是平台内核的模块、鉴权链路、Agent 运行时与流水线；§9–§10 是数据与安全；§11–§12 是前端、桌面端与 `ui-flow pack` 集成；§13–§15 是技术栈、里程碑映射与未决事项。图中节点标注的 FR/NFR/ADR 即为其需求与决策来源。

---

## 1. 架构目标与约束

### 1.1 架构驱动力（来自 PRD §1.3 核心价值）

| 驱动力 | 对架构的要求 | 来源 |
|--------|-------------|------|
| 流程可控 | 流水线阶段、产物与门禁显式建模为状态机；Review 循环有轮次上限并升级人工 | §4、FR-13 |
| 人工不可绕过 | 审批人身份只能来自会话，服务层与 HTTP 层双重校验；API Token 默认无 `gate:*`；Agent 环境不含任何凭证 | FR-9.6、FR-10.4、ADR-0003、NFR-2 |
| 边界清晰 | Sub-Agent 只能经沙箱工具访问白名单文件与命令；git 操作只由调度器执行；pack 审批经平台代理 | FR-2.3、FR-2.4、FR-2.6、FR-12 |
| 可审计 | 所有状态变化、Agent 调用、审批写入 `events` 并带 `actor_user_id`；开发报告汇总全链路证据 | NFR-4、FR-16 |
| 内网/单机可部署 | 无外部服务依赖（无 Redis、无独立 DB）；一个 Python 进程 + 一份 SQLite 即可运行 | NFR-1、ADR-0010、ADR-0006 |

### 1.2 硬约束

- **技术栈**（NFR-1）：后端 Python 3.12 + FastAPI + SQLite（WAL）；前端 React 18 + Vite 5；Node `scripts/` 零运行时依赖。
- **安全基线**（NFR-2）：默认仅监听 `127.0.0.1`；写操作需 CSRF + 同源 Origin；密钥只存服务端受控文件；Agent 环境不含任何密钥。
- **测试基线**（AGENTS.md 规则 5、NFR-5）：每个里程碑的 pytest / `node --test` / E2E 数量不得低于上一里程碑；本架构中每个模块都应有对应的测试层（§13.3）。
- **移植约束**（ADR-0009）：按 FR 分阶段、测试先行；`ui-flow pack` 按协议原样移植，旧测试保持通过。

### 1.3 非目标（PRD §1.4）

公网 SaaS、多节点横向扩展、SSO/OAuth 企业登录、通用聊天式编码助手。架构上**不**为这些预留实现，只在数据访问层（ADR-0010）与认证模块（ADR-0003 预留扩展点）保持可替换。

---

## 2. 系统上下文（C4 · L1）

```mermaid
flowchart LR
  subgraph Actors["参与者"]
    DEV["个人开发者 / developer"]
    GK["审批人 gatekeeper"]
    ADM["管理员 admin"]
    MM["模型管理员 model-manager"]
    CI["CI / 脚本（API Token）"]
  end
  KM["Kilnmark 平台"]
  LLM["OpenAI 兼容 LLM API"]
  REPO["目标 git 仓库（local_dir）"]
  GH["GitHub remote origin"]
  PACK["ui-flow pack 运行时（业务仓库内）"]
  KC["OS Keychain（桌面端）"]

  DEV --> KM
  GK --> KM
  ADM --> KM
  MM --> KM
  CI -->|"Bearer API Token，无 gate:*"| KM
  KM -->|"chat/completions · models"| LLM
  KM -->|"读写 docs/ 产物 · worktree · 本地 commit"| REPO
  REPO -.->|"仅设置 origin，不自动 fetch/push"| GH
  KM -->|"代理审批（注入登录用户为 by）"| PACK
  KC --- KM
```

| 参与者 / 外部系统 | 与平台的交互 | 权限边界 |
|---|---|---|
| 个人开发者 | 一台机器上同时是 `admin` + `developer` + `gatekeeper`；本机模式一键启动 | 全部（本机即管理员） |
| 审批人 `gatekeeper` | 只读 + 全部 `gate:*`；在审批中心/工作台处理待办 | 无 `project:create`、`task:run` |
| 管理员 `admin` | 用户与角色、平台设置、审计日志 | 全部权限码 |
| 模型管理员 `model-manager` | LLM Profile 与 Secrets | 仅 `llm:profile:manage`、`secret:manage` |
| CI / 脚本 | 用 API Token 建需求、跑任务、读事件 | 作用域由令牌决定；**永远没有 `gate:*`**（ADR-0003） |
| OpenAI 兼容 LLM API | 平台内核以 `base_url / model / api_key` 调用；Agent 运行时与流水线 Sub-Agent 都经同一 LLM 客户端 | API Key 不进入 Agent 环境 |
| 目标 git 仓库 | 项目根 = 工作根 = git 根 = 沙箱边界；文档产物写入其 `docs/`；每 Task 一个 worktree | Agent 无 git 工具；只有调度器执行 git |
| `ui-flow pack` 运行时 | 业务仓库内的 Node 进程（`ui-flow serve`）；平台后端代理其写操作 | 需 `gate:ui:decide`；`by` 由平台注入 |

---

## 3. 容器视图（C4 · L2）

```mermaid
flowchart TB
  subgraph Clients["客户端"]
    WEB["Web 前端 SPA<br/>React 18 + Vite 5"]
    CLI["CLI kilnmark<br/>（code-agent 过渡别名）"]
    TAURI["桌面客户端<br/>Tauri v2 壳 + runtime 适配层"]
  end

  subgraph Kernel["平台内核（Python 3.12 + FastAPI）"]
    API["HTTP 路由 + 依赖注入<br/>auth · require_perm · csrf · origin"]
    SVC["服务层<br/>人工门禁二次校验"]
    RT["Agent 运行时<br/>agent loop · sandbox · gitops · scheduler"]
    WORKER["后台作业 worker<br/>进程内线程池"]
    EVENTS["事件流 + SSE"]
    STATIC["静态托管 frontend/dist"]
  end

  subgraph Data["数据"]
    DB[("SQLite WAL<br/>~/.kilnmark/kilnmark.sqlite")]
    SEC["secrets.json<br/>600 · 静态加密"]
  end

  subgraph Target["目标仓库 / 业务仓库（文件系统）"]
    DOCS["docs/<br/>requirements · research · grill · adr · spec<br/>coding-plan · review · reports"]
    WT[".worktrees/<task_id>"]
    PACK["ui-flow pack 运行时<br/>Node scripts · skills · specs · serve 门户"]
  end

  LLM["OpenAI 兼容 LLM API"]
  SIDE["PyInstaller sidecar<br/>（= 平台内核，桌面本机模式）"]

  WEB -->|"Cookie + X-CSRF-Token"| API
  WEB -->|"SSE"| EVENTS
  CLI -->|"Bearer / API Token"| API
  TAURI -->|"Bearer（client_type=desktop）"| API
  TAURI -->|"拉起 / 健康轮询 / 回收"| SIDE
  API --> SVC
  SVC --> RT
  SVC --> WORKER
  WORKER --> RT
  RT -->|"tools / tool_calls"| LLM
  RT -->|"读写（白名单内）"| DOCS
  RT -->|"分支 task/<id> · 本地 commit"| WT
  SVC --> DB
  RT --> DB
  SVC --> SEC
  SVC --> EVENTS
  RT --> EVENTS
  STATIC --- WEB
  API --> STATIC
  SVC -->|"代理审批 gate:ui:decide"| PACK
  WEB -->|"嵌入 / 新标签审阅台"| PACK
```

### 3.1 容器职责

| 容器 | 职责 | 技术 | 对应需求 |
|---|---|---|---|
| Web 前端 SPA | 工作台、项目详情四视图、审批中心、个人设置、系统管理四页；权限驱动显隐；SSE 日志；嵌入 pack 审阅台 | React 18 + Vite 5，构建产物由内核托管 | FR-11、FR-12、§5 |
| CLI `kilnmark` | 与 Web 能力对等；`--json` 机读；人工动作强制 `--by --confirm human-reviewed` | Python `argparse`（经 Node 包装器转发，`code-agent` 别名） | §6、FR-15 |
| 桌面客户端 | 复用同一份 `frontend/dist`；runtime 适配层选择 API 地址与会话存储；托盘与通知 | Tauri v2 | FR-14、ADR-0007 |
| 平台内核 | 全部业务逻辑：认证、RBAC、项目/设置、Agent 运行时、full-dev 流水线、后台作业、事件、pack 代理、静态托管 | Python 3.12 + FastAPI | FR-1～FR-13、FR-16 |
| 后台作业 worker | 执行 `build/start`、`code-review`、`code-review/fix`、`tasks/:id/run` 等长任务 | 进程内线程池，大小 = `max_concurrency` | FR-13、ADR-0006 |
| SQLite（R1 默认引擎；PostgreSQL / MySQL 由 SQLAlchemy 原生支持，按需接入） | 全部结构化状态；WAL；Alembic 版本化迁移 | SQLAlchemy Core + Alembic | ADR-0010、FR-16 |
| `secrets.json` | LLM API Key 集中存储；只写不读；静态加密 | 标准库 + 可选 `cryptography` | FR-1.4、ADR-0008 |
| `ui-flow pack` 运行时 | 6 个 Skill、门禁状态机、组件隔离底座、CI 护栏、`ui-flow serve` 门户；**独立 Node 进程，运行在业务仓库内** | Node ≥ 20，零运行时依赖 | §7、ADR-0009 |
| PyInstaller sidecar | 桌面本机模式下随包携带的后端；随机端口、token 经环境变量注入 | PyInstaller | FR-14.2、ADR-0007 |

### 3.2 进程与端口边界

| 进程 | 监听 | 凭证 | 说明 |
|---|---|---|---|
| 平台内核（服务端/本机） | `127.0.0.1:<port>`（默认 8000，`--host` 显式放开） | 一次性 token（M1）→ 账号密码会话（M2 起） | 唯一持有 `secrets.json` 与 SQLite 的进程 |
| `ui-flow serve`（业务仓库） | `127.0.0.1:4173` | 自身一次性 token + CSRF | 与平台内核**不共享**凭证；平台代理时使用 pack 自己的 token（由项目配置提供） |
| sidecar（桌面） | `127.0.0.1:<随机端口>` | 一次性 token 经环境变量注入 | Tauri 壳拉起、轮询 `/api/health`、退出回收 |
| Web 浏览器 | — | Cookie（Web）| 只与平台内核通信；pack 审阅台经 iframe/新标签直连 `ui-flow serve` |

---

## 4. 部署模式

```mermaid
flowchart LR
  subgraph M_A["模式 A · 本机单进程（个人开发者）"]
    A1["浏览器"] --> A2["kilnmark serve<br/>内核 + 静态托管"]
    A2 --> A3[("~/.kilnmark")]
  end
  subgraph M_B["模式 B · 内网服务端（团队）"]
    B1["成员浏览器 ×N"] --> B2["kilnmark serve --host 0.0.0.0<br/>（内网）"]
    B2 --> B3[("~/.kilnmark（服务端）")]
  end
  subgraph M_C["模式 C · 桌面本机模式"]
    C1["Tauri 壳"] --> C2["sidecar 内核"]
    C2 --> C3[("~/.kilnmark")]
    C1 -.-> C4["OS Keychain"]
  end
  subgraph M_D["模式 D · 桌面远程模式"]
    D1["Tauri 壳"] -->|"内网地址 + 账号密码"| D2["模式 B 的服务端"]
  end
```

| 模式 | 组成 | 会话方式 | 数据目录 | 适用 |
|---|---|---|---|---|
| A 本机单进程 | 一个 `kilnmark serve` 进程托管 API + SPA | Web Cookie + CSRF | `~/.kilnmark`（`KILNMARK_DATA_DIR` 覆盖） | 个人开发者 |
| B 内网服务端 | 同 A，`--host` 放开到内网；多用户 | Web Cookie + CSRF；CLI/CI 用 Bearer / API Token | 服务端 `~/.kilnmark` | 研发团队 |
| C 桌面本机 | Tauri 壳 + PyInstaller sidecar；壳拉起 sidecar，退出回收 | Bearer，`client_type=desktop`，30 天滑动续期；会话存 OS Keychain | 本机 `~/.kilnmark` | 不愿用命令行的个人用户 |
| D 桌面远程 | Tauri 壳仅作客户端，连接模式 B | 同 C | 服务端 | 团队成员桌面端 |

**共同点**：四种模式下平台内核是同一份代码、同一套 SQLite schema；差异只在监听地址、会话载体（Cookie / Bearer / Keychain）与是否随包携带 sidecar。`ui-flow pack` 在四种模式下都是业务仓库内的独立 Node 运行时，不随平台部署。

---

## 5. 平台内核模块划分

### 5.1 分层

```mermaid
flowchart TB
  subgraph L1["接入层 backend/app/api/"]
    R1["routers/<br/>projects · settings · requirements · tasks · jobs<br/>users · roles · tokens · events · pack"]
    R2["dependencies/<br/>current_user · require_perm · csrf · origin · client_type"]
  end
  subgraph L2["服务层 backend/app/services/"]
    S1["auth · rbac"]
    S2["projects · settings · llm_profiles · secrets"]
    S3["full_dev（S0–S7）"]
    S4["build（S8–S10：coding plan · tdd · code_review · report）"]
    S5["jobs"]
    S6["pack_proxy"]
  end
  subgraph L3["Agent 运行时 backend/app/agent/"]
    A1["llm client"]
    A2["agent loop（7 工具 + blocking_question）"]
    A3["sandbox（files · shell · env）"]
    A4["gitops（worktree · commit · 锁）"]
    A5["task scheduler（依赖图 · 并发 · 恢复）"]
  end
  subgraph L4["仓储层 backend/app/db/"]
    D1["repositories/<br/>按聚合分文件"]
    D2["alembic/versions/<br/>Alembic 版本化迁移"]
  end
  subgraph X["横切"]
    X1["events（审计事件流）"]
    X2["errors（统一错误码 [CODE] message）"]
  end
  DB[("SQLite WAL")]

  R1 --> R2 --> L2
  L2 --> L3
  L2 --> L4
  L3 --> L4
  L2 --> X1
  L3 --> X1
  L4 --> DB
  L2 --> X2
```

**分层规则**

1. 接入层只做协议转换、鉴权依赖注入与错误映射，**不含业务规则**。
2. 服务层是业务规则的唯一入口；所有人工门禁在服务层**再次**校验（即便调用方绕过了 HTTP 层）——这是 FR-10.4「双重校验」与 NFR-2 的落地方式。
3. Agent 运行时被服务层与 worker 调用；Agent 本身只能通过沙箱工具触碰文件系统与 shell，**不持有** DB 连接之外的任何凭证。
4. 仓储层是唯一写查询的地方（ADR-0010），按聚合分文件（`users.py`、`projects.py`、`requirements.py`、`tasks.py`、`jobs.py`、`events.py` …），只用 SQLAlchemy 表达式，为日后接入 PostgreSQL / MySQL 留出边界。
5. `events` 是横切能力：服务层与运行时在每次状态变化时追加事件，SSE 从 `events` 表尾随读取。

### 5.2 模块清单

| 模块 | 职责 | 关键接口（API / 服务函数） | 依赖 | 需求 / 决策 |
|---|---|---|---|---|
| **auth** | root 引导、登录/登出、会话（Cookie / Bearer）、锁定、API Token（作用域、哈希、撤销） | `POST /api/auth/login·logout`、`GET /api/session`、`/api/tokens` | users、sessions、api_tokens 表 | FR-9、`[ADR-0003 Proposed]` |
| **rbac** | 权限码常量、内置角色、`user_roles` 作用域分配、`require_perm(code, scope)` | `GET/POST /api/users`、`/api/roles`、`/api/users/:id/roles` | role_permissions、user_roles | FR-10、`[ADR-0004 Proposed]` |
| **projects · settings · llm_profiles** | 项目 CRUD 与检查、`origin` 远端、平台设置、LLM Profile 与连通性 | `/api/projects`、`/api/settings`、`/api/settings/llm-profiles` | gitops（检查）、llm client（连通） | FR-1 |
| **secrets** | API Key 写入/替换/删除；只返回「已设置/未设置」；静态加密 | `POST/DELETE /api/secrets/:profile_id` | `KILNMARK_MASTER_KEY` / Keychain | FR-1.4、`[ADR-0008 Proposed]` |
| **full_dev** | S0–S7：需求、调研、Grill、ADR 三域与 Accept、下一步决定、Spec 生成/自动 Review/修复、人工意见归类、Spec Approve | `/api/requirements/*`、`/spec/*`、`/adr/*`、`/grill/*` | agent runtime、events、目标仓库 `docs/` | §4 S0–S7、FR-9.6 |
| **build** | S8–S10：Coding Plan 解析校验、TDD Build、Code Review↔修复、开发报告、人工验收 | `/build/plan·start`、`/code-review·fix`、`/report`、`/accept` | scheduler、jobs、full_dev | §4 S8–S10 |
| **jobs** | 长任务 `202 + job_id`；worker 线程池；`running → interrupted` 恢复；重试 | `GET /api/jobs/:id`、`/api/jobs/:id/stream`、`/retry` | jobs 表、线程池 | FR-13、`[ADR-0006 Proposed]` |
| **agent runtime** | 见 §7 | `run_agent_loop(task)`、`Sandbox`、`GitOps`、`TaskScheduler` | llm client、目标仓库 | FR-2 |
| **events · SSE** | 事件追加、按 project/requirement/since 查询、SSE 尾随 | `GET /api/projects/:id/events`、`.../events/stream` | events 表 | NFR-4、§5 |
| **pack_proxy** | 校验 `gate:ui:decide` 后调用业务仓库 `ui-flow serve` API，注入登录用户为 `by`；透传只读 | `POST /api/projects/:id/pack/:feature/approve·reject·adr-accept` | pack 门户（HTTP） | FR-12、ADR-0004 |
| **static** | 托管 `frontend/dist`，SPA 回落；`/api/*` 未匹配返回 JSON 404 | `GET /`、`GET /{path}` | — | §5 |

### 5.3 目录结构（M1 起逐步建立）

```text
Kilnmark/
├── backend/
│   ├── pyproject.toml              # console_scripts: kilnmark, code-agent
│   ├── alembic.ini                # Alembic 配置（ADR-0010）
│   ├── alembic/                   # env.py + versions/ 迁移脚本（只用 op.* + 通用类型）
│   └── app/
│       ├── main.py                 # FastAPI 工厂、生命周期（alembic upgrade head、root 引导、恢复 interrupted）
│       ├── api/                    # 接入层
│       │   ├── routers/
│       │   └── dependencies.py     # current_user / require_perm / csrf / origin / client_type
│       ├── services/               # 服务层（人工门禁二次校验在此）
│       ├── agent/                  # llm.py · sandbox.py · gitops.py · loop.py · scheduler.py
│       ├── db/
│       │   ├── connection.py       # engine / URL、SQLite WAL + busy_timeout（唯一允许 PRAGMA 之处）
│       │   ├── metadata.py         # Table 元数据（与 Alembic 迁移保持一致）
│       │   └── repositories/       # 按聚合分文件，只用 SQLAlchemy 表达式
│       ├── events.py
│       ├── errors.py
│       └── cli.py                  # kilnmark（argparse；code-agent 为别名入口）
├── frontend/                       # React 18 + Vite 5（独立 package.json）
├── desktop/                        # Tauri v2 壳 + runtime 适配层（M4）
├── scripts/                        # adr.mjs（仓库治理）+ 自 ui-flow 原样移植的 pack 脚本
├── skills/  specs/  packages/  design/  web/   # ui-flow pack，原样移植
├── tests/                          # node --test（含平台 E2E）
└── docs/                           # PRD · ARCHITECTURE · ROADMAP · adr/
```

> 与 v3 `backend/app/*.py` 平铺结构的差别：v3 的 `agent.py / sandbox.py / gitops.py / tasks.py` 收进 `agent/`，`full_dev.py / build.py` 收进 `services/`，`db.py` 拆成 `db/connection + migrations + repositories`。这是 ADR-0010「数据访问集中 + SQLAlchemy Core」与 ADR-0009「在新架构约束下重构」的直接要求，不是新决策。

---

## 6. 鉴权与请求处理链路

### 6.1 三种客户端凭证

| 客户端 | 凭证载体 | CSRF | 有效期 | 来源 |
|---|---|---|---|---|
| Web 浏览器 | `HttpOnly; SameSite=Strict` Cookie | `X-CSRF-Token`（来自 `GET /api/session`）+ 同源 Origin | 12 小时 | FR-9.2、ADR-0003 |
| 桌面 / CLI（交互） | `Authorization: Bearer <session_token>` | 不需要（非浏览器，无跨站风险） | 30 天滑动续期 | FR-9.2、ADR-0003 |
| CI / 脚本 | `Authorization: Bearer <api_token>` | 不需要 | 直到撤销；**无 `gate:*` 作用域** | FR-9.5、ADR-0003 |

### 6.2 一次人工门禁请求的完整链路（以 ADR Accept 为例）

```mermaid
sequenceDiagram
  participant U as 审批人（浏览器）
  participant W as Web SPA
  participant H as 接入层路由
  participant D as require_perm 依赖
  participant S as full_dev 服务
  participant R as db 仓储
  participant E as events

  U->>W: 填写姓名 + 勾选「我已人工审阅」
  W->>H: POST /api/requirements/:rid/adrs/:id/accept<br/>Cookie + X-CSRF-Token + {by, confirm}
  H->>H: 同源 Origin 校验（桌面会话放行 tauri://localhost）
  H->>D: require_perm(gate:adr:accept, scope=project)
  D->>D: 解析会话 → user_id → user_roles（global/project）→ 权限码
  D-->>H: 当前用户（含 display_name）
  H->>S: accept_adr(rid, adr_id, by, confirm, actor=user_id)
  S->>S: 服务层二次校验：confirm == "human-reviewed"<br/>by == 会话用户姓名（否则 403）<br/>by ∉ AGENT_NAMES 黑名单
  S->>R: UPDATE adrs SET status=accepted, accepted_at, deciders
  S->>R: 若全部 accepted → requirements.stage = adr_approved
  S->>E: INSERT events(adr.accepted, actor_user_id)
  S->>S: 改写目标仓库 docs/adr/<domain>-NNNN-*.md 的 Status 行
  S-->>H: 200 ADR
  H-->>W: JSON
  W-->>U: 流程图节点变为 adr_approved；SSE 推送事件
```

**要点**

- 客户端传入的 `by` 只是「声明」，**身份以会话为准**；两者不一致即 403（FR-9.6）。
- 服务层二次校验让 CLI、worker、E2E 直调服务函数时同样受门禁约束；`test_m15_security.py` 中「服务层 Agent 名拒绝」的测试在新架构下保留。
- API Token 路径在 `require_perm` 处即因缺少 `gate:*` 被 403，不会进入服务层。

### 6.3 后台作业请求（FR-13）

```mermaid
sequenceDiagram
  participant C as 客户端
  participant H as 接入层
  participant J as jobs 服务
  participant P as worker 线程池
  participant E as events/SSE

  C->>H: POST /api/requirements/:rid/build/start
  H->>J: enqueue(action=build.start, owner_user_id)
  J->>J: INSERT jobs(status=queued)
  J-->>C: 202 {job_id}
  J->>P: 提交（线程数 ≤ max_concurrency）
  P->>J: status=running（事件 job.started）
  P->>P: 调用 build 服务 → scheduler → Agent 运行时
  P->>J: status=succeeded / failed（事件 job.finished）
  C->>E: GET /api/jobs/:id/stream（SSE）
  E-->>C: 进度与状态
  Note over J: 服务重启：启动时 running → interrupted，可 POST /api/jobs/:id/retry
```

---

## 7. Agent 运行时与沙箱边界

```mermaid
flowchart LR
  subgraph Platform["平台内核（可信区）"]
    SCH["TaskScheduler<br/>依赖图 · 并发 ≤ max_concurrency"]
    LOOP["Agent Loop<br/>max_steps · cancel_event"]
    GO["GitOps<br/>worktree · commit · 仓库锁"]
    LLMC["LLM Client<br/>流式 · 重试 · 脱敏"]
  end
  subgraph Sandbox["沙箱（Agent 唯一可触碰的出口）"]
    F["read_file / write_file / edit_file<br/>仅 Task.files 白名单"]
    G["glob / grep"]
    SH["run_shell<br/>shlex 分词 · 前缀 ∈ allowed_commands<br/>env 仅白名单"]
    BQ["blocking_question"]
  end
  subgraph Outside["沙箱外"]
    LLM["LLM API"]
    WT["worktree .worktrees/<id>"]
  end

  SCH -->|"创建 Task 分支 + worktree"| GO
  SCH --> LOOP
  LOOP <-->|"tools / tool_calls"| LLMC
  LLMC --> LLM
  LOOP --> F
  LOOP --> G
  LOOP --> SH
  LOOP --> BQ
  F --> WT
  G --> WT
  SH --> WT
  LOOP -.->|"无 git 工具"| GO
  GO --> WT
  BQ -->|"inferred_answer+inferred_from"| SCH
  BQ -.->|"否则 blocked，等人"| SCH
```

| 边界规则 | 实现 | 来源 |
|---|---|---|
| 文件白名单 | Task 的 `files` 列表；路径穿越、绝对路径、符号链接逃逸 → `SandboxViolation` + `events(sandbox.violation)` | FR-2.3 |
| Shell 白名单 | shlex 分词后拒绝 shell 操作符（分号、AND、OR、管道、重定向，详见 PRD FR-2.4 注 ①）与反引号/`$(`；命令前缀 ∈ `allowed_commands` | FR-2.4 |
| 环境变量脱敏 | 子进程 env 仅白名单变量；**不含 API Key、会话 token** | FR-2.4、NFR-2 |
| 无 git 工具 | Agent 不能调用 git；只有 `GitOps`（由调度器驱动）执行 `git` | FR-2.6 |
| 每任务独立 worktree | `task/<id>` 分支 + `.worktrees/<id>`（写入 `.git/info/exclude`）；按 `local_dir` 进程内锁防 `index.lock` 竞争 | FR-2.6 |
| 仅本地提交 | 不 fetch / pull / push；`remote_url` 只写 `origin` | FR-1.2、FR-2.6、NFR-3 |
| 阻塞问题双路径 | 有 `inferred_answer + inferred_from` → `resolved_decision` 继续；否则 Task `blocked` 等人工 | FR-2.5 |
| 重启恢复 | 启动时 `running → interrupted`；已完成保留；重试 = 重置 worktree 从头跑 | FR-2.8、ADR-0006 |

**与 v3 的差异**：运行时本身不变（ADR-0009 原样移植）；变化在于 (a) 调度器不再被 HTTP 请求线程同步调用，而是由 jobs worker 驱动（FR-13）；(b) `task:run / task:cancel` 权限码在服务层校验（FR-10.1）；(c) `paused` 项目拒绝新任务（FR-10.5）。

---

## 8. full-dev 流水线状态机（S0–S10）

```mermaid
stateDiagram-v2
  direction LR
  [*] --> intake
  intake --> grill: S1 自动调研成功
  intake --> research_failed: S1 调研失败
  research_failed --> grill: 重试成功
  grill --> adr: S2 完成（≤5 轮或 skip）
  adr --> adr_review: S3 三域草拟（全部 Proposed）
  adr_review --> adr_approved: 门禁 · 人工 Accept 全部 ADR
  adr_approved --> auto_review_spec: 门禁 · S4 下一步决定 → Spec 生成
  auto_review_spec --> spec_fix_required: S5 有 blocker
  spec_fix_required --> auto_review_spec: S5 修复后复审
  auto_review_spec --> human_spec_review: 无 blocker
  auto_review_spec --> auto_review_escalated: 第 3 轮仍 blocker（升级人工）
  human_spec_review --> human_spec_classify_pending: S6 人工意见 → Agent 归类建议
  human_spec_classify_pending --> auto_review_spec: 门禁 · 确认 spec-only → 修订 Spec
  human_spec_classify_pending --> adr: 门禁 · 确认 adr-impacting → 重开全部 ADR
  human_spec_review --> spec_approved: 门禁 · S7 人工 Approve（stale 时拒绝）
  spec_approved --> coding_plan_ready: S8 Coding Plan（YAML 依赖图校验）
  coding_plan_ready --> building: S8 TDD Build 启动
  building --> code_review: 全部 Task green
  building --> build_failed: Task 失败
  code_review --> code_fix_required: S9 有 blocker
  code_fix_required --> code_review: 修复且测试全绿
  code_review --> code_review_escalated: 第 3 轮仍 blocker（升级人工）
  code_review --> report_ready: clean
  build_failed --> report_generated: S10 生成报告
  code_review_escalated --> report_generated: S10 生成报告
  report_ready --> report_generated: S10 生成报告
  report_generated --> accepted: 门禁 · S10 人工验收（unresolved 需 waive）
  accepted --> [*]
```

### 8.1 门禁与阶段的对应

| 门禁（人工） | 所在阶段 | 权限码 | 服务层校验 | 产物 |
|---|---|---|---|---|
| ADR Accept | `adr_review` | `gate:adr:accept` | confirm + 姓名 + Agent 黑名单 + 会话一致 | `docs/adr/*.md` Accepted、`adrs.accepted` |
| 下一步决定 | `adr_approved` | `gate:next-decision` | 同上 | `decisions(kind=next_decision)` |
| Spec 归类确认 | `human_spec_classify_pending` | `gate:spec:classify` | 同上 | `adrs.reopened` + `downstream.stale`（adr-impacting 时） |
| Spec Approve | `human_spec_review` | `gate:spec:approve` | 同上 + `stale` 拒绝 | `spec.approved` |
| UI Approve / Reject | pack `ui_ready` | `gate:ui:decide` | 平台校验后代理，注入 `by` | pack `gate.json` |
| 最终验收 | `report_generated` | `gate:report:accept` | 同上 + `waive_unresolved` | `decisions(kind=final_acceptance)` |

### 8.2 阶段的后台作业化（FR-13）

| PRD 原同步操作 | v4 行为 | 备注 |
|---|---|---|
| `POST /build/start` | `202 + job_id` | 内部创建 TDD Task 交调度器 |
| `POST /code-review` | `202 + job_id` | 全新 Sub-Agent |
| `POST /code-review/fix` | `202 + job_id` | 修后必须重跑测试全绿 |
| `POST /tasks/:id/run` | `202 + job_id` | — |
| S1 自动调研、S5 自动 Review、S2 Grill 问题生成 | 保持同步（短操作）或按 ADR-0006 实现时决定 | `[待明确，见 §15]` |

---

## 9. 数据架构

### 9.1 SQLite 表（FR-16 + v3 既有）

```mermaid
erDiagram
  users ||--o{ sessions : has
  users ||--o{ api_tokens : has
  users }o--o{ roles : user_roles
  roles ||--o{ role_permissions : grants
  users ||--o{ projects : owns
  users ||--o{ project_visits : records
  users ||--o{ events : acts
  users ||--o{ jobs : owns
  projects ||--o{ requirements : has
  projects ||--o{ tasks : has
  projects ||--o{ events : has
  projects ||--o{ jobs : has
  requirements ||--o{ adrs : has
  requirements ||--o{ decisions : has
  requirements ||--o{ rounds : has
  requirements ||--o{ tasks : plan
  tasks ||--o{ task_runs : has
  settings ||--o{ llm_profiles : defaults_to
```

| 分组 | 表 | 关键列 | 来源 |
|---|---|---|---|
| 账号与权限（v4 新增） | `users` `sessions` `api_tokens` `roles` `role_permissions` `user_roles` `project_visits` | `users.must_change_password`、`sessions.token_hash / client_type / expires_at`、`api_tokens.scopes / revoked_at`、`user_roles.scope_type / scope_id` | FR-9、FR-10、FR-16、ADR-0003、ADR-0004 |
| 项目与设置 | `projects` `settings` `llm_profiles` | `projects.local_dir / remote_url / owner_user_id / status`、`settings.max_concurrency` | FR-1、FR-10.5、FR-16 |
| 需求与流水线 | `requirements` `adrs` `rounds` `decisions` | `requirements.stage / spec_version / stale`、`adrs.domain / status / deciders`、`decisions.kind` | §4 |
| 任务与运行 | `tasks` `task_runs` | `tasks.files / allowed_commands / depends_on / tdd`、`task_runs.red_tests / green_tests / commit_sha` | FR-2、§4 S8 |
| 后台作业（v4 启用） | `jobs` | `action / status / owner_user_id / result` | FR-13、ADR-0006 |
| 审计 | `events` | `project_id / type / payload / created_at`（R1 按 v3 列名 `type`；`requirement_id` / `actor_user_id` 由 M2 迁移追加） | NFR-4、FR-16 |
| 迁移 | `alembic_version` | `version_num`（Alembic 管理） | ADR-0010 |

**历史行标记**：v3 迁移导入的数据 `actor_user_id = NULL` 并在 UI 显示 `legacy`（FR-16）。

### 9.2 版本化迁移（ADR-0010）

- 使用 **Alembic**：迁移脚本位于 `backend/alembic/versions/`，用 `op.create_table` 等 Alembic 操作与 SQLAlchemy 通用类型（`Integer / Text / Boolean / DateTime`）建表，**不手写方言 DDL**；版本记录在 `alembic_version` 表。
- 启动或测试夹具中执行 `alembic upgrade head`，幂等（重复执行无变化）；`downgrade` 支持回滚。
- 同一组迁移脚本可在 SQLite / PostgreSQL / MySQL 上重放；接入新数据库 = 装驱动 + 配置 URL + `upgrade head` + 跑同一套 pytest。
- 仓储层只写 SQLAlchemy 表达式（不用 ORM）；服务层不出现 SQL 或 SQLAlchemy 表达式；可移植性守卫测试禁止方言专有构造出现在仓储与服务源码（`PRAGMA` 只允许在 `db/connection.py`）。

### 9.3 文件系统布局

| 路径 | 内容 | 写入者 |
|---|---|---|
| `~/.kilnmark/kilnmark.sqlite`（`KILNMARK_DATA_DIR` 覆盖；v3 旧名 `studio.sqlite`，M5 迁移时复制并改名） | 全部结构化状态 | 内核 |
| `~/.kilnmark/secrets.json`（600） | LLM API Key（加密） | secrets 服务 |
| `~/.code-agent-studio/` | 旧数据目录；首次启动复制 SQLite 与 `secrets.json` 到新目录，**不删除**（FR-15） | 迁移逻辑 |
| `<project>/docs/requirements·research·grill·adr·spec·coding-plan·review·reports/` | 流水线产物（Markdown / JSON），人可读、可提交 | 服务层 + Agent（白名单内） |
| `<project>/.worktrees/<task_id>/`（`.git/info/exclude`） | 每 Task 独立工作树 | GitOps |
| `<project>/.worktrees/<task_id>/.git` → worktree 元数据 | 由 `git worktree add` 生成 | GitOps |
| 业务仓库 `specs/<feature>/`、`ui-flow.config.json`、`.uiflow-toolkit`、`skills/`、`design/tokens.*` | pack 协议文件，**不改名**（FR-15） | pack 运行时 |

---

## 10. 安全架构

### 10.1 威胁与对策

| 威胁 | 对策 | 层级 | 来源 |
|---|---|---|---|
| 未授权访问 API | 除 `/api/health` 外全部需要会话或 API Token；默认仅 `127.0.0.1` | 接入层 | FR-1.6、NFR-2 |
| 跨站请求伪造（Web） | `SameSite=Strict` Cookie + `X-CSRF-Token` + 同源 Origin；桌面会话 Origin 白名单 `tauri://localhost`、`http://tauri.localhost` | 接入层 | FR-9.2、FR-14.5 |
| 口令泄露 | scrypt（回退 PBKDF2）；失败 10 次锁 15 分钟；登出/改密/禁用撤销全部会话 | auth | FR-9.3、ADR-0003 |
| 令牌被撤销后仍可用 | 服务端不透明会话，每次请求查 `sessions`；API Token 撤销即时生效 | auth | ADR-0003 |
| CI 令牌自审批 | API Token **默认无 `gate:*`**，`require_perm` 直接 403 | rbac | FR-9.5、ADR-0003 |
| 伪造审批人姓名 | `by` 必须等于会话用户姓名；`actor_user_id` 取自会话；Agent 名黑名单保留 | 服务层 | FR-9.6 |
| 绕过 HTTP 直调服务 | 服务层二次校验所有门禁 | 服务层 | FR-10.4、NFR-2 |
| 越权操作他人项目 | `user_roles.scope_type='project'` 限定；`require_perm(code, scope)` 带项目作用域 | rbac | FR-10.3 |
| Agent 读写白名单外文件 | 沙箱路径解析 + 白名单匹配；违规记录 `sandbox.violation` | 运行时 | FR-2.3 |
| Agent 执行危险 shell | 元字符拒绝 + 命令前缀白名单 + env 白名单 | 运行时 | FR-2.4 |
| Agent 获取密钥 | 子进程 env 不含 API Key / token；`secrets.json` 不在沙箱可读路径内 | 运行时 / secrets | NFR-2 |
| Agent 直接 push 到远端 | 无 git 工具；GitOps 只 commit | 运行时 | FR-2.6 |
| `secrets.json` 被备份/同步泄露 | 静态加密（算法待人工确认）+ 600 权限 | secrets | ADR-0008 |
| pack 审批绕过平台 | 平台代理校验 `gate:ui:decide` 后调用 pack API，`by` 由平台注入；pack 自身仍保留 token + CSRF + Agent 黑名单 | pack_proxy | FR-12、§7.5 |
| 手改 `gate.json` 伪造审批 | pack CI 重放 history + Agent 名黑名单（R6） | pack CI | §7.2 |

### 10.2 信任边界

```mermaid
flowchart LR
  subgraph T0["不可信"]
    AG["Agent / LLM 输出"]
  end
  subgraph T1["半可信：本机用户"]
    BR["浏览器"]
    CL["CLI"]
    CI["CI 令牌"]
  end
  subgraph T2["可信：平台内核"]
    API["接入层 + 服务层"]
    SEC["secrets.json"]
    DB["SQLite"]
  end
  subgraph T3["受控出口"]
    SB["沙箱工具"]
    GO["GitOps"]
  end
  T1 -->|"会话 / 令牌"| API
  API -->|"仅白名单"| SB
  AG -.->|"只能经 SB / GO 间接触达文件系统"| SB
  AG -.-> GO
  API --> DB
  API --> SEC
  AG -.->|"x 不可读"| SEC
```

---

## 11. Web 前端与桌面客户端

### 11.1 信息架构（FR-12）

```text
登录（账号密码；root 首次强制改密）
└── 主框架（顶栏：当前用户 / 角色 / 切换项目 / 通知）
    ├── 日常工作区
    │   ├── 1 工作台（FR-11：我的待办 · 运行中任务 · 最近项目 · 关键指标）
    │   ├── 2 项目 → 项目详情（2.1 流水线 / 2.2 审阅与门禁 / 2.3 任务看板 / 2.4 运行日志）
    │   └── 3 审批中心
    ├── 个人区：4 个人设置（改密 · 我的 API Token · 通知偏好）
    └── 系统管理区：5 用户与权限 · 6 AI 模型 LLM & Secrets · 7 平台设置 · 8 审计日志
```

- 菜单与按钮按 `GET /api/session` 返回的权限码显隐/禁用；禁用时提示所需权限码；**后端是唯一权威**，前端显隐只是体验优化。
- 原 v3「ui-flow Pack 审阅台」并入 2.2：iframe / 新标签打开业务仓库的 `ui-flow serve`，写操作经平台代理。
- 与 v3 六页面的映射：Projects → 2；需求工作台 → 2.1/2.2；Task 看板 → 2.3；运行日志 → 2.4；Pack 审阅台 → 2.2；Settings → 4 + 6 + 7。新增 1、3、5、8。

### 11.2 前端与后端的契约点

| 前端需求 | 后端接口 | 来源 |
|---|---|---|
| 我的待办 | `GET /api/me/todos`（按当前用户 `gate:*` 权限聚合 ADR 待 Accept / Spec 待 Approve / 待归类 / 待验收 / escalated / pack `ui_ready`） | FR-11.1 `[接口名待定]` |
| 运行中任务 / 指标 | `GET /api/jobs?status=running,interrupted`、`GET /api/me/metrics` | FR-11.2、FR-11.4 `[接口名待定]` |
| 最近项目 | `project_visits` 表按用户排序 | FR-11.3 |
| 权限驱动 UI | `GET /api/session → { user, roles, permissions[] }` | FR-12 |
| 实时日志 / 作业进度 | SSE：`/api/projects/:id/events/stream`、`/api/jobs/:id/stream` | NFR-4、FR-13 |
| pack 审批 | `POST /api/projects/:id/pack/:feature/approve·reject·adr-accept` | FR-12 |

### 11.3 桌面客户端（`[ADR-0007 Proposed]`）

| 要素 | 设计 | 来源 |
|---|---|---|
| 壳 | Tauri v2，加载同一份 `frontend/dist`；`window.__TAURI__` 存在时 runtime 适配层切换为桌面模式 | FR-14.1 |
| 本机模式生命周期 | 壳启动 → 拉起 sidecar（随机端口）→ token 经环境变量注入 → 轮询 `/api/health` → 前端指向 sidecar；壳退出 → 回收 sidecar | FR-14.2 |
| 远程模式 | 用户填写内网地址 + 账号密码；壳内不启动 sidecar | FR-14.3 |
| 会话存储 | OS Keychain（通过 Tauri 插件），不写 Cookie | FR-14.2 |
| Origin 放行 | 后端对 `client_type=desktop` 的会话放行 `tauri://localhost` 与 `http://tauri.localhost` | FR-14.5 |
| 系统托盘 / 通知 | 托盘常驻；通知触发点见下表；按当前用户权限过滤（无 `gate:*` 的用户不收审批通知） | FR-14.4 |

**通知触发点**：进入 `adr_review` / `human_spec_review` / `human_spec_classify_pending` / `report_generated`、pack `ui_ready`、`task.failed`、`build.failed`、`auto_review_escalated`、`code_review_escalated`、作业完成。实现上即订阅 SSE 并按事件类型过滤。

---

## 12. `ui-flow pack` 集成

### 12.1 定位

pack 是**独立于平台的 Node 运行时**，运行在业务仓库内：`skills/`（6 个 Skill）、`scripts/`（状态机、lint、扫描器、init、平台、门户）、`specs/`（协议与 Schema）、`packages/ui*`（三级隔离底座）、`design/`（令牌）、`web/`（`ui-flow serve` 单页）。按 ADR-0009 **原样移植**，协议文件不改名（FR-15）。

### 12.2 平台与 pack 的三个接触面

```mermaid
flowchart LR
  subgraph Platform["Kilnmark 平台内核"]
    PROXY["pack_proxy<br/>require_perm(gate:ui:decide)"]
    EMBED["审阅台嵌入<br/>iframe / 新标签"]
    NOTIFY["通知：pack ui_ready"]
  end
  subgraph BusinessRepo["业务仓库"]
    SERVE["ui-flow serve<br/>127.0.0.1:4173<br/>token + CSRF + Agent 黑名单"]
    GATE["gate.json<br/>history 可重放"]
    SK["skills/ · scripts/"]
  end
  PROXY -->|"HTTP，注入 by = 登录用户"| SERVE
  EMBED -->|"浏览器直连"| SERVE
  SERVE --> GATE
  SERVE --> SK
  GATE -.->|"SSE / 轮询"| NOTIFY
```

| 接触面 | 方向 | 说明 |
|---|---|---|
| 代理审批 | 平台 → pack | approve / reject / waiver / ADR accept 由平台校验 `gate:ui:decide` 后转发；`by` 由平台注入，pack 自身校验照常执行（双重） |
| 审阅台嵌入 | 浏览器 → pack | 只读浏览、变体截图、审计报告；浏览器直连 `ui-flow serve`，不经过平台 |
| 事件 | pack → 平台 | pack `ui_ready` 进入「我的待办」与桌面通知（具体机制见 §15） |

### 12.3 ADR 命名空间并存（M1 需验证）

| 命名空间 | 位置 | 命名 | 工具 |
|---|---|---|---|
| Kilnmark 自身 | `Kilnmark/docs/adr/` | `NNNN-slug.md` | `scripts/adr.mjs` |
| 平台为需求草拟 | `<project>/docs/adr/` | `<domain>-NNNN-<slug>.md`（fe-ui / be-ui / api） | full_dev 服务（S3） |
| pack 为业务功能 | `<business-repo>/docs/adr/` | `<feature>-NNNN-<slug>.md` | `scripts/check-adr.mjs` |

当业务仓库同时作为平台项目（S3 写入 `fe-ui-0001-*.md`）时，pack 的 `check-adr.mjs` 会把它当作 feature `fe-ui` 的 ADR 扫描。是否冲突、是否需要在 pack 的 ADR 校验中排除平台域前缀，列入 §15 待确认。

---

## 13. 技术栈与依赖边界

### 13.1 分层技术选型

| 层 | 技术 | 运行时依赖 | 来源 |
|---|---|---|---|
| 内核 | Python 3.12、FastAPI、uvicorn、SQLAlchemy Core（经 sqlite3 驱动访问 SQLite）、`hashlib.scrypt`（标准库）、`pyyaml`（Coding Plan 解析） | fastapi、uvicorn、sqlalchemy、alembic、pyyaml；`cryptography` 仅当 ADR-0008 选定 AES-GCM 时引入；`psycopg` / `pymysql` 到接入周期再加 | NFR-1、ADR-0003、ADR-0008、ADR-0010 |
| 仓储/迁移 | SQLAlchemy Core（无 ORM）+ Alembic | sqlalchemy、alembic | ADR-0010 |
| 前端 | React 18、Vite 5 | 独立 `frontend/package.json` | NFR-1 |
| CLI | `argparse`（标准库）+ Node 包装器转发 | 根 `package.json` 零运行时依赖 | §6、NFR-1 |
| 桌面 | Tauri v2 + PyInstaller | 构建期依赖 | ADR-0007 |
| pack | Node ≥ 20，零运行时依赖 | 无 | NFR-1、ADR-0009 |
| 仓库治理 | `scripts/adr.mjs` | 无 | ADR-0001 |

### 13.2 明确不引入

Celery / RQ / Redis（ADR-0006 拒绝）、JWT（ADR-0003 拒绝）、argon2-cffi（ADR-0003 拒绝）、SQLAlchemy **ORM**（ADR-0010 暂不引入，可后加）、Electron（ADR-0007 拒绝）。

### 13.3 测试分层

| 层 | 工具 | 覆盖 | 来源 |
|---|---|---|---|
| 后端单元/集成 | pytest（`backend/tests/`） | 内核、沙箱、调度、S0–S10、TDD 门禁、Code Review、报告、CLI、安全回归、v4 账号·RBAC | §10 |
| Node 单元 | `node --test`（`tests/`） | pack 状态机、lint、扫描器、init、平台、门户 API、worktree 并发、跨 Agent 一致性、ADR 工具 | §10 |
| 平台 E2E | `tests/platform-e2e.test.mjs` | 真实启动 + mock LLM 全链路 + SSE + React 页面 + Chrome CDP UI 冒烟 | §10、NFR-5 |

---

## 14. 里程碑与组件落地映射

| 里程碑 | 落地的架构组件 | 前置 ADR | 本文相关章节 |
|---|---|---|---|
| **M1 内核与流水线移植** | §5 骨架（api / services / agent / db 分层）、FR-1、FR-2 运行时、§4 S0–S10、CLI、pack 原样移植、静态托管、events/SSE；鉴权仍为一次性 token | ADR-0009、ADR-0010 | §5、§7、§8、§9、§12 |
| **M2 账号、RBAC 与后台作业** | auth、rbac、`require_perm` 双重校验、`actor_user_id`、jobs + worker、`202` 改造、版本化迁移正式化 | ADR-0003、0004、0006 | §6、§8.2、§9.1、§10 |
| **M3 工作台与 UI 重组** | 前端信息架构、审批中心、权限驱动 UI、pack_proxy、审计日志页、个人设置 | ADR-0004（代理审批） | §11.1、§11.2、§12.2 |
| **M4 桌面客户端** | Tauri 壳、runtime 适配层、sidecar 生命周期、Keychain、托盘与通知、Origin 放行 | ADR-0007、0008 | §4 模式 C/D、§11.3 |
| **M5 更名迁移与 4.0.0** | 数据目录迁移、npm 包名 / 安装源 / 插件清单更名、`code-agent` 别名、旧仓库归档指引 | ADR-0002 | §9.3、FR-15 |

---

## 15. 未决事项（需 ADR 或人工确认后才能实现）

> 以下事项 PRD 与现有 ADR 均未给出结论。本文**不做决定**，只登记；每项建议的处置方式供人工拍板。

| # | 事项 | 现状 | 影响 | 建议处置 |
|---|---|---|---|---|
| 1 | ADR-0003、0004、0006、0007、0008 仍为 Proposed | `deciders` 为空 | M1 前置 0009、0010 已 Accepted；M2 依赖 0003、0004、0006；M4 依赖 0007、0008 | 按 ROADMAP 顺序人工 Accept |
| 1a | ADR-0010 引入 SQLAlchemy / Alembic 后的 PyInstaller 冻结兼容性 | 未验证 | M4 桌面端 sidecar 打包 | M4 实施时做限时 spike，结果追加到 ADR-0010 Compliance |
| 2 | ADR-0008 静态加密算法 | ADR 写明「最终算法在实现前由人工确认」：AES-GCM（引入 `cryptography`）或 XOR 流加密 | 依赖边界（§13.1） | M4 前确认 |
| 3 | `auto_review_escalated` 的人工裁决动作 | PRD 只定义进入条件；v3 没有任何操作接受该阶段为起点（无 API 出口） | FR-11.1「升级人工裁决」待办无法闭环 | 补 PRD：裁决后回到 `spec_fix_required` 还是 `human_spec_review`，以及对应权限码 |
| 4 | 哪些阶段改为后台作业 | FR-13 只列出 4 个；S1 调研、S5 自动 Review、S2 Grill 问题生成是否也 `202` 未定 | 影响前端交互与 jobs 表 `action` 枚举 | 在 ADR-0006 Accept 前补充清单 |
| 5 | pack `ui_ready` 如何进入平台待办 | pack 在业务仓库独立运行，平台如何感知（轮询 `gate.json` / pack 回调 / SSE 转发）未定 | FR-11.1、FR-14.4 | 新建 ADR 或并入 ADR-0004 的代理审批补充 |
| 6 | pack 与平台的 ADR 命名空间冲突 | 三套命名并存（§12.3），`check-adr.mjs` 会把平台写的 `fe-ui-NNNN` 当 feature ADR | M1 移植 pack 时即需验证 | M1 实测后决定是否在 pack 校验中排除平台域前缀 |
| 7 | 工作台聚合接口名 | §11.2 中 `/api/me/todos`、`/api/me/metrics` 为本文示意 | 无（实现时命名） | M3 实现时定，无需 ADR |
| 8 | PRD §12 开放问题 | 多人会签、API Token 是否可获 `gate:*`、桌面离线模式、pack 代理范围 | 均不阻塞 M1–M3 | 维持 PRD §12 的建议（预留 / 不允许 / 延后 / 仅审批类） |

---

## 附：与 v3 `docs/platform.md` 的对应

| v3 文档章节 | 本文章节 |
|---|---|
| 1 架构与目录 | §3、§5.3 |
| 3 full-dev 全流程与门禁 | §8 |
| 4 Web 控制台 | §11.1 |
| 5 CLI 对等 | §3.1（CLI 行）、§6 |
| 6 安全模型 | §10 |
| 7 验证 | §13.3 |
