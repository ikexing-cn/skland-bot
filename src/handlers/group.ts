import type { Context, Session } from 'koishi'

export async function groupAcceptHandler(ctx: Context, session: Session): Promise<string> {
  const guildId = session.guildId
  if (!guildId)
    return '❌ 此命令需要在群聊中使用'

  const existing = await ctx.database.get('skland_group', { group_id: guildId })
  if (existing.length > 0)
    return '✅ 此群已授权'

  const guildName = (session.event as any)?.guild?.name ?? '未知群'
  await ctx.database.create('skland_group', {
    group_id: guildId,
    group_name: guildName,
    added_by: session.userId!,
    created_at: Math.floor(Date.now() / 1000),
  })

  return `✅ 授权成功`
}

export async function groupAddHandler(
  ctx: Context,
  _userId: string,
  groupId: string,
): Promise<string> {
  if (!groupId)
    return '❌ 请提供 QQ 群号'

  const fullId = groupId.startsWith('milky:') ? groupId : `milky:${groupId}`
  const existing = await ctx.database.get('skland_group', { group_id: fullId })
  if (existing.length > 0)
    return '✅ 此群已授权'

  await ctx.database.create('skland_group', {
    group_id: fullId,
    group_name: '',
    added_by: _userId,
    created_at: Math.floor(Date.now() / 1000),
  })

  return `✅ 已添加群 ${fullId} 到白名单`
}

export async function groupListHandler(ctx: Context): Promise<string> {
  const groups = await ctx.database.get('skland_group', {})
  if (!groups.length)
    return '暂无已授权的群'

  const lines: string[] = ['📋 已授权的群：']
  for (const g of groups)
    lines.push(`  ${g.group_id}${g.group_name ? ` (${g.group_name})` : ''}`)

  return lines.join('\n')
}

export async function groupDelHandler(
  ctx: Context,
  groupId: string,
): Promise<string> {
  if (!groupId)
    return '❌ 请提供 QQ 群号'

  const fullId = groupId.startsWith('milky:') ? groupId : `milky:${groupId}`
  await ctx.database.remove('skland_group', { group_id: fullId })

  return `✅ 已从白名单移除 ${fullId}`
}
