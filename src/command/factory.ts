import type { Context, Session } from 'koishi'
import { checkPermission } from '../database/permission'
import { registerMeta } from './registry'

type CommandHandler = (session: Session, args: string[]) => Promise<string | void>

export interface ChildCommandDef {
  aliases: string[]
  description?: string
  permission?: string
  handler: (session: Session) => Promise<string | void>
}

export interface CommandDef {
  name: string
  aliases?: string[]
  description?: string
  permission?: string
  children?: ChildCommandDef[]
  args?: string
  usage?: string[]
  example?: string[]
  scope?: 'private' | 'both'
  handler: CommandHandler
}

export function createCommand(ctx: Context, def: CommandDef) {
  const fullName = def.args ? `${def.name} ${def.args}` : def.name
  const cmd = ctx.command(fullName, def.description ?? '') as any

  // 注册到元信息表（供 help 格式化用）
  registerMeta({ name: def.name, aliases: def.aliases ?? [], scope: def.scope ?? 'both' })

  // usage
  if (def.usage) {
    for (const u of def.usage)
      cmd.usage(u)
  }

  // example
  if (def.example) {
    for (const e of def.example)
      cmd.example(e)
  }

  // scope: 私聊限制
  if (def.scope === 'private') {
    cmd.before(async (argv: any) => {
      if (argv.session && !argv.session.isDirect)
        return '❌ 此命令仅支持私聊'
    })
  }

  // 注入权限检查
  if (def.permission) {
    const perm = def.permission
    cmd.before(async (argv: any) => {
      const userId = argv.session?.userId
      if (!userId)
        return '无法获取用户信息'
      if (!await checkPermission(ctx.database, userId, perm))
        return '❌ 权限不足'
    })
  }

  // 注册主处理函数
  cmd.action(async ({ session }: any, ...args: any[]) => {
    if (!session?.userId)
      return '无法获取用户信息'
    return await def.handler(session, args)
  })

  // 别名：通过 cmd.alias() 挂在主命令上，不注册独立命令
  for (const alias of def.aliases ?? []) {
    cmd.alias(alias)
  }

  // 子命令：通过 cmd.alias() 挂在父命令上
  for (const child of def.children ?? []) {
    for (const alias of child.aliases) {
      cmd.alias(alias)
    }
  }

  return cmd
}
