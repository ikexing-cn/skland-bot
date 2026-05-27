import type { Context } from 'koishi'
import { getEncryptionKey } from '../config'
import { decrypt } from '../crypto'
import { resolveAuthAndBindings } from '../skland/auth'

export async function unbindHandler(
  ctx: Context,
  userId: string,
  game?: string,
): Promise<string> {
  const user = await ctx.database.get('user', userId, ['skland_token'])
  if (!user.length || !user[0].skland_token)
    return '❌ 你还没有绑定 Token'

  if (!game) {
    // 全部解绑
    await ctx.database.set('user', userId, {
      skland_token: '',
      skland_disabled: [],
      skland_created_at: 0,
    })
    await ctx.database.remove('skland_account', { user_id: userId })
    return '✅ 已全部解绑，数据已清除'
  }

  const code = game === 'arknights' ? 'arknights' : game === 'endfield' ? 'endfield' : null
  if (!code)
    return '❌ 无效游戏名，请使用 arknights 或 endfield'

  const encKey = getEncryptionKey(ctx)
  const rawToken = decrypt(user[0].skland_token, encKey)
  const pipeline = await resolveAuthAndBindings(rawToken)
  if (!pipeline)
    return '❌ Token 已过期，请重新绑定'
  const { bindings, accounts: allAccounts } = pipeline
  if (bindings.code !== 0)
    return '❌ 获取绑定列表失败'

  const targetKeys = allAccounts.filter(a => a.app_code === code).map(a => a.account_key)

  // 从 DB 中删除这些 account
  const dbAccounts = await ctx.database.get('skland_account', { user_id: userId })
  for (const acc of dbAccounts) {
    if (targetKeys.includes(acc.account_key)) {
      await ctx.database.remove('skland_account', acc.id)
    }
  }

  const gameName = code === 'arknights' ? '明日方舟' : '终末地'
  return `✅ 已解绑 ${gameName}（${targetKeys.length} 个子账号已删除）`
}
