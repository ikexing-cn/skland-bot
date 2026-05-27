import type { Context } from 'koishi'
import type { ParsedAccount } from '../skland/types'
import { getEncryptionKey } from '../config'
import { encrypt } from '../crypto'
import { BasicPerms, grantPermission } from '../database/permission'

export interface SaveBindingOptions {
  disabledKeys?: string[]
  titleLine?: string
}

export async function saveBinding(
  ctx: Context,
  userId: string,
  rawToken: string,
  allAccounts: ParsedAccount[],
  options: SaveBindingOptions = {},
): Promise<string> {
  const disabledKeys = options.disabledKeys ?? []
  const titleLine = options.titleLine ?? '🔑 绑定成功！'

  const encKey = getEncryptionKey(ctx)
  const tokenEnc = encrypt(rawToken, encKey)
  const now = Math.floor(Date.now() / 1000)

  const existing = await ctx.database.get('user', userId, ['skland_token'])
  if (existing.length) {
    await ctx.database.set('user', userId, {
      skland_token: tokenEnc,
      skland_disabled: disabledKeys,
      skland_created_at: now,
    } as any)
  }
  else {
    await ctx.database.create('user', {
      id: userId,
      skland_token: tokenEnc,
      skland_disabled: disabledKeys,
      skland_created_at: now,
    } as any)
  }

  for (const acct of allAccounts) {
    const ext = await ctx.database.get('skland_account', {
      user_id: userId,
      account_key: acct.account_key,
    })

    if (ext.length === 0) {
      const newId = await ctx.database.create('skland_account', {
        user_id: userId,
        account_key: acct.account_key,
        app_code: acct.app_code,
        app_name: acct.app_name,
        nick: acct.nick,
        channel: acct.channel,
        type: acct.type,
        enabled: !disabledKeys.includes(acct.account_key),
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

  for (const perm of BasicPerms) {
    await grantPermission(ctx.database, userId, perm, 'system')
  }

  const gameNames = [...new Set(allAccounts.map(a => a.app_name))]
  const lines: string[] = [titleLine]
  for (const appName of gameNames) {
    const gameAccounts = allAccounts.filter(a => a.app_name === appName)
    const total = gameAccounts.length
    const enabled = gameAccounts.filter(a => !disabledKeys.includes(a.account_key)).length
    lines.push(`\n▸ ${appName}（${enabled}/${total} 已启用）`)
    for (const acct of gameAccounts) {
      const on = !disabledKeys.includes(acct.account_key)
      const nick = acct.type === 'checkin' ? '登岛检票' : acct.nick
      const ch = acct.channel ? `[${acct.channel}]` : ''
      lines.push(`  ${on ? '✅' : '❌'} ${nick}${ch}`)
    }
  }
  lines.push('', '使用 /skland toggle <编号> 开关子账号', '使用 /skland sign 立即签到')

  return lines.join('\n')
}
