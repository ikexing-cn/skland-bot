import type { Context } from 'koishi'
import { h } from 'koishi'
import QRCode from 'qrcode'
import { encrypt } from '../crypto'
import { grantPermission } from '../database/permission'
import { getBindings } from '../skland/api'
import { parseBindings } from '../skland/parser'
import { exchangeTokenForCred, genScanLogin, getScanStatus, sendPhoneCode, tokenByPhoneCode, tokenByScanCode } from '../skland/weblogin'

interface PhoneLoginState {
  phone: string
  userId: string
  channelId?: string
  guildId?: string
  ts: number
}

const pendingPhones = new Map<string, PhoneLoginState>()
const pendingScans = new Map<string, { userId: string, channelId?: string, guildId?: string, scanId: string, interval: ReturnType<typeof setInterval> }>()

const TIMEOUT_MS = 1 * 60 * 1000

export async function phoneLoginHandler(
  ctx: Context,
  userId: string,
  input: string,
  channelId?: string,
  guildId?: string,
): Promise<string> {
  // 判断输入是手机号还是验证码
  const isPhone = /^\d{11}$/.test(input)
  const isCode = /^\d{4,6}$/.test(input)

  if (isPhone) {
    const existing = pendingPhones.get(userId)
    if (existing && Date.now() - existing.ts < TIMEOUT_MS) {
      return `⏳ 你已有正在进行的登录流程（手机号 ${existing.phone}），请直接输入验证码`
    }

    const sendResp = await sendPhoneCode(input)
    if (sendResp.status !== 0) {
      return `❌ 发送验证码失败: ${sendResp.msg}`
    }

    pendingPhones.set(userId, { phone: input, userId, channelId, guildId, ts: Date.now() })

    // 5 分钟后自动清理
    setTimeout(() => {
      pendingPhones.delete(userId)
    }, TIMEOUT_MS)

    return `📱 验证码已发送到 ${input}，请在 5 分钟内回复验证码`
  }

  if (isCode) {
    const state = pendingPhones.get(userId)
    if (!state || Date.now() - state.ts > TIMEOUT_MS) {
      return '❌ 没有进行中的登录流程，请先发送手机号：/skland login-phone <手机号>'
    }

    const tokenResp = await tokenByPhoneCode(state.phone, input)
    if (tokenResp.status !== 0 || !tokenResp.data?.token) {
      if (tokenResp.status === 101) {
        return '❌ 验证码错误，请重新输入'
      }
      return `❌ 登录失败: ${tokenResp.msg}`
    }

    pendingPhones.delete(userId)

    const auth = await exchangeTokenForCred(tokenResp.data.token)
    if (!auth) {
      return '❌ Token 兑换失败，请重试'
    }

    return await bindFromCred(ctx, userId, tokenResp.data.token, auth.cred, auth.signToken)
  }

  return '❌ 请输入手机号或验证码'
}

export async function qrLoginHandler(
  ctx: Context,
  userId: string,
  channelId?: string,
  guildId?: string,
): Promise<string> {
  const genResp = await genScanLogin()
  if (genResp.status !== 0 || !genResp.data?.scanId || !genResp.data?.scanUrl) {
    return `❌ 生成二维码失败: ${genResp.msg}`
  }

  const { scanId, scanUrl } = genResp.data

  const clearExisting = pendingScans.get(userId)
  if (clearExisting) {
    clearInterval(clearExisting.interval)
    pendingScans.delete(userId)
  }

  const interval = setInterval(async () => {
    try {
      const statusResp = await getScanStatus(scanId)
      const log = ctx.logger('skland')
      log.info(`scan_status raw: ${JSON.stringify(statusResp)}`)

      if (statusResp.status === 0 && statusResp.data?.scanCode) {
        clearInterval(interval)
        pendingScans.delete(userId)
        await completeQRLogin(ctx, userId, channelId, guildId, statusResp.data.scanCode)
      }
    }
    catch (e: any) {
      ctx.logger('skland').warn(`QR 轮询异常: ${e.message}`)
    }
  }, 3000)

  pendingScans.set(userId, { userId, channelId, guildId, scanId, interval })

  const buf = await QRCode.toBuffer(scanUrl, {
    type: 'png',
    width: 300,
    margin: 2,
    color: { dark: '#000000', light: '#ffffff' },
  })

  // 清理：5 分钟后停止轮询
  setTimeout(() => {
    const s = pendingScans.get(userId)
    if (s) {
      clearInterval(s.interval)
      pendingScans.delete(userId)
    }
  }, TIMEOUT_MS)

  const base64url = `data:image/png;base64,${buf.toString('base64')}`
  const bot = ctx.bots?.[0]
  if (bot) {
    await bot.sendMessage(
      channelId ?? userId,
      [
        h.image(base64url),
        '📱 请用森空岛 App 扫描二维码登录\n⏰ 有效期 5 分钟',
      ],
      guildId,
    )
  }

  return ''
}

