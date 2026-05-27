import type { Context } from 'koishi'
import { decrypt } from './crypto'
import { CHECKIN_MAP, getBindings, signAttendance, signCheckin, signEndfield } from './skland/api'
import { getCredAndSignToken } from './skland/auth'
import { parseBindings } from './skland/parser'

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export function startScheduler(ctx: Context) {
  const checkInterval = 60 * 60 * 1000
  let lastSignDate = ''

  ctx.setInterval(async () => {
    const now = new Date()
    const today = now.toISOString().slice(0, 10)
    const hour = now.getHours()

    if (today === lastSignDate) {
      return
    }

    const signTimeStr: string = (ctx.config as any)?.skland?.signTime ?? '04:00'
    const [signHour] = signTimeStr.split(':').map(Number)
    if (hour !== signHour) {
      return
    }

    lastSignDate = today
    ctx.logger('skland').info(`开始定时签到 (${today})`)

    const users = await ctx.database.get('user', {}, ['id', 'skland_token'])
    const encKey: string = (ctx.config as any)?.encryptionKey ?? process.env.SKLAND_ENCRYPTION_KEY ?? ''

    for (const user of users) {
      if (!user.skland_token) {
        continue
      }

      ;(async () => {
        try {
          const rawToken = decrypt(user.skland_token as string, encKey)
          const auth = await getCredAndSignToken(rawToken)
          if (!auth) {
            ctx.logger('skland').warn(`用户 ${user.id} Token 过期`)
            return
          }

          const bindingsRes = await getBindings(auth.cred, auth.signToken)
          if (bindingsRes.code !== 0) {
            ctx.logger('skland').warn(`用户 ${user.id} 获取绑定失败: ${bindingsRes.message}`)
            return
          }

          const dbAccounts = await ctx.database.get('skland_account', { user_id: user.id as any })
          const enabledKeys = new Set(dbAccounts.filter(a => a.enabled).map(a => a.account_key))
          const allAccounts = parseBindings(bindingsRes)
          const toSign = allAccounts.filter(a => enabledKeys.has(a.account_key))

          let successCount = 0; let alreadyCount = 0; let failedCount = 0

          for (const acct of toSign) {
            await sleep(300)
            let result: any
            if (acct.type === 'attendance' && acct.uid && acct.channel_master_id) {
              result = await signAttendance(auth.cred, auth.signToken, acct.uid, acct.channel_master_id)
            }
            else if (acct.type === 'endfield_attendance' && acct.role_id && acct.server_id) {
              result = await signEndfield(auth.cred, auth.signToken, acct.role_id, acct.server_id)
            }
            else {
              const gameId = CHECKIN_MAP[acct.app_code]
              if (gameId) {
                result = await signCheckin(auth.cred, auth.signToken, gameId)
              }
              else {
                continue
              }
            }

            const code: number = result?.code ?? -1
            if (code === 0) {
              successCount++
            }
            else if (code === 10001) {
              alreadyCount++
            }
            else {
              failedCount++
            }
          }

          const msg = `📋 定时签到完成\n成功 ${successCount} / 已签 ${alreadyCount} / 失败 ${failedCount}`
          ctx.bots.forEach((bot) => {
            bot.sendMessage(user.id as any as string, msg).catch(() => {})
          })
        }
        catch (e: any) {
          ctx.logger('skland').error(`用户 ${user.id} 签到异常: ${e.message}`)
        }
      })()
    }
  }, checkInterval)

  ctx.logger('skland').info('定时签到已启动')
}
