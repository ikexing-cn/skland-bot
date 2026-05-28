# Database Layer

> DB 层：schema 定义、create-vs-set、id 类型陷阱、Observer 模式

## create() 返回整条记录

```ts
const newId = await ctx.database.create('skland_account', { ... })
// newId = { id: 1, user_id: '...', ... }  ← 整条记录！
await ctx.database.create('skland_account_endfield', {
  account_id: newId.id,  // ← 用 .id，不是整个对象
})
```

## upsert 陷阱

`upsert` 回调形式可能导致硬 INSERT，触发 UNIQUE 约束。用 `get` + `set`/`create` 替代。

## id 字段类型

`user.id` 在 SQLite 中是 INTEGER，但 Milky 返回的 `session.userId` 是 string。读取时用 `String(user.id)` 显式转换，避免 `number.startsWith()` 报错。

## 字段名不要带点

```ts
// ✅ ctx.model.extend('user', { skland_token: 'text' })
// ❌ ctx.model.extend('user', { user.skland_token: 'text' })
```

## 主键声明

```ts
ctx.model.extend('skland_account', {
  id: { type: 'unsigned', nullable: false },
}, {
  autoInc: true,
  primary: 'id',
})
```

## skland_group 表

`group_id` 存储 `'milky:925260171'` 格式。

## skland_permission 已删除

权限改为 Koishi 原生 `authority`：`user.authority = 4` 管理员，`= 1` 普通用户。

## Observer 模式（后续优化）

```ts
// ❌ 手动 get/set — 多次 DB 调用
const [u] = await ctx.database.get('user', userId, ['skland_token'])
await ctx.database.set('user', userId, { skland_token: newValue })

// ✅ Observer — 自动脏追踪 + 批量写入
await session.observeUser(['skland_token'])
session.user.skland_token = newValue
```

项目当前仍用手动模式，Observer 是优化方向。
