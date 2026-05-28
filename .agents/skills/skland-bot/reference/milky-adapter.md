# Milky Adapter

> Milky 协议：session 数据、消息发送、authority 注入

## 连接

```
http://127.0.0.1:3010 → ws://127.0.0.1:3010/event
```

## 会话数据

| 字段 | 值 |
|------|-----|
| `session.userId` | 裸 QQ 号（无前缀），如 `'825802847'` |
| `session.guildId` | 群号或 undefined |
| `session.isDirect` | `true` = 私聊, `false` = 群聊 |

## 消息发送

通过 HTTP POST，字段名 `message`（不是 `segments`）：

```json
{
  "user_id": 825802847,
  "message": [{"type": "text", "data": {"text": "hello"}}]
}
```

图片必须用 Koishi `h` 函数，Milky encoder 自动转换：
```ts
h.image(`data:image/png;base64,${base64}`)
// 不能用 CQ 码 `[CQ:image,file=base64://...]`
```

## session.user.authority 不填充

Milky 只传 `id` + `avatar`，**不传 `authority`**。

**修复**：前置中间件从 DB 加载：
```ts
ctx.middleware(async (session, next) => {
  await session.observeUser(['authority'])
  return next()
}, true)
```

## 连接状态

`retryInterval = 5000ms`, `retryTimes = 6`, `retryLazy = 60000ms`。

## 常见 warning

`Message not found` — 引用回复的消息已删除/过期，`.catch()` 已兜底，可忽略。
