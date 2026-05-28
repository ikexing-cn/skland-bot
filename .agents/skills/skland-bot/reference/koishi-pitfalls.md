# Koishi Pitfalls

> Koishi 框架陷阱：hidden、Observer、authority、async/emit、createCommand

## `cmd.hidden()` 不存在

```ts
// ❌ Koishi 4.18 没有此方法
cmd.hidden()
// ✅ 设 config
cmd.config.hidden = true
```

## `session.user` 是 Observer，不能覆盖

```ts
// ❌ 覆盖 → $update/$merge 报错
session.user = { authority: 4 }
// ✅ 用原生 API
await session.observeUser(['authority'])
```

## `help/command` 不能用 async

`emit` 不等 async handler。同步操作（如 `command.children.length = 0`）必须放在第一个 `await` 前。

```ts
// ✅ 先同步，再异步
command.children.length = 0  // 必须在 await 前
const data = await fetchDB() // 之后可以 await
```

## Authority 权限

```ts
cmd.config.authority = 3  // 管理员命令，Koishi 自动拦截 + help 过滤
// 用户命令不设 authority，handler 自检 token
```

授权：
```ts
await ctx.database.set('user', userId, { authority: 4 })  // 管理员
await ctx.database.set('user', userId, { authority: 1 })  // 普通
```

## ctx.plugin 与 reusable

`Bot.reusable = true` → `ctx.plugin()` 不立即构造，推入 `forkables`。确保 http 服务在 koishi.yml 中先加载。

## cmd.before() 不接受事件名

```ts
// ❌ cmd.before('execute', cb)
// ✅ cmd.before(cb)
```

## i18n

```ts
// ❌ ctx.i18n.get(key) 可能返回对象
// ✅ session.text([key, fallback])
```

## Context Scoping

`$commander` 是 scoped 服务，命令应注册在 root 上下文（或确保 ctx 正确）。
