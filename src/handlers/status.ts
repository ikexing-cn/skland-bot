import type { Context } from 'koishi'
import type { SklandAccount } from '../database/schema'

export async function statusHandler(
  ctx: Context,
  userId: string,
): Promise<string> {
  const user = await ctx.database.get('user', userId, ['skland_token', 'skland_created_at'])
  if (!user.length || !user[0].skland_token)
    return '❌ 你还没有绑定 Token，请使用 /skland bind <token>'

  const dbAccounts = await ctx.database.get('skland_account', { user_id: userId })
  const gameNames = [...new Set(dbAccounts.map((a: SklandAccount) => a.app_name))]
  const enabled = dbAccounts.filter((a: SklandAccount) => a.enabled).length
  const total = dbAccounts.length

  const lines: string[] = ['📊 绑定状态']
  const created = user[0].skland_created_at
  if (created)
    lines.push(`  绑定时间: ${new Date(created * 1000).toLocaleDateString('zh-CN')}`)

  for (const appName of gameNames) {
    const gameAccounts = dbAccounts.filter((a: SklandAccount) => a.app_name === appName)
    const en = gameAccounts.filter((a: SklandAccount) => a.enabled).length
    lines.push(`  ${appName}: ${en}/${gameAccounts.length} 已启用`)
  }
  lines.push(`  总计: ${enabled}/${total} 已启用`)
  lines.push('', '使用 /skland sign 执行签到')

  return lines.join('\n')
}
