# @koishijs/plugin-help 定制

## 事件触发时机

`showHelp()` 的执行顺序：

1. 构建标题行 → `output.push(...)`
2. 描述文本
3. 别名列表
4. **`session.app.emit(session, "help/command", output, command, session)`**
5. Usage 文本
6. 选项列表
7. 示例列表
8. **`formatCommands(".subcommand-prolog", session, command.children, config)`** → 子命令列表
9. Return `output.join("\n")`

关键：**子命令在第 8 步才加入 output**，`help/command` 事件在第 4 步触发时 subcommand 还不存在。

## 子命令渲染

`formatCommands()` 通过 `command.children` 获取子命令列表：

```javascript
children = Array.from(getCommands(session, children, options.showHidden))
```

`getCommands` 递归逻辑：

```javascript
function* getCommands(session, commands, showHidden) {
  for (const command of commands) {
    if (!showHidden && session.resolve(command.config.hidden)) continue
    if (command.match(session) && Object.keys(command._aliases).length) {
      yield command
    } else {
      yield* getCommands(session, command.children, showHidden)
    }
  }
}
```

**无别名的命令会被展开**（递归进入其 children）。因此中间层父命令（如 `skland.admin`）如果没有别名，子命令（如 `skland.admin.list`）会直接显示。

## 手动接管子命令列表

由于 `help/command` 事件在子命令渲染**之前**触发，需要：

1. 清空 `command.children` 阻止内置渲染
2. 手动构建子命令列表推入 output
3. 恢复 `command.children`

```typescript
;(ctx as any).on('help/command', (output, command, session) => {
  if (command.name !== 'skland') return

  // 清空 children（同步操作，必须在第一个 await 前）
  command._savedChildren = command._savedChildren || [...command.children]
  command.children.length = 0

  // 手动构建子命令
  output.push('可用的子指令有：')
  for (const sub of filtered) {
    output.push(`  /${sub.name.replace(/\./g, ' ')}`)
    const desc = session.text([`commands.${sub.name}.description`, ''])
    if (desc) output.push(`    ${desc}`)
    if (sub.aliases.length) output.push(`    [别名：${sub.aliases.join('、')}]`)
  }
})
```

**⚠ 禁止在 handler 中使用 `await`**（`emit` 不等待 async handler，使用 `await` 会导致输出在 handler 恢复前就已发送）。

## 描述文本获取

```typescript
// ✅ 正确方式
const desc = session.text([`commands.${sub.name}.description`, ''])

// ❌ 错误方式（返回对象）
const desc = String(ctx.i18n.get(key))
```

## 可用 hook 一览

| Hook | 参数 | 时机 |
|------|------|------|
| `help/command` | `(output, command, session)` | 子命令渲染前 |
| `help/option` | `(line, option, command, session)` | 每行选项渲染时 |
