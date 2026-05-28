# Architecture

> 项目结构、createCommand 语法、共享 helper、权限系统

## 分层结构

```
src/
├── index.ts           ← 插件入口
├── command/           ← createCommand 工厂 + 所有命令注册
├── database/          ← schema.ts（表定义）
├── skland/            ← auth, sign, api, parser, types, weblogin
├── handlers/          ← 各业务 handler + utils.ts
├── config.ts          ← 配置 schema + helpers
├── crypto.ts          ← AES-256-GCM
└── scheduler.ts       ← 定时签到
```

## createCommand

```ts
createCommand(ctx, {
  name: 'skland.sign',
  aliases: ['签到'],
  description: '执行签到',
  authority: 3,          // 管理员命令用 3，用户命令不设
  scope: 'both',         // 'private' | 'both'
  hidden: true,          // Koishi help 中隐藏
  args: '[game]',
  usage: ['game 可选: arknights / endfield'],
  handler: (session, [game]) => signHandler(...),
})
```

工厂自动完成：命令注册 → 别名 → `cmd.config.authority` → `scope: private` 中间件

## 权限（Koishi 原生 authority）

- 管理员命令：`authority: 3`，Koishi 自动拦截 + help 过滤
- 用户命令：无 authority，handler 自检 token
- 授权：`/skland admin grant <qq>` → `db.set('user', id, { authority: 4 })`
- Milky 不填 `session.user.authority` → 前置中间件 `session.observeUser(['authority'])`

## 共享 helper

| 函数 | 消除重复 |
|------|---------|
| `getEncryptionKey(ctx)` | 9 处 `(ctx.config as any)` |
| `resolveAuthAndBindings(token)` | 4 处 auth→bindings→parse |
| `saveBinding(...)` | bind + login 两处绑定逻辑 |

## 子账号分表

```
skland_account              ← 基表
skland_account_attendance   ← 方舟专用（uid, channel_master_id）
skland_account_endfield     ← 终末地专用（role_id, server_id）
```

## 群组白名单

中间件：非 skland 命令放行 → group.* 放行 → 未在白名单冷默忽略 → 在白名单放行
