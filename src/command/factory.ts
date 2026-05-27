import type { Context, Session } from 'koishi'

type CommandHandler = (session: Session, args: string[]) => Promise<string | void>

export interface CommandDef {
  name: string
  aliases?: string[]
  description?: string
  authority?: number
  hidden?: boolean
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

  if (def.hidden)
    (cmd as any).config.hidden = true

  if (def.authority != null)
    cmd.config.authority = def.authority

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

  cmd.action(async ({ session }: { session?: { userId?: string } }, ...args: any[]) => {
    if (!session?.userId)
      return '无法获取用户信息'
    return await def.handler(session as Session, args)
  })

  for (const alias of def.aliases ?? []) {
    cmd.alias(alias)
  }

  return cmd
}
