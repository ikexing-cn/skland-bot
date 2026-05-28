# Skland-Bot

> Koishi QQ 机器人 · 森空岛签到 · 100% vibe-coded

## 触发条件

当任务涉及 Koishi 开发、森空岛 API、Milky 协议、命令系统时加载本 skill。

## 快速参考

| 项目 | 值 |
|------|-----|
| 框架 | Koishi v4.18.11 |
| 协议 | Milky (LLBot) |
| 数据库 | SQLite (`@koishijs/plugin-database-sqlite`) |
| 规范 | `@antfu/eslint-config` |
| 包管理 | pnpm，安装用 `ni` |

## 参考文档索引

| 文档 | 什么时候看 |
|------|-----------|
| [reference/architecture.md](reference/architecture.md) | 项目结构、createCommand 语法、共享 helper、权限系统 |
| [reference/auth-flow.md](reference/auth-flow.md) | 森空岛 API：OAuth、手机号登录、扫码登录、scanCode 踩坑 |
| [reference/database.md](reference/database.md) | DB 层：schema、create-vs-set、observer、id 类型陷阱 |
| [reference/help.md](reference/help.md) | help 定制：事件时机、子命令接管、formatCmd |
| [reference/koishi-pitfalls.md](reference/koishi-pitfalls.md) | Koishi 框架陷阱：hidden、Observer、authority、async/emit |
| [reference/milky-adapter.md](reference/milky-adapter.md) | Milky 协议：session 数据、消息发送、authority 注入 |

## 关键文件

| 文件 | 用途 |
|------|------|
| `src/index.ts` | 入口：Bot、中间件、authority 注入、help 事件 |
| `src/command/factory.ts` | `createCommand()` 工厂 |
| `src/command/commands.ts` | 所有命令注册 |
| `src/database/schema.ts` | 表定义 |
| `src/config.ts` | 配置 + `getEncryptionKey()` |
| `src/crypto.ts` | AES-256-GCM |
| `src/skland/auth.ts` | 认证 + `resolveAuthAndBindings()` |
| `src/skland/weblogin.ts` | 手机号/扫码登录 API |
| `src/skland/sign.ts` | 签名 + `signedRequest()` |
| `src/skland/api.ts` | 签到 API |
| `src/handlers/utils.ts` | `saveBinding()` 共享 |
| `src/handlers/login.ts` | 登录状态机 |
| `src/scheduler.ts` | 定时签到 |
