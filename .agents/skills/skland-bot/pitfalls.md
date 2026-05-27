# 踩坑总汇

## Koishi 框架

### `cmd.hidden()` 不存在
```ts
// ❌ Koishi 4.18 没有 .hidden() 方法
cmd.hidden()

// ✅ 直接设 config
cmd.config.hidden = true
```

### `help/command` 事件不能用 async
`session.app.emit()` **不等** async handler 返回就继续执行。
```ts
// ❌ await 期间 Koishi 已渲染完输出
;(ctx as any).on('help/command', async (output, command, session) => {
  const data = await fetchDB() // ← 太晚
  output.push(data)
})

// ✅ 同步操作在 await 之前
;(ctx as any).on('help/command', (output, command, session) => {
  command.children.length = 0  // 阻塞默认渲染
})
```

### `session.user` 是 Observer 对象，不能覆盖
```ts
// ❌ 覆盖 Observer → 后续调 $update/$merge 报错
session.user = { authority: 4 }

// ✅ 用 Koishi 原生 API
await session.observeUser(['authority'])
```

### Milky 不填充 `session.user.authority`
Milky adapter 只传 `id` 和 `avatar`，不传 `authority`。
```ts
// ✅ 前置中间件加载
ctx.middleware(async (session, next) => {
  await session.observeUser(['authority'])
  return next()
}, true)
```

### `cmd.config.authority` 自动拦截命令
```ts
cmd.config.authority = 3    // 需要 authority >= 3 才能执行
// Koishi 自动拦截 + help 自动过滤，不需要手写权限检查
```

## 森空岛 API

### 图片发送
```ts
// ❌ CQ 码 Milky 不认
`[CQ:image,file=base64://${base64}]`

// ✅ 用 Koishi h 函数（Milky encoder 自动转换）
h.image(`data:image/png;base64,${base64}`)
```

### scanCode 踩坑
1. `scan_status` 确认后返回 `scanCode`（**不是** token）
2. `token_by_scan_code` 端点用 `v1`（不是 `v2`）
3. 每次 poll 都返回**新** scanCode，拿到第一个就立刻使用
4. scanCode → token → grant → cred（和手机号登录共享后续流程）

### scanStatus 中间态
```json
// 未扫: {"msg":"未扫码","status":100}
// 已扫: {"data":{"scanCode":"..."},"msg":"OK","status":0}  ← status 也是 0
```

## 权限系统

### 自建权限 → Koishi authority
- ~~`permission.ts` (137行)~~ → 已删除
- ~~`skland_permission` 表~~ → 已删除
- ~~`grantPermission/revokePermission`~~ → 直接 `db.set('user', id, { authority: 4 })`
- 管理员命令：`authority: 3`，Koishi 自动拦截 + help 隐藏
- 用户命令：无 authority 限制，handler 自己检查 token 存在性

### 授权命令
```
/skland admin grant 825802847    → authority=4
/skland admin revoke 825802847   → authority=1
/skland admin perms 825802847    → 查看 authority 等级
```

## 代码模式

### getEncryptionKey helper（替代 9 处重复）
```ts
import { getEncryptionKey } from '../config'
const encKey = getEncryptionKey(ctx)
```

### resolveAuthAndBindings（替代 4 处重复）
```ts
import { resolveAuthAndBindings } from '../skland/auth'
const pipeline = await resolveAuthAndBindings(rawToken)
// pipeline.auth, pipeline.bindings, pipeline.accounts
```

### saveBinding（bind + login 共享）
```ts
import { saveBinding } from './utils'
await saveBinding(ctx, userId, token, accounts, { titleLine: '登录成功！' })
```

## 登录流程

### 手机号登录
```
send_phone_code(phone)         → SMS
tokenByPhoneCode(phone, code)  → token
resolveAuthAndBindings(token)  → cred + bindings
saveBinding(...)               → DB + 权限
```

### 扫码登录
```
genScanLogin()           → scanId, scanUrl
getScanStatus(scanId)    → poll 直到 scanCode 出现
tokenByScanCode(scanCode) → token  (v1!)
resolveAuthAndBindings(token) → cred + bindings
saveBinding(...)         → DB + 权限
```
