import type { Context } from 'koishi'
import { decrypt } from '../crypto'
import { getBindings } from '../skland/api'
import { getCredAndSignToken } from '../skland/auth'
import { parseBindings } from '../skland/parser'

export async function refreshHandler(
  ctx: Context,
  userId: string,
): Promise<string> {
  const user = await ctx.database.get('user', userId, ['skland_token'])
  if (!user.length || !user[0].skland_token) {
    return '❌ 你还没有绑定 Token'
  }

  const encKey: string = (ctx.config as any)?.encryptionKey ?? process.env.SKLAND_ENCRYPTION_KEY ?? ''
  let rawToken: string
  try {
    rawToken = decrypt(user[0].skland_token as string, encKey)
  }
  catch {
    return '❌ Token 解密失败，请重新绑定'
  }

  const auth = await getCredAndSignToken(rawToken)
  if (!auth) {
    return '❌ Token 已过期，请重新绑定'
  }

  const bindings = await getBindings(auth.cred, auth.signToken)
  if (bindings.code !== 0) {
    return `❌ 获取绑定列表失败: ${bindings.message ?? ''}`
  }

  const allAccounts = parseBindings(bindings)
  const existing = await ctx.database.get('skland_account', { user_id: userId })
  const existingMap = new Map(existing.map(a => [a.account_key, a]))

  let added = 0
  let updated = 0
  const now = Math.floor(Date.now() / 1000)

  for (const acct of allAccounts) {
    const exist = existingMap.get(acct.account_key)
    if (exist) {
      await ctx.database.set('skland_account', exist.id, {
        nick: acct.nick,
        channel: acct.channel,
        updated_at: now,
      })
      updated++
    }
    else {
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
      added++
    }
  }

  return `✅ 刷新完成：更新 ${updated} 条，新增 ${added} 条`
}
