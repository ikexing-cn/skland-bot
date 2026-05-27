# Milky 协议对接（koishi-plugin-adapter-milky）

## 连接配置

```yaml
# koishi.yml
plugins:
  adapter-milky:
    endpoint: http://127.0.0.1:3010
```

适配器将 `endpoint` 的 host 转换为 WebSocket：

```
http://127.0.0.1:3010 → ws://127.0.0.1:3010/event
```

## 会话数据

### session.userId

Milky 适配器设置 `session.userId = String(body.data.sender_id)`，**裸 QQ 号**（无平台前缀）。例如 `'825802847'`。

### session.guildId

群聊消息：`session.guildId = String(body.data.peer_id)`，也是裸 QQ 群号。
私聊消息：`session.guildId` 为 `undefined`。

### session.isDirect

```javascript
session.isDirect = body.data.message_scene !== "group"
// true = 私聊, false = 群聊
```

## 消息发送

适配器通过 HTTP POST 发送消息，端点名与字段名需匹配 Milky 协议：

```javascript
// Internal 类中的定义
sendPrivateMessage(userId, segments) => POST /api/send_private_message { user_id, message }
sendGroupMessage(groupId, segments)  => POST /api/send_group_message    { group_id, message }
```

字段名是 `message`（不是 `segments`），值为 segments 数组：

```json
{
  "user_id": 825802847,
  "message": [{"type": "text", "data": {"text": "hello"}}]
}
```

## 连接状态

WsClient 启动后自动重试，默认 `retryInterval = 5000ms`，`retryTimes = 6`，`retryLazy = 60000ms`。
