# Koishi 核心陷阱

## ctx.plugin(Class, config) 与 reusable

Bot 适配器类 (`MilkyBot`) 继承了 `Bot` 基类，而 `Bot.reusable = true`。

```javascript
// Bot 基类定义
Bot.reusable = true
```

当 `reusable = true` 时：

- `ctx.plugin(MilkyBot, config)` 不会立即调用构造函数
- `apply` 方法被推入 `forkables` 数组
- `ForkScope.start()` 中才执行 forkables
- 如果 `ready` 条件不满足（依赖服务未就绪），forkables 不会执行

**解决方案**：在 `koishi.yml` 中加载 adapter，或者在我们的插件 `apply()` 中用 `ctx.plugin(MilkyBot, config)` 加载（需要 http 服务提前就绪）。

```yaml
# koishi.yml
plugins:
  http: {}           # http 服务必须提前加载
  ./lib: {}          # 我们的插件
```

我们的 `index.ts` 中：
```typescript
ctx.plugin(MilkyBot as any, {  // 需要 as any 绕过 ts 类型
  endpoint: 'http://127.0.0.1:3010',
})
```

## cmd.before() 不接受事件名

**关键**：`Command.before()` 直接接受回调函数，不接受 `'execute'` 事件名。

```typescript
// ❌ 错误
cmd.before('execute', async (argv) => { ... })

// ✅ 正确
cmd.before(async (argv) => { ... })
```

错误写法会将 `'execute'` 字符串作为回调推入 `_checkers` 数组，执行时 `validator.call` 报错 `TypeError: validator.call is not a function`。

## emit vs parallel

`ctx.emit()` 会同步调用事件处理函数，**不等待 async 处理函数**。`ctx.parallel()` 会等待所有处理函数完成。

Help 插件使用 `emit` 触发 `help/command`：
```javascript
session.app.emit(session, "help/command", output, command, session);
// ↑ 不等 async handler，直接继续执行
```

这意味着如果在 `help/command` handler 中有 `await`，后续代码执行（如 `formatCommands`）会在 handler 的 `await` 等待时就已经运行。

**解决方案**：handler 中所有同步操作必须在第一个 `await` 之前完成。

```typescript
// ✅ 正确：先同步操作，再异步
;(ctx as any).on('help/command', async (output, command, session) => {
  command.children.length = 0  // 同步，必须在 await 前
  const data = await someAsync()  // 异步
  // ...
})
```

## ctx.i18n.define locale

```typescript
// ✅ 正确：空字符串表示默认 locale
ctx.i18n.define('', { 'commands.xxx.description': 'value' })

// ⚠ zh-CN 可能不匹配
ctx.i18n.define('zh-CN', { ... })
```

## Context Scoping

`$commander` 是 scoped 服务（`scoped: true`），每个子上下文有独立的 commander 实例。

```typescript
ctx.$commander._commandList.push(cmd)  // 只影响当前 ctx
```

如果命令注册在我们的 ctx 上，但 session 来自 bot（子上下文），命令查找会失败。**解决方案**：在 root 上下文注册命令：

```typescript
const root = ctx.root
root.command('skland', ...)
```

## i18n 读取

```typescript
// ❌ ctx.i18n.get() 可能返回对象
String(ctx.i18n.get(key))

// ✅ session.text() 直接返回字符串
session.text([`commands.${name}.description`, ''])
```
