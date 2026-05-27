import type { Context } from 'koishi'

export async function accountsHandler(
  ctx: Context,
  userId: string,
): Promise<string> {
  const dbAccounts = await ctx.database.get('skland_account', { user_id: userId })
  if (!dbAccounts.length)
    return '❌ 你还没有绑定 Token，请使用 /skland bind <token>'

  const gameNames = [...new Set(dbAccounts.map(a => a.app_name as string))]
  const lines: string[] = ['📋 子账号列表']

  for (const appName of gameNames) {
    const gameAccounts = dbAccounts.filter(a => a.app_name === appName)
    const enabled = gameAccounts.filter(a => a.enabled).length
    const total = gameAccounts.length
    lines.push(`\n▸ ${appName}（${enabled}/${total} 已启用）`)

    for (const acct of gameAccounts) {
      const on = acct.enabled
      const nick = acct.type === 'checkin' ? '登岛检票' : (acct.nick as string)
      const ch = acct.channel ? `[${acct.channel}]` : ''
      lines.push(`  ${acct.id}. ${on ? '✅' : '❌'} ${nick}${ch}`)
    }
  }

  lines.push('', '使用 /skland toggle <编号> 开关')
  return lines.join('\n')
}