async function completeQRLogin(
  ctx: Context,
  userId: string,
  channelId: string | undefined,
  guildId: string | undefined,
  scanCode: string,
) {
  const send = async (msg: string) => {
    const bot = ctx.bots?.[0]
    if (bot)
      await bot.sendMessage(channelId ?? userId, msg, guildId).catch(() => {})
  }

  // scanCode → token
  const tokenResp = await tokenByScanCode(scanCode)
  if (tokenResp.status === 0 && tokenResp.data?.token) {
    const auth = await exchangeTokenForCred(tokenResp.data.token)
    if (auth) {
      const result = await bindFromCred(ctx, userId, tokenResp.data.token, auth.cred, auth.signToken)
      await send(result)
      return
    }
  }

  await send(`❌ 扫码登录失败: ${tokenResp.msg}`)
}

async function bindFromCred(
  ctx: Context,
  userId: string,
  rawToken: string,
  cred: string,
  signToken: string,
): Promise<string> {
  const bindings = await getBindings(cred, signToken)
  if (bindings.code !== 0) {
    return `❌ 获取绑定列表失败: ${bindings.message ?? ''}`
  }

  const allAccounts = parseBindings(bindings)
  if (!allAccounts.length) {
    return '此账号未绑定任何游戏'
  }

  const encKey: string = (ctx.config as any)?.encryptionKey ?? process.env.SKLAND_ENCRYPTION_KEY ?? ''
  const tokenEnc = encrypt(rawToken, encKey)
  const now = Math.floor(Date.now() / 1000)

  const existing = await ctx.database.get('user', userId, ['skland_token'])
  if (existing.length) {
    await ctx.database.set('user', userId, {
      skland_token: tokenEnc,
      skland_disabled: [],
      skland_created_at: now,
    } as any)
  }
  else {
    await ctx.database.create('user', {
      id: userId,
      skland_token: tokenEnc,
      skland_disabled: [],
      skland_created_at: now,
    } as any)
  }

  for (const acct of allAccounts) {
    const ext = await ctx.database.get('skland_account', {
      user_id: userId,
      account_key: acct.account_key,
    })

    if (ext.length === 0) {
      const newId: any = await ctx.database.create('skland_account', {
        user_id: userId,
        account_key: acct.account_key,
        app_code: acct.app_code,
        app_name: acct.app_name,
        nick: acct.nick,
        channel: acct.channel,
        type: acct.type,
        enabled: true,
        sort_order: 0,
        created_at: now,
        updated_at: now,
      })

      if (acct.type === 'attendance' && acct.uid && acct.channel_master_id) {
        await ctx.database.create('skland_account_attendance', {
          account_id: newId.id,
          uid: acct.uid,
          channel_master_id: acct.channel_master_id,
        })
      }
      else if (acct.type === 'endfield_attendance' && acct.role_id && acct.server_id) {
        await ctx.database.create('skland_account_endfield', {
          account_id: newId.id,
          role_id: acct.role_id,
          server_id: acct.server_id,
        })
      }
    }
    else {
      await ctx.database.set('skland_account', ext[0].id, {
        nick: acct.nick,
        channel: acct.channel,
        updated_at: now,
      })
    }
  }

  // 授予基础权限
  const basicPerms = [
    'skland.sign',
    'skland.bind',
    'skland.toggle',
    'skland.unbind',
    'skland.accounts',
    'skland.refresh',
    'skland.status',
  ]
  for (const perm of basicPerms) {
    await grantPermission(ctx.database, userId, perm, 'system')
  }

  const gameNames = [...new Set(allAccounts.map(a => a.app_name))]
  const lines: string[] = ['🔑 登录成功！']
  for (const appName of gameNames) {
    const gameAccounts = allAccounts.filter(a => a.app_name === appName)
    const total = gameAccounts.length
    lines.push(`\n▸ ${appName}（${total}/${total} 已启用）`)
    for (const acct of gameAccounts) {
      const nick = acct.type === 'checkin' ? '登岛检票' : acct.nick
      const ch = acct.channel ? `[${acct.channel}]` : ''
      lines.push(`  ✅ ${nick}${ch}`)
    }
  }
  lines.push('', '使用 /skland toggle <编号> 开关子账号', '使用 /skland sign 立即签到')

  return lines.join('\n')
}
