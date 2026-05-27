import type { Context } from 'koishi'
import { getEncryptionKey } from '../config'
import { getUserPermissions, grantPermission, revokePermission } from '../database/permission'
import { signHandler } from './sign'

export async function adminListHandler(ctx: Context): Promise<string> {
  const users = await ctx.database.get('user', {}, ['id', 'skland_token', 'skland_created_at'])
  const lines: string[] = ['📋 所有绑定用户']
  for (const u of users) {
    if (!u.skland_token) {
      continue
    }
    const dbAccounts = await ctx.database.get('skland_account', { user_id: u.id as any })
    const enabled = dbAccounts.filter(a => a.enabled).length
    lines.push(`  ${u.id} — ${dbAccounts.length} 个子账号 (${enabled} 启用)`)
  }
  if (lines.length === 1) {
    return '暂无绑定用户'
  }
  return lines.join('\n')
}

export async function adminAddHandler(
  ctx: Context,
  _userId: string,
  args: string[],
): Promise<string> {
  if (args.length < 2) {
    return '用法: /skland admin add <qq> <token>'
  }
  const [qq, ...tokenParts] = args
  const token = tokenParts.join(' ')
  const { getCredAndSignToken } = await import('../skland/auth.js')
  const { encrypt } = await import('../crypto.js')

  const auth = await getCredAndSignToken(token)
  if (!auth) {
    return '❌ Token 无效'
  }

  const encKey = getEncryptionKey(ctx)
  const tokenEnc = encrypt(token, encKey)
  const userId = `milky:${qq}`
  await ctx.database.set('user', userId, { skland_token: tokenEnc } as any)

  return `✅ 已为用户 ${qq} 绑定账号`
}

export async function adminDelHandler(
  ctx: Context,
  _userId: string,
  args: string[],
): Promise<string> {
  const qq = args[0]
  if (!qq) {
    return '用法: /skland admin del <qq>'
  }

  const userId = `milky:${qq}`
  await ctx.database.set('user', userId, { skland_token: '', skland_disabled: [], skland_created_at: 0 } as any)
  await ctx.database.remove('skland_account', { user_id: userId })
  return `✅ 已删除用户 ${qq}`
}

export async function adminSignallHandler(ctx: Context): Promise<string> {
  const users = await ctx.database.get('user', {}, ['id', 'skland_token'])
  let count = 0
  for (const u of users) {
    if (!u.skland_token) {
      continue
    }
    await signHandler(ctx, u.id as any as string)
    count++
  }
  return `✅ 已为 ${count} 个用户执行签到`
}

export async function adminGrantHandler(
  ctx: Context,
  userId: string,
  args: string[],
): Promise<string> {
  if (args.length < 2) {
    return '用法: /skland admin grant <qq> <权限名>'
  }
  const [qq, permission] = args
  const targetId = `milky:${qq}`
  await grantPermission(ctx.database, targetId, permission, userId)
  if (permission === 'admin') {
    await ctx.database.set('user', qq, { authority: 4 })
  }
  return `✅ 已授予 ${qq} 权限: ${permission}`
}

export async function adminRevokeHandler(
  ctx: Context,
  _userId: string,
  args: string[],
): Promise<string> {
  if (args.length < 2) {
    return '用法: /skland admin revoke <qq> <权限名>'
  }
  const [qq, permission] = args
  const targetId = `milky:${qq}`
  await revokePermission(ctx.database, targetId, permission)
  if (permission === 'admin') {
    await ctx.database.set('user', qq, { authority: 1 })
  }
  return `✅ 已撤销 ${qq} 权限: ${permission}`
}

export async function adminPermsHandler(
  ctx: Context,
  _userId: string,
  args: string[],
): Promise<string> {
  const qq = args[0]
  if (!qq) {
    return '用法: /skland admin perms <qq>'
  }
  const targetId = `milky:${qq}`
  const perms = await getUserPermissions(ctx.database, targetId)
  return perms.length ? `📋 ${qq} 的权限:\n  ${perms.join('\n  ')}` : `${qq} 暂无权限`
}

export async function adminHealthHandler(ctx: Context): Promise<string> {
  const issues: string[] = []
  const encKey = getEncryptionKey(ctx)
  issues.push(encKey ? '✅ encryptionKey 已配置' : '❌ encryptionKey 未配置')

  const bots = ctx.bots
  if (bots.length > 0) {
    issues.push(`✅ Bot 已连接 (${bots[0].sid})`)
  }
  else {
    issues.push('❌ 无 Bot 连接')
  }

  const users = await ctx.database.get('user', {}, ['skland_token'])
  const activeUsers = users.filter(u => u.skland_token).length
  issues.push(`📊 绑定用户: ${activeUsers}`)

  return `健康检查:\n  ${issues.join('\n  ')}`
}
