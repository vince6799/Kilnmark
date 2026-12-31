# ADR-0003：账号密码认证、服务端会话与绑定用户的 API Token

---
id: 0003
title: 账号密码认证、服务端会话与绑定用户的 API Token
status: Proposed
date: 2026-12-29
deciders: []
supersedes: []
superseded_by: []
---

## Status

Proposed

## Context

v3 使用终端打印的一次性 token（+CSRF）保护本机服务，无法区分使用者、无法审计「谁审批了什么」，也无法让多人同时使用。v4 需要内置 `root`、账号密码登录、可撤销的 CLI/CI 令牌，并且不能让持有令牌的 Agent 代替人完成审批。约束：Python 3.12 标准库优先（零新增运行时依赖）；Web 与桌面共用前端；CLI/CI 需要非交互认证。

## Decision

我们将：

1. 口令哈希使用标准库 `hashlib.scrypt`（n=2^14, r=8, p=1, dklen=32，随机 16 字节盐），OpenSSL 不支持 scrypt 时回退 `pbkdf2_hmac(sha256, 600_000)`；存储格式 `scrypt$16384$8$1$<salt_b64>$<hash_b64>`。
2. 采用**服务端不透明会话**（`sessions` 表，仅存 token 的 SHA-256 哈希）：Web 使用 `HttpOnly; SameSite=Strict` Cookie + `X-CSRF-Token` + 同源 Origin 校验；桌面与 CLI 使用 `Authorization: Bearer`；Web 12 小时、桌面 30 天滑动续期；登出、改密、禁用用户即撤销该用户全部会话。不使用 JWT。
3. 首次启动且 `users` 表为空时创建 `root`：密码取 `KILNMARK_ROOT_PASSWORD`，否则终端打印一次性密码；`must_change_password=1`。
4. 登录失败 10 次锁定 15 分钟；禁用用户登录返回 403。
5. API Token（`api_tokens` 表）绑定用户、带作用域、仅存哈希、记录最近使用、撤销即时生效；**默认不含任何 `gate:*` 作用域**，审批只允许交互式会话。
6. 人工门禁的审批人取自会话用户；`decisions/adrs/events` 记录 `actor_user_id`；`AGENT_NAMES` 黑名单保留。

候选方案：
- 方案 A（采纳）：如上。
- 方案 B（被拒）：JWT 无状态令牌 —— 被拒原因：撤销/改密后旧令牌仍有效，审计与人工门禁要求即时撤销。
- 方案 C（被拒）：引入 argon2-cffi —— 被拒原因：新增运行时依赖；scrypt/PBKDF2 已满足需求。
- 方案 D（被拒）：允许 API Token 携带 `gate:*` 以便 CI 审批 —— 被拒原因：Agent 持有令牌即可自批，违反「人工不可绕过」。

## Consequences

### 正面

- 审批可追溯到具体用户；令牌泄露可即时撤销；Agent 无法用令牌审批。
- 零新增运行时依赖。

### 负面 / 风险

- 现有 E2E/测试全部基于 header token，需要改造为多用户版本。
- Cookie 模式下桌面 WebView 的 Origin（`tauri://localhost` / `http://tauri.localhost`）需要白名单处理（见 ADR-0007）。

## Compliance

- pytest：首启 root 引导与强制改密；锁定；禁用 403；登出/改密后旧会话 401；令牌哈希存储、撤销即时生效、无 `gate:*` 令牌调用门禁 403；伪造 `by` 403。
- 安全回归：无/错凭据 401；缺/错 CSRF 403；跨站 Origin 403。

## Links

- `docs/PRD.md` §9 FR-9、FR-10；ADR-0004、ADR-0007
