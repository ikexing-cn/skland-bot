# 数据库层踩坑

## ctx.database.create() 返回整条记录

```typescript
const newId: any = await ctx.database.create('skland_account', { ... })
// newId = { id: 1, user_id: '...', account_key: '...', ... }  // 整条记录！
```

**错误用法**：
```typescript
// ❌ newId 是对象，不是数字
await ctx.database.create('skland_account_endfield', {
  account_id: newId,  // ← 传入了整个对象！
  uid: '...',
})
```

**正确用法**：
```typescript
// ✅ 使用 .id
await ctx.database.create('skland_account_endfield', {
  account_id: newId.id,  // ← 只传 id
  uid: '...',
})
```

## upsert 回调形式的 UNIQUE 约束问题

```typescript
// ⚠ 回调形式可能导致硬 INSERT，触发 UNIQUE 约束错误
await ctx.database.upsert('user', () => [{
  id: userId,
  skland_token: tokenEnc,
}])
```

**解决方案**：改用 `set` + `create`：

```typescript
const existing = await ctx.database.get('user', userId, ['skland_token'])
if (existing.length) {
  await ctx.database.set('user', userId, { skland_token: tokenEnc })
} else {
  await ctx.database.create('user', { id: userId, skland_token: tokenEnc })
}
```

## 表定义注意事项

### 字段名不要带点

```typescript
// ✅ 正确
ctx.model.extend('user', {
  skland_token: 'text',
})

// ❌ 错误（编译不报错但运行时异常）
ctx.model.extend('user', {
  user.skland_token: 'text',
})
```

### id 字段类型

Koishi 内置 `user.id` 是 `'unsigned'`（数字），但 Milky adapter 返回的 `session.userId` 是字符串。写入时：

```typescript
// Koishi ORM 会自动转换类型
await ctx.database.set('user', userId, { ... })  // userId 是字符串，OK
```

### 主键声明

```typescript
ctx.model.extend('skland_account', {
  id: { type: 'unsigned', nullable: false },
  // ... 其他字段
}, {
  autoInc: true,
  primary: 'id',
})
```

## skland_group 表

```typescript
ctx.model.extend('skland_group', {
  id: { type: 'unsigned', nullable: false },
  group_id: 'string',
  group_name: 'string',
  added_by: 'string',
  created_at: 'integer',
}, {
  autoInc: true,
  primary: 'id',
})
```

`group_id` 存储完整格式如 `'milky:925260171'`。
