# skland-bot

> 森空岛签到 QQ 机器人 · 100% vibe-coded

基于 [Koishi](https://koishi.chat) + [Milky](https://github.com/SaltifyDev/milky) (LLBot) 协议。

## 功能

- 🔄 **自动签到** — 明日方舟、终末地每日签到
- 🔑 **Token 绑定** — 鹰角通行证 Token 一键绑定
- 📱 **手机号登录** — 短信验证码登录，无需手动抓 Token
- 📷 **扫码登录** — 森空岛 App 扫码自动登录
- 👥 **多账号管理** — 子账号开关、分组签到
- ⏰ **定时签到** — 每天指定时间自动执行
- 🛡️ **群组白名单** — 控制哪些群可以使用指令

## 快速开始

## 前置条件

1. LLBot（LuckyLilliaBot）已运行，Milky HTTP API 在 `127.0.0.1:3010`
2. Node.js >= 22
3. pnpm

## 安装

```bash
pnpm install
```

## 配置

复制 `koishi.example.yml` → `koishi.yml`：

```yaml
prefix: /
plugins:
  database-sqlite:
    path: data/koishi.db
  http: {}
  help: {}
  ./lib:
    encryptionKey: <64位hex密钥>
    adminUsers:
      - 'milky:<你的QQ号>'
    signTime: '04:00'
```

生成加密密钥：
```bash
openssl rand -hex 32
```

## 启动

```bash
pnpm run dev
```

## 命令

## 用户命令

| 命令 | 别名 | 说明 |
|------|------|------|
| `/skland sign [game]` | 签到 | 执行每日签到 |
| `/skland bind <token> [game]` | 绑定 | 绑定鹰角通行证 Token（仅私聊） |
| `/skland login-phone <input>` | 手机登录 | 手机号+验证码登录 |
| `/skland login-qr` | 扫码登录 | 扫码自动登录 |
| `/skland unbind [game]` | 解绑 | 解绑 Token |
| `/skland accounts` | 子账号 | 列出所有子账号 |
| `/skland toggle <index>` | - | 开关指定子账号 |
| `/skland refresh` | 刷新 | 从森空岛同步角色列表 |
| `/skland status` | 签到状态 | 查看绑定概况 |

## 管理员命令（仅管理员可见）

| 命令 | 说明 |
|------|------|
| `/skland admin list` | 列出所有绑定用户 |
| `/skland admin add <qq> <token>` | 帮他人绑定 |
| `/skland admin del <qq>` | 删除用户数据 |
| `/skland admin signall` | 为所有用户执行签到 |
| `/skland admin grant <qq>` | 授予管理员 |
| `/skland admin revoke <qq>` | 撤销管理员 |
| `/skland admin perms <qq>` | 查看用户权限 |
| `/skland admin health` | 健康检查 |

## 架构

```
src/
├── index.ts           ← 插件入口
├── command/           ← 命令注册 + 工厂
├── database/          ← 表定义
├── skland/            ← 森空岛 API（认证、签到、登录）
├── handlers/          ← 业务逻辑
├── config.ts          ← 配置 + helpers
└── crypto.ts          ← AES-256-GCM
```

详见 `.agents/skills/skland-bot/architecture.md`。

## 开发

```bash
pnpm run build   # 编译
pnpm run lint    # 代码检查
pnpm run dev     # 开发模式运行
```

## License

MIT
