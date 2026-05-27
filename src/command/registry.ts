export interface CommandMeta {
  name: string
  aliases: string[]
  scope: 'private' | 'both'
}

const metas: CommandMeta[] = []

export function registerMeta(meta: CommandMeta) {
  metas.push(meta)
}

export function findMeta(nameOrAlias: string): CommandMeta | undefined {
  return metas.find(m => m.name === nameOrAlias || m.aliases.includes(nameOrAlias))
}

export function getSubcommandMetas(parent: string): CommandMeta[] {
  const prefix = `${parent}.`
  return metas.filter(m => m.name.startsWith(prefix))
}
