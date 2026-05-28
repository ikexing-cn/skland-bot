# Help System

> help 定制：事件时机、子命令接管、formatCmd

## 事件触发顺序

```
showHelp():
  1. 标题行
  2. 描述
  3. 别名
  4. help/command 事件 ← 我们接管这里
  5. Usage
  6. 选项
  7. 示例
  8. formatCommands(children)  ← 默认子命令渲染
  9. join('\n')
```

## 接管子命令列表

```ts
;(ctx as any).on('help/command', (output, command, session) => {
  if (command.name !== 'skland') return

  // 保存 + 清空 children（同步，必须在 await 前）
  command._savedChildren = command._savedChildren || [...command.children]
  command.children.length = 0  // 阻止默认 formatCommands

  // 手动渲染
  for (const child of userCmds) {
    output.push(`  /${child.name.replace(/\./g, ' ')}`)
    const desc = session.text([`commands.${child.name}.description`, ''])
    if (desc) output.push(`    ${desc}`)
  }
})
```

## 注意事项

- **禁止在 handler 中用 `await`** — `emit` 不等 async handler
- 描述用 `session.text([...])` 不用 `ctx.i18n.get()`
- `hidden: true` 的命令默认不显示（`help -H` 可见）
- 无别名的父命令会被展开，子命令直接显示
