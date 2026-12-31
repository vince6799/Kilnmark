# ADR-0008：多用户下的 LLM 密钥管理

---
id: 0008
title: 多用户下的 LLM 密钥管理：服务端集中存储、只写不读、静态加密
status: Proposed
date: 2026-12-29
deciders: []
supersedes: []
superseded_by: []
---

## Status

Proposed

## Context

v3 把 LLM API Key 存在本机 `secrets.json`（权限 600），单一使用者。v4 多用户下需要：只有 `secret:manage` 权限的用户能写入；任何用户（含管理员）都不能读回明文；Agent 环境与日志不出现密钥。

## Decision

我们将保持服务端集中存储 `secrets.json`（不拆分为每用户密钥，保证审计统一），权限为 `secret:manage` 可写不可读（API 只返回「已设置/未设置」）；静态加密使用 AES-GCM（Python 标准库无 AES，故采用 `cryptography` 仅在桌面/远程部署启用，或退化为文件权限 600 + 环境变量主密钥的 XOR 流加密）——**最终算法在实现前由人工确认**；主密钥来自环境变量 `KILNMARK_MASTER_KEY` 或桌面端 OS Keychain。

候选方案：
- 方案 A（采纳）：集中存储 + 只写不读 + 静态加密。
- 方案 B（被拒）：每用户独立密钥 —— 被拒原因：项目级模型调用难以统一审计与配额。
- 方案 C（被拒）：明文 600 文件不加密 —— 被拒原因：备份/同步场景下泄露风险高。

## Consequences

### 正面

- 密钥永不出现在响应、日志与 Agent 环境；权限边界清晰。
- 负面 / 风险：可能引入 `cryptography` 依赖（与零依赖原则冲突，需人工拍板）；主密钥丢失将导致密钥不可恢复（需提供重置流程）。

## Compliance

- pytest：无权限写密钥 403；任何读取接口不返回明文；日志脱敏；主密钥缺失时的启动提示。
- 安全回归：沙箱 env 不含密钥变量。

## Links

- `docs/PRD.md` §9 FR-10；ADR-0003、ADR-0007
