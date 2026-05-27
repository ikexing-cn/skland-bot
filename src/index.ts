import type { Context } from 'koishi'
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

  // 注册 Bot 适配器
  ctx.plugin(MilkyBot as any, {
    endpoint: 'http://127.0.0.1:3010',
  })

  // 注册数据库表
  defineSchema(ctx)

  // 注册所有命令
  registerAllCommands(ctx)

  // ─── 帮助命令别名 ───────
  ctx.command('help [command]').alias('帮助')

  // ─── authority 注入：Milky 不填充 session.user.authority ───────
  ctx.before('attach-user', (_session, fields) => {
    fields.add('authority')
  })

  // ─── 中间件 1：全局 help 仅限私聊 ───────
  ctx.middleware(async (session, next) => {
    const content = (session.content ?? '').trim()
    if (content === '/help' && !session.isDirect)
      return '❌ 全局帮助仅支持私聊。使用 /help skland 查看本 bot 帮助。'
    return next()
  })

  // ─── 中间件 2：群聊白名单 ───────
  ctx.middleware(async (session, next) => {
    if (!session.guildId)
      return next()
    if (!session.content?.trim().startsWith('/skland') && !session.content?.trim().startsWith('/帮助'))
      return next()
    if (session.content?.includes('/skland group'))
      return next()

    const allowed = await ctx.database.get('skland_group', {
      group_id: session.guildId,
    })
    if (allowed.length === 0)
      return
    return next()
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
