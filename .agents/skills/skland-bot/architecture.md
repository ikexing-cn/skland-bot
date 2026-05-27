# 项目架构决策

## 分层结构

```
src/
├── index.ts           ← 插件入口：Bot + DB + 命令 + 中间件 + help 事件
├── command/
│   ├── factory.ts     ← createCommand() 工厂（组合式，注入 authority/scope）
│   └── commands.ts    ← 所有命令注册
├── database/
│   └── schema.ts      ← 所有表定义
├── skland/
│   ├── types.ts       ← API 响应类型
│   ├── auth.ts        ← getCredAndSignToken + resolveAuthAndBindings
│   ├── sign.ts        ← computeSign + signedRequest
│   ├── api.ts         ← 所有 API 调用
│   ├── parser.ts      ← 绑定解析 → account_key
│   └── weblogin.ts    ← 手机号/扫码登录 API
├── handlers/
│   ├── utils.ts       ← saveBinding() 共享绑定逻辑
│   ├── login.ts       ← 登录状态机
│   └── *.ts           ← 各业务 handler
├── config.ts          ← 配置 schema + getEncryptionKey/getSignTime
└── crypto.ts          ← AES-256-GCM
```

## createCommand 组合式设计

```typescript
createCommand(ctx, {
  name: 'skland.sign',
  aliases: ['签到'],
  description: '执行签到',
  authority: 3,          // 管理员命令用 3，用户命令不设
  scope: 'both',         // 'private' | 'both'
  hidden: true,          // Koishi help 中隐藏（群组命令等）
  args: '[game]',
  usage: ['game 可选: arknights / endfield'],
  example: ['/skland sign'],
  handler: (session, [game]) => signHandler(...),
})
```

工厂内部：
1. `ctx.command(name + args, description)` 注册
2. `cmd.alias(alias)` 注册别名
3. `cmd.config.authority = N` → Koishi 自动拦截 + help 过滤
4. `cmd.config.hidden = true` → help 中隐藏
5. `cmd.before()` 注册 scope 检查（'private' → 群聊拦截）

## 权限系统

**已删除自建权限系统，切换到 Koishi 原生 `authority`**。

```
authority >= 3  → 管理员
authority 1     → 普通用户（默认）
```

- 用户命令：无 `authority` 限制，handler 自己检查 token 存在性
- 管理员命令：`authority: 3`，Koishi 自动拦截 + help 过滤
- 授权：`/skland admin grant <qq>` → `db.set('user', id, { authority: 4 })`
- 启动 seed：`adminUsers` 配置 → 自动 `db.set('user', id, { authority: 4 })`

## 子账号分表

```
skland_account              ← 基表（公共字段）
├── id, user_id, account_key, app_code, app_name, nick, channel, type, enabled

skland_account_attendance   ← 方舟专用子表
├── account_id (FK), uid, channel_master_id

skland_account_endfield     ← 终末地专用子表
├── account_id (FK), role_id, server_id
```

**扩展性**：支持新游戏只需新增子表，不改动基表。

## 群组白名单

中间件按序检查：

```
1. 非 skland 命令 → 放行
2. skland.group.* → 放行
3. 群聊 + 未在白名单 → 静默忽略
4. 群聊 + 在白名单 → 放行
```

## 命令可见性

- 用户命令：`/skland help` 列出所有用户命令
- 管理员命令：Koishi help 插件自动按 `authority` 过滤
- 隐藏命令：`hidden: true` + `help -H` 可见
- help 事件：自建 `help/command` handler 格式化子命令列表（同步操作，禁用 async）

## 共享 helper

| 函数 | 位置 | 消除重复 |
|------|------|---------|
| `getEncryptionKey(ctx)` | `config.ts` | 9 处 `(ctx.config as any)` |
| `resolveAuthAndBindings(token)` | `skland/auth.ts` | 4 处 auth→bindings→parse |
| `saveBinding(...)` | `handlers/utils.ts` | bind + login 两处绑定逻辑 |

## 加密密钥配置

```yaml
./lib:
  encryptionKey: "64位hex字符串"   # 32 bytes = 64 hex chars
  adminUsers: ["milky:xxx"]       # 管理员 QQ 号（含平台前缀）
  signTime: "04:00"               # 定时签到时间
```

通过 `getEncryptionKey(ctx)` 统一读取，fallback 到 `process.env.SKLAND_ENCRYPTION_KEY`。
