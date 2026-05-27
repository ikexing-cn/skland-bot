import type { Context } from 'koishi'
import { h } from 'koishi'
import QRCode from 'qrcode'
import { resolveAuthAndBindings } from '../skland/auth'
import { genScanLogin, getScanStatus, sendPhoneCode, tokenByPhoneCode, tokenByScanCode } from '../skland/weblogin'
import { saveBinding } from './utils'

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

    const pipeline = await resolveAuthAndBindings(tokenResp.data.token)
    if (!pipeline || pipeline.bindings.code !== 0 || !pipeline.accounts.length) {
      return '❌ Token 兑换失败，请重试'
    }

    return await saveBinding(ctx, userId, tokenResp.data.token, pipeline.accounts, {
      titleLine: '🔑 登录成功！',
    })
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
      await bot.sendMessage(channelId ?? userId, msg, guildId).catch((e: any) => ctx.logger('skland').warn(`sendMessage 失败: ${e.message}`))
  }

  // scanCode → token
  const tokenResp = await tokenByScanCode(scanCode)
  if (tokenResp.status === 0 && tokenResp.data?.token) {
    const pipeline = await resolveAuthAndBindings(tokenResp.data.token)
    if (pipeline && pipeline.bindings.code === 0 && pipeline.accounts.length) {
      const result = await saveBinding(ctx, userId, tokenResp.data.token, pipeline.accounts, {
        titleLine: '🔑 登录成功！',
      })
      await send(result)
      return
    }
  }

  await send(`❌ 扫码登录失败: ${tokenResp.msg}`)
}
