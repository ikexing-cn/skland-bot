import type { Context } from 'koishi'
import { encrypt } from '../crypto'
import { grantPermission } from '../database/permission'
import { getBindings } from '../skland/api'
import { getCredAndSignToken } from '../skland/auth'
import { parseBindings } from '../skland/parser'

export async function bindHandler(
  ctx: Context,
  userId: string,
  token: string,
  game?: string,
): Promise<string> {
  const auth = await getCredAndSignToken(token)
  if (!auth) {
    return '❌ Token 无效或已过期\n\n获取方式：打开森空岛 App → 我的 → 点击头像右侧「>」→ 复制鹰角通行证 Token'
  }

  const bindings = await getBindings(auth.cred, auth.signToken)
  if (bindings.code !== 0) {
    return `❌ 获取绑定列表失败: ${bindings.message ?? ''}`
  }

  const allAccounts = parseBindings(bindings)
  if (!allAccounts.length) {
    return '此 Token 未绑定任何游戏'
  }

  // 确定禁用的 account_key
  let disabledKeys: string[] = []
  if (game) {
    const code = game === 'arknights' ? 'arknights' : game === 'endfield' ? 'endfield' : null
    if (!code) {
      return '❌ 无效游戏名，请使用 arknights 或 endfield'
    }
    disabledKeys = allAccounts.filter(a => a.app_code !== code).map(a => a.account_key)
  }

  // 加密 token 并写入 user 表
  const encKey: string = (ctx.config as any)?.encryptionKey ?? process.env.SKLAND_ENCRYPTION_KEY ?? ''
  const tokenEnc = encrypt(token, encKey)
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

  // 写入子账号 + 子表
  for (const acct of allAccounts) {
    const existing = await ctx.database.get('skland_account', {
      user_id: userId,
      account_key: acct.account_key,
    })

    if (existing.length === 0) {
      const newId: any = await ctx.database.create('skland_account', {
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

      // 写入子表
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
      await ctx.database.set('skland_account', existing[0].id, {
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
  const db = ctx.database
  for (const perm of basicPerms) {
    await grantPermission(db, userId, perm, 'system')
  }

  // 构建回复
  const gameNames = [...new Set(allAccounts.map(a => a.app_name))]
  const lines: string[] = ['🔑 Token 验证成功！']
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
