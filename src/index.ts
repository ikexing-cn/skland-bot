import type { Context, Session } from 'koishi'
import type { BackendConfig } from './config'
import MilkyBot from 'koishi-plugin-adapter-milky'
import { registerAllCommands } from './command/commands'
import { getSubcommandMetas } from './command/registry'
import { validateConfig } from './config'
import { seedAdminPermissions } from './database/permission'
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
  ctx.command('skland.帮助').action(async ({ session }) => {
    if (!session)
      return
    return await session.execute('help skland', true)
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

  // ─── help 事件：替换子命令列表为多行格式 ───────
  ;(ctx as any).on('help/command', (output: string[], command: any, session: Session) => {
    if (command.name !== 'skland')
      return

    // 保存并清空 children（同步，必须在 await 之前，阻止 formatCommands 渲染内置列表）
    command._savedChildren = command._savedChildren || [...command.children]
    command.children.length = 0

    // 手动生成子命令列表（admin 命令默认隐藏，需主动 help skland.admin）
    const subs = getSubcommandMetas('skland')
    const filtered = subs.filter(s => !s.name.startsWith('skland.admin.'))

    if (filtered.length) {
      output.push('可用的子指令有：')
      for (const sub of filtered) {
        const displayName = `/${sub.name.replace(/\./g, ' ')}`
        output.push(`  ${displayName}`)
        const desc = session.text([`commands.${sub.name}.description`, ''])
        if (desc && desc !== 'undefined')
          output.push(`    ${desc}`)
        if (sub.aliases.length)
          output.push(`    [别名：${sub.aliases.join('、')}]`)
        if (sub.scope === 'private')
          output.push('    [仅限私聊]')
      }
    }
  })

  // ─── 启动 ───────
  ctx.on('ready', async () => {
    await seedAdminPermissions(ctx, config.adminUsers)
    startScheduler(ctx)
    ctx.logger('skland').info('skland-sign v2 已启动')
  })
}
