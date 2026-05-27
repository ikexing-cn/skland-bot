import type { Context, Session } from 'koishi'
import type { BackendConfig } from './config'
import MilkyBot from 'koishi-plugin-adapter-milky'
import { registerAllCommands } from './command/commands'
import { validateConfig } from './config'
import { defineSchema } from './database/schema'
import { startScheduler } from './scheduler'

export const name = 'skland-sign'
export const inject = ['database']

export function apply(ctx: Context, config: BackendConfig) {
  if (!validateConfig(config, ctx))
    return

  ctx.plugin(MilkyBot as any, {
    endpoint: 'http://127.0.0.1:3010',
  })

  defineSchema(ctx)
  registerAllCommands(ctx)

  ctx.command('help [command]').alias('帮助')

  // ─── 前置中间件：注入 session.user.authority（Milky 不填充） ───────
  ctx.middleware(async (session, next) => {
    if (session.userId) {
      await session.observeUser(['authority'])
    }
    return next()
  }, true)

  // ─── 全局 help 仅限私聊 ───────
  ctx.middleware(async (session, next) => {
    if ((session.content ?? '').trim() === '/help' && !session.isDirect)
      return '❌ 全局帮助仅支持私聊。使用 /help skland 查看本 bot 帮助。'
    return next()
  })

  // ─── 群聊白名单 ───────
  ctx.middleware(async (session, next) => {
    if (!session.guildId)
      return next()
    if (!session.content?.trim().startsWith('/skland') && !session.content?.trim().startsWith('/帮助'))
      return next()
    if (session.content?.includes('/skland group'))
      return next()

    const allowed = await ctx.database.get('skland_group', { group_id: session.guildId })
    if (allowed.length === 0)
      return
    return next()
  })

  // ─── help 事件：分组格式化 ───────
  ;(ctx as any).on('help/command', (output: string[], command: any, session: Session) => {
    if (command.name !== 'skland')
      return

    // 保存 children 并清空，阻止 Koishi 默认 formatCommands 渲染
    command._savedChildren = command._savedChildren || [...command.children]
    command.children.length = 0

    const children = command._savedChildren as any[]
    const userCmds = children.filter((c: any) => {
      if (c.name === 'skland.帮助')
        return false
      const needAuth = c.config?.authority
      if (needAuth != null) {
        const userAuth = (session.user as any)?.authority ?? 0
        if (userAuth < needAuth)
          return false
      }
      return true
    })

    output.push('可用的子指令有：')
    for (const child of userCmds) {
      const displayName = `/${child.name.replace(/\./g, ' ')}`
      output.push(`  ${displayName}`)
      const parts: string[] = []
      const desc = session.text([`commands.${child.name}.description`, ''])
      if (desc && desc !== 'undefined')
        parts.push(desc)
      if (child.config?._aliases?.length)
        parts.push(`[别名：${child.config._aliases.join(', ')}]`)
      if (child.config?._scope === 'private')
        parts.push('[仅限私聊]')
      if (parts.length)
        output.push(`    ${parts.join(' · ')}`)
    }
  })

  // ─── 启动 ───────
  ctx.on('ready', async () => {
    for (const raw of config.adminUsers) {
      const userId = raw.replace(/^milky:/, '').replace(/^onebot:/, '')
      await ctx.database.set('user', userId, { authority: 4 })
      ctx.logger('skland').info(`已授予管理员权限: ${userId}`)
    }

    startScheduler(ctx)
    ctx.logger('skland').info('skland-sign v2 已启动')
  })
}
