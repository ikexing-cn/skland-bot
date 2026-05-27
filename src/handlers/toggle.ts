import type { Context } from 'koishi'

export async function toggleHandler(
  ctx: Context,
  userId: string,
  index: number,
): Promise<string> {
  const dbAccounts = await ctx.database.get('skland_account', { user_id: userId })
  if (!dbAccounts.length)
    return '❌ 你还没有绑定 Token'

  const target = dbAccounts.find(a => a.id === index)
  if (!target)
    return `❌ 编号无效，可用范围 ${dbAccounts[0].id}-${dbAccounts[dbAccounts.length - 1].id}`

  const newEnabled = !target.enabled
  await ctx.database.set('skland_account', target.id, { enabled: newEnabled })

  const nick = target.type === 'checkin' ? '登岛检票' : (target.nick as string)
  const ch = target.channel ? `[${target.channel}]` : ''
  const status = newEnabled ? '✅ 已启用' : '❌ 已关闭'
  return `${status}: ${target.app_name} - ${nick}${ch}`
}
