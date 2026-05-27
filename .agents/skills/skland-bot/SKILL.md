# Skland-Bot 项目知识库

## 触发条件

当任务涉及以下内容时加载本 skill：

- Koishi QQ 机器人开发
- 森空岛签到 / 鹰角通行证 API
- Koucho / Cordis 插件系统
- Milky 协议对接
- `@koishijs/plugin-help` 定制
- `koishi-plugin-adapter-milky`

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
| `src/index.ts` | 插件入口，注册 Bot、中间件、help 事件 |
| `src/command/factory.ts` | `createCommand()` 工厂函数 |
| `src/command/registry.ts` | 命令元信息注册表（供 help 格式化） |
| `src/database/permission.ts` | 权限系统（树状继承） |
| `src/database/schema.ts` | 所有表的 model.extend() |
| `src/crypto.ts` | AES-256-GCM 加解密 |

详见子文件：

- [Koishi 核心陷阱](koishi-patterns.md)
- [Milky 协议对接](milky-adapter.md)
- [Help 系统定制](help-system.md)
- [数据库层踩坑](database-layer.md)
- [认证流程](auth-flow.md)
- [项目架构决策](architecture.md)
