# Skland-Bot 项目知识库

## 触发条件

当任务涉及以下内容时加载本 skill：

- Koishi QQ 机器人开发
- 森空岛签到 / 鹰角通行证 API
- Milky 协议对接
- `@koishijs/plugin-help` 定制
- `koishi-plugin-adapter-milky`
- 手机号登录 / 扫码登录

## 快速参考

| 项目 | 值 |
|------|-----|
| Bot 框架 | Koishi v4.18.11 |
| QQ 协议 | Milky (LLBot / LuckyLilliaBot) |
| 数据库 | `@koishijs/plugin-database-sqlite` |
| 代码规范 | `@antfu/eslint-config` |
| 包管理 | pnpm，安装依赖用 `ni` (`@antfu/ni`) |
| 运行环境 | Node.js >= 22 |

## 关键文件

| 文件 | 用途 |
|------|------|
| `src/index.ts` | 插件入口，注册 Bot、中间件、authority 注入、help 事件 |
| `src/command/factory.ts` | `createCommand()` 工厂函数，注入 authority/scope/hidden |
| `src/command/commands.ts` | 所有命令注册（用户 + 管理员 + 群组） |
| `src/database/schema.ts` | 所有表定义（user 扩展 + skland_* 表） |
| `src/config.ts` | 配置 schema + `getEncryptionKey()` / `getSignTime()` |
| `src/crypto.ts` | AES-256-GCM 加解密 |
| `src/skland/auth.ts` | `getCredAndSignToken()` + `resolveAuthAndBindings()` 流水线 |
| `src/skland/weblogin.ts` | 手机号/扫码登录 API |
| `src/skland/sign.ts` | HMAC-SHA256 签名 + `signedRequest()` |
| `src/skland/api.ts` | `getBindings()` / `signAttendance()` 等高层 API |
| `src/skland/types.ts` | API 响应类型 + `ParsedAccount` + `CHECKIN_MAP` |
| `src/handlers/utils.ts` | `saveBinding()` 共享绑定逻辑 |
| `src/handlers/login.ts` | 手机号/扫码登录状态机 |
| `src/handlers/bind.ts` | 手动 Token 绑定 |
| `src/handlers/sign.ts` | 签到 handler |
| `src/scheduler.ts` | 定时签到调度 |

### 权限系统（Koishi 原生 authority）

- 用户命令：无 authority 限制，handler 自检 token 存在性
- 管理员命令：`authority: 3`，Koishi 自动拦截 + help 隐藏
- 授权：`/skland admin grant <qq>` → `db.set('user', id, { authority: 4 })`
- 启动时 `adminUsers` 配置自动 seed `authority: 4`
- Milky 不填充 `session.user.authority` → 前置中间件 `session.observeUser(['authority'])`

详见子文件：

- [踩坑总汇](pitfalls.md)
- [Koishi 核心陷阱](koishi-patterns.md)
- [Milky 协议对接](milky-adapter.md)
- [Help 系统定制](help-system.md)
- [数据库层踩坑](database-layer.md)
- [认证流程](auth-flow.md)
- [项目架构决策](architecture.md)
