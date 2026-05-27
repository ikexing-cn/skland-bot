# 森空岛认证流程

## Token 获取

### 方式一：网页版（推荐）

1. 浏览器打开 `https://www.skland.com`（**不是** `web.skland.com`，后者已被 DNS 污染/下线）
2. 登录鹰角通行证
3. F12 → Network → 搜索 `grant`
4. 找 POST `as.hypergryph.com/user/oauth2/v2/grant` 请求
5. 查看 **Request Body**（不是 Response）中的 `"token"` 字段值

### 方式二：手机 App

- 森空岛 App → 我的 → 设置 → 复制通行证 Token
- 部分版本可能没有复制按钮，需要用抓包工具（HTTPCanary / PCAPdroid）

**注意**：Android 14+ 对用户证书的限制导致 MITM 可能失效，需要 root 或使用 HTTPCanary。

## 两步 OAuth 流程

```
Step 1: Token → 授权码 (code)
  POST https://as.hypergryph.com/user/oauth2/v2/grant
  Body: { "token": "<user_token>", "appCode": "4ca99fa6b56cc2ba", "type": 0 }
  Response: { "status": 0, "data": { "code": "<auth_code>" } }

Step 2: 授权码 → cred + signToken
  POST https://zonai.skland.com/web/v1/user/auth/generate_cred_by_code
  Body: { "kind": 1, "code": "<auth_code>" }
  Response: { "code": 0, "data": { "cred": "<cred>", "token": "<sign_token>" } }
```

**输出**：
- `cred`：API 请求头中的身份凭证
- `signToken`：HMAC-SHA256 签名密钥

## 签名算法

```
sign = MD5( HMAC-SHA256( signToken, path + body + timestamp + headerCA_json ) )
```

其中：
- `path`：URL 路径（不含域名和 query string）
- `body`：JSON 字符串（无空格），GET 请求为空字符串
- `timestamp`：当前 Unix 时间戳（减 2 秒防时钟偏移）
- `headerCA`：JSON 对象，包含 `platform`、`timestamp`、`dId`、`vName`

## 签名 Profile

| field | default (方舟) | endfield |
|-------|----------------|----------|
| platform | `"1"` | `"3"` |
| vName | `"1.5.1"` | `"1.0.0"` |
| dId | 随机 UUID (base64) | `""`（空字符串） |

## 加密存储

Token 在 DB 中以 AES-256-GCM 加密存储：

```typescript
// 加密
encrypt(plaintext, keyHex)
// 格式: "iv_base64:tag_base64:ciphertext_base64"

// 解密
decrypt(ciphertext, keyHex)
```

密钥配置：
```yaml
./lib:
  encryptionKey: "64位hex字符串"   # 32 bytes = 64 hex chars
```

## Token 输入兼容

bind 命令支持三种输入格式：

| 格式 | 示例 | 说明 |
|------|------|------|
| 标准 Token | `WTr8Px...` | 直接走两步 OAuth |
| cred:signToken | `cred值:signToken值` | 跳过 OAuth，直接存储 |
| base64 长 token | `ZHQteyJ...` | 解码检查格式后存储 |

## 签到的响应码

| code | 含义 |
|------|------|
| 0 | 成功（含奖励） |
| 10001 | 今日已签到 |
| 其他 | 失败，查看 message 字段 |

## 手机号 + 验证码登录

```
Step 1: 发送短信验证码
  POST https://as.hypergryph.com/general/v1/send_phone_code
  Headers: Content-Type, X-DeviceId, X-DeviceModel(Chrome), X-DeviceType(7), X-OSVer(Linux)
  Body:   { "phone": "13800138000", "type": 2 }
  Resp:   { "msg": "OK", "status": 0, "type": "A" }

Step 2: 验证码 → Token
  POST https://as.hypergryph.com/user/auth/v2/token_by_phone_code
  Headers: 同 Step 1
  Body:   { "phone": "13800138000", "code": "123456", "appCode": "4ca99fa6b56cc2ba" }
  Resp:   { "data": { "token": "..." }, "msg": "OK", "status": 0 }
  Err:    { "msg": "登录失败，手机号码或验证码错误", "status": 101 }

Step 3: 同 OAuth Step 1（grant → code）
Step 4: 同 OAuth Step 2（code → cred + signToken）
```

## 扫码登录

```
Step 1: 生成扫码会话
  POST https://as.hypergryph.com/general/v1/gen_scan/login
  Headers: 同设备 Headers
  Body:   { "appCode": "4ca99fa6b56cc2ba" }
  Resp:   { "data": { "scanId": "...", "scanUrl": "hypergryph://scan_login?scanId=..." }, "status": 0 }

Step 2: 轮询扫码状态（每 3 秒一次）
  GET https://as.hypergryph.com/general/v1/scan_status?scanId={scanId}
  Resp(未扫): { "msg": "未扫码", "status": 100, "type": "A" }
  Resp(已扫): { "data": { "scanCode": "..." }, "msg": "OK", "status": 0, "type": "A" }

Step 3: scanCode → Token（⚠️ 注意：v1 不是 v2）
  POST https://as.hypergryph.com/user/auth/v1/token_by_scan_code
  Body:   { "scanCode": "...", "appCode": "4ca99fa6b56cc2ba" }
  Resp:   { "data": { "token": "..." }, "status": 0 }

Step 4: 同 OAuth Step 1（grant → code）
Step 5: 同 OAuth Step 2（code → cred + signToken）
```

## 登录踩坑记录

1. **设备 Headers 必须带** — `send_phone_code` 和 `gen_scan/login` 需要 X-DeviceId / X-DeviceModel / X-DeviceType / X-OSVer，否则可能拒绝请求。
2. **scanCode 不是 token** — `scan_status` 确认后返回的是 `scanCode`（不是 `token`），需要用 `/v1/token_by_scan_code` 再兑换一次才拿到 token。
3. **scanCode 每次轮询不同** — 确认后每次 poll 都返回新的 scanCode，只在首次拿到时调用，调用后就清除定时器。
4. **版本号别搞错** — `token_by_phone_code` 用 `v2`，`token_by_scan_code` 用 `v1`。
5. **扫码超时** — 1 分钟后自动停止轮询并清理。验证码也是 1 分钟过期。`/skland login-qr` 返回空字符串（消息通过 `bot.sendMessage` 异步发送）。
6. **图片发送用 Koishi h 函数** — `h.image(url)` 而非 CQ 码或原始 Milky segment，让 Milky adapter 的 encoder 自动转换。
