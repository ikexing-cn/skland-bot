import type { Context } from 'koishi'
import type { SignOutcome } from '../types'
import { decrypt } from '../crypto'
import { CHECKIN_MAP, getBindings, signAttendance, signCheckin, signEndfield } from '../skland/api'
import { getCredAndSignToken } from '../skland/auth'
import { parseBindings } from '../skland/parser'

function fmtAwards(awards: any[] | undefined): string {
  if (!awards?.length)
    return ''
  return awards.map(a => `${a.resource?.name ?? '?'}x${a.count}`).join('，')
}

function handleResult(result: any): { status: SignOutcome['status'], awards: string, message: string } {
  const code: number = result.code ?? -1
  const msg: string = result.message ?? ''
  if (code === 0)
    return { status: 'success', awards: fmtAwards(result.data?.awards), message: '' }
  if (code === 10001)
    return { status: 'already', awards: '', message: '' }
  return { status: 'failed', awards: '', message: msg || `code=${code}` }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export async function signHandler(
  ctx: Context,
  userId: string,
  game?: string,
): Promise<string> {
  const user = await ctx.database.get('user', userId, ['skland_token', 'skland_disabled'])
  if (!user.length || !user[0].skland_token)
    return '❌ 你还没有绑定 Token，请使用 /skland bind <token>'

  const encKey: string = (ctx.config as any)?.encryptionKey ?? process.env.SKLAND_ENCRYPTION_KEY ?? ''
  let rawToken: string
  try {
    rawToken = decrypt(user[0].skland_token, encKey)
  }
  catch {
    return '❌ Token 解密失败，请重新绑定'
  }

  const auth = await getCredAndSignToken(rawToken)
  if (!auth)
    return '❌ Token 已过期，请使用 /skland bind 重新绑定'

  const bindingsRes = await getBindings(auth.cred, auth.signToken)
  if (bindingsRes.code !== 0)
    return `❌ 获取绑定列表失败: ${bindingsRes.message ?? ''}`

  const allAccounts = parseBindings(bindingsRes)
  if (!allAccounts.length)
    return '此 Token 未绑定任何游戏'

  // 从 DB 读取启用状态
  const dbAccounts = await ctx.database.get('skland_account', { user_id: userId })
  const enabledKeys = new Set(dbAccounts.filter(a => a.enabled).map(a => a.account_key))

  // 过滤账号
  let toSign = allAccounts.filter(a => enabledKeys.has(a.account_key))
  if (game) {
    toSign = toSign.filter(a => a.app_code === game)
  }
  const skipped = allAccounts.filter(a => !enabledKeys.has(a.account_key))

  if (!toSign.length)
    return '⚠️ 没有可签到的子账号'

  const outcomes: SignOutcome[] = []

  for (const acct of toSign) {
    await sleep(200) // 速率限制
    let result: any

    if (acct.type === 'attendance' && acct.uid && acct.channel_master_id) {
      result = await signAttendance(auth.cred, auth.signToken, acct.uid, acct.channel_master_id)
    }
    else if (acct.type === 'endfield_attendance' && acct.role_id && acct.server_id) {
      result = await signEndfield(auth.cred, auth.signToken, acct.role_id, acct.server_id)
    }
    else {
      const gameId = CHECKIN_MAP[acct.app_code]
      if (gameId)
        result = await signCheckin(auth.cred, auth.signToken, gameId)
      else
        continue
    }

    const handled = handleResult(result)
    outcomes.push({
      app_name: acct.app_name,
      nick: acct.type === 'checkin' ? '登岛检票' : acct.nick,
      channel: acct.channel,
      type: acct.type,
      ...handled,
    })
  }

  const lines: string[] = ['=== 森空岛签到结果 ===']
  const gameNames = [...new Set(outcomes.map(o => o.app_name))]

  let successCount = 0
  let alreadyCount = 0
  let failedCount = 0

  for (const appName of gameNames) {
    lines.push(`\n▸ ${appName}`)
    for (const o of outcomes) {
      if (o.app_name !== appName)
        continue
      const ch = o.channel ? `[${o.channel}]` : ''
      if (o.status === 'success') {
        lines.push(`  ├ ${o.nick}${ch}          ✅ 签到成功`)
        if (o.awards)
          lines.push(`  │   ${o.awards}`)
        successCount++
      }
      else if (o.status === 'already') {
        lines.push(`  ├ ${o.nick}${ch}          ⚠ 今日已签到`)
        alreadyCount++
      }
      else {
        lines.push(`  ├ ${o.nick}${ch}          ❌ ${o.message}`)
        failedCount++
      }
    }
  }

  lines.push('')
  if (skipped.length) {
    const skippedNames = skipped.map((a) => {
      const nick = a.type === 'checkin' ? '登岛检票' : a.nick
      const ch = a.channel ? `[${a.channel}]` : ''
      return `${nick}${ch}`
    })
    lines.push(`已跳过：${skippedNames.join('、')}`)
  }
  lines.push(`总计：${successCount} 成功 / ${alreadyCount} 已签 / ${failedCount} 失败`)
  lines.push(`签到时间: ${new Date().toLocaleString('zh-CN', { hour12: false })}`)

  return lines.join('\n')
}
