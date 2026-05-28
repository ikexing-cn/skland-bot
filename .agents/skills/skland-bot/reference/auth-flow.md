# Auth Flow

> 森空岛 API：OAuth、手机号登录、扫码登录、scanCode 踩坑

## OAuth 两步兑换

```
Token → POST /user/oauth2/v2/grant → code
code  → POST /web/v1/user/auth/generate_cred_by_code → cred + signToken
```

## Token 输入兼容

| 格式 | 说明 |
|------|------|
| 标准 Token | 直接走两步 OAuth |
| `cred:signToken` | 跳过 OAuth |
| base64 长 token | 解码 `dt-{...}` 检查格式后存储 |

## 加密存储

AES-256-GCM：`"iv_base64:tag_base64:ciphertext_base64"`

## 签名

```
sign = MD5(HMAC-SHA256(signToken, path + body + timestamp + headerCA_json))
```

| field | default (方舟) | endfield |
|-------|----------------|----------|
| platform | `"1"` | `"3"` |
| vName | `"1.5.1"` | `"1.0.0"` |
| dId | 随机 UUID | `""` |

## 签到响应码

| code | 含义 |
|------|------|
| 0 | 成功 |
| 10001 | 已签到 |

## 手机号登录

```
send_phone_code(phone)            → POST /general/v1/send_phone_code
tokenByPhoneCode(phone, code)     → POST /user/auth/v2/token_by_phone_code  (v2!)
resolveAuthAndBindings(token)     → grant → cred
saveBinding(...)                  → DB
```

## 扫码登录

```
genScanLogin()                    → POST /general/v1/gen_scan/login
getScanStatus(scanId)             → poll /general/v1/scan_status
tokenByScanCode(scanCode)         → POST /user/auth/v1/token_by_scan_code  (v1!)
resolveAuthAndBindings(token)     → grant → cred
saveBinding(...)                  → DB
```

## scanCode 踩坑

1. `scan_status` 确认后返回 **`scanCode`**（不是 token）
2. `token_by_scan_code` 用 **`v1`**（不是 `v2`）
3. 每次 poll 返回**新** scanCode，拿到第一个就立即用
4. scanStatus 已扫状态也是 `status: 0`（和"未扫码"的 100 区分）

## 图片发送

```ts
// ❌ CQ 码 Milky 不认
`[CQ:image,file=base64://${base64}]`

// ✅ Koishi h 函数（Milky encoder 自动转换）
h.image(`data:image/png;base64,${base64}`)
```
