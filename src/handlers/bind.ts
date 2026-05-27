import type { Context } from 'koishi'
import { resolveAuthAndBindings } from '../skland/auth'
import { saveBinding } from './utils'

export async function bindHandler(
  ctx: Context,
  userId: string,
  token: string,
  game?: string,
): Promise<string> {
  const pipeline = await resolveAuthAndBindings(token)
  if (!pipeline) {
    return '❌ Token 无效或已过期\n\n获取方式：打开森空岛 App → 我的 → 点击头像右侧「>」→ 复制鹰角通行证 Token'
  }
  const { bindings, accounts: allAccounts } = pipeline
  if (bindings.code !== 0) {
    return `❌ 获取绑定列表失败: ${bindings.message ?? ''}`
  }

  if (!allAccounts.length) {
    return '此 Token 未绑定任何游戏'
  }

  let disabledKeys: string[] = []
  if (game) {
    const code = game === 'arknights' ? 'arknights' : game === 'endfield' ? 'endfield' : null
    if (!code) {
      return '❌ 无效游戏名，请使用 arknights 或 endfield'
    }
    disabledKeys = allAccounts.filter(a => a.app_code !== code).map(a => a.account_key)
  }

  return await saveBinding(ctx, userId, token, allAccounts, {
    disabledKeys,
    titleLine: '🔑 Token 验证成功！',
  })
}
