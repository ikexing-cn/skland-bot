# 项目架构决策

## 分层结构

```
src/
├── index.ts           ← 插件入口：Bot + DB + 命令 + 中间件 + 事件
├── command/
│   ├── factory.ts     ← createCommand() 工厂（组合式）
│   └── registry.ts    ← 命令元信息注册表
├── database/
│   ├── schema.ts      ← 所有表定义
│   └── permission.ts  ← 权限系统（树状继承）
├── skland/
│   ├── types.ts       ← API 响应类型（零 any）
│   ├── auth.ts        ← getCredAndSignToken
│   ├── sign.ts        ← computeSign + signedRequest
│   ├── api.ts         ← 所有 API 调用
│   └── parser.ts      ← 绑定解析 → account_key
├── handlers/          ← 纯业务逻辑
└── crypto.ts          ← AES-256-GCM
```

## createCommand 组合式设计

类似 Vue3 composable，一次调用完成所有注册：

```typescript
createCommand(ctx, {
  name: 'skland.sign',
  aliases: ['签到', '森空岛签到'],
  description: '执行签到',
  permission: 'skland.sign',
  scope: 'both',            // 'private' | 'both'
  args: '[game]',
  usage: ['game 可选: arknights / endfield'],
  example: ['/skland sign', '/skland sign arknights'],
  children: [
    { aliases: ['明日方舟签到'], handler: ... },
    { aliases: ['终末地签到'], handler: ... },
  ],
  handler: (session, [game]) => signHandler(...),
})
```

工厂内部完成：
1. `ctx.command(name + args, description)` 注册主命令
2. `cmd.alias(alias)` 注册别名（不创建独立命令）
3. `cmd.usage()` / `cmd.example()` 注册用法和示例
4. `cmd.before()` 注册 scope 检查和权限检查
5. `registerMeta()` 写入元信息表（供 help 格式化）

## 权限树

```
admin
├── manage_users
├── signall
├── basic
│   ├── skland.sign
│   ├── skland.bind
│   ├── skland.toggle
│   ├── skland.unbind
│   ├── skland.accounts
│   ├── skland.refresh
│   └── skland.status
```

通过 `checkPermission(db, userId, permission)` 递归检查父权限。

```typescript
// 继承解析逻辑
for (const [parent, children] of Object.entries(PERMISSION_TREE)) {
  if (children.includes(permission)) {
    if (await checkPermission(db, userId, parent)) return true
  }
}
```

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
1. 群聊 + 非 skland 命令 → 放行
2. 群聊 + skland.group.* → 放行
3. 群聊 + 未在白名单 → 静默忽略（不返回任何内容）
4. 群聊 + 在白名单 → 放行
```

## 命令可见性控制

`help skland` 显示用户命令。`help skland admin` 显示管理员命令（对所有用户隐藏，需要主动访问）。

在 `help/command` 事件中用 `filter` 过滤 `skland.admin.` 开头的命令。

## 加密密钥配置

```yaml
./lib:
  encryptionKey: "xxx"       # 32 bytes hex
  adminUsers: ["milky:xxx"]  # 裸 QQ 号（配置中含平台前缀，seed 时自动去掉）
```

所有 handler 通过 `(ctx.config as any)?.encryptionKey` 读取，注意 **没有 `skland` 嵌套层**。
