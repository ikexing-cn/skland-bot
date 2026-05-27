import type { Context, Session } from 'koishi'
import { checkPermission } from '../database/permission'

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
  internal?: boolean
  args?: string
  usage?: string[]
  example?: string[]
  scope?: 'private' | 'both'
  handler: CommandHandler
}

export function createCommand(ctx: Context, def: CommandDef) {
  const fullName = def.args ? `${def.name} ${def.args}` : def.name
  const cmd = ctx.command(fullName, def.description ?? '') as any

  cmd.config._aliases = def.aliases ?? []
  cmd.config._scope = def.scope ?? 'both'
  cmd.config._internal = def.internal ?? false

  if (def.usage) {
    for (const u of def.usage)
      cmd.usage(u)
  }

  if (def.example) {
    for (const e of def.example)
      cmd.example(e)
  }

  if (def.scope === 'private') {
    cmd.before(async (argv: { session?: { isDirect?: boolean } }) => {
      if (argv.session && !argv.session.isDirect)
        return '❌ 此命令仅支持私聊'
    })
  }

  if (def.permission) {
    const perm = def.permission
    cmd.before(async (argv: { session?: { userId?: string } }) => {
      const userId = argv.session?.userId
      if (!userId)
        return '无法获取用户信息'
      if (!await checkPermission(ctx.database, userId, perm))
        return '❌ 权限不足'
    })
  }

  cmd.action(async ({ session }: { session?: { userId?: string } }, ...args: any[]) => {
    if (!session?.userId)
      return '无法获取用户信息'
    return await def.handler(session as Session, args)
  })

  for (const alias of def.aliases ?? []) {
    cmd.alias(alias)
  }

  for (const child of def.children ?? []) {
    for (const alias of child.aliases) {
      cmd.alias(alias)
    }
  }

  return cmd
}
