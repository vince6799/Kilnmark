# ADR-0007：桌面客户端采用 Tauri v2 + PyInstaller sidecar

---
id: 0007
title: 桌面客户端采用 Tauri v2 + PyInstaller sidecar，支持本机与远程两种模式
status: Proposed
date: 2026-12-29
deciders: []
supersedes: []
superseded_by: []
---

## Status

Proposed

## Context

v4 需要跨平台桌面客户端：开箱即用（自动管理后端进程）、可连接公司内网远程服务、系统托盘与桌面通知。`ui-flow` 的既有决策 D1 已选择 Tauri 作为桌面技术栈；后端为 Python FastAPI。

## Decision

我们将使用 Tauri v2 封装同一份 `frontend/dist`，以 sidecar 方式随包携带 PyInstaller 冻结的后端：
- 本机模式：启动时拉起 sidecar（随机端口、一次性 token 经环境变量注入、健康轮询），退出时回收；会话存 OS Keychain。
- 远程模式：填写内网服务地址与账号密码，桌面端仅作客户端。
- runtime 适配层（检测 `window.__TAURI__`）决定 API 地址与会话存储。
- 系统托盘；桌面通知触发点：进入 `adr_review` / `human_spec_review` / `human_spec_classify_pending` / `report_generated`、pack `ui_ready`、`task.failed`、`build.failed`、两类 escalated、作业完成；按当前用户权限过滤。
- 后端 Origin 白名单为 `client_type=desktop` 的会话放行 `tauri://localhost` 与 `http://tauri.localhost`。

候选方案：
- 方案 A（采纳）：Tauri v2 + sidecar。
- 方案 B（被拒）：Electron —— 被拒原因：体积与内存大，且与 D1 决策不一致。
- 方案 C（被拒）：纯浏览器 + 手动启动后端 —— 被拒原因：不满足「开箱即用、无需命令行」。

## Consequences

### 正面

- 一份前端同时服务浏览器与桌面；安装即用。
- 负面 / 风险：PyInstaller 产物体积与杀软误报；macOS 签名/公证需要开发者账号；CI 三平台构建变慢。

## Compliance

- 桌面 E2E：安装包启动后无需命令行可登录；退出后无残留 sidecar 进程；通知与托盘可用；远程模式连接内网服务。
- `desktop/**` 为受保护路径。

## Links

- `docs/PRD.md` §9 FR-14；ADR-0003（Origin 白名单）
