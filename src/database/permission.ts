import type { Context } from 'koishi'

const Perm = {
  Admin: 'admin',
  ManageUsers: 'manage_users',
  SignAll: 'signall',
  Basic: 'basic',
  Sign: 'skland.sign',
  Bind: 'skland.bind',
  Toggle: 'skland.toggle',
  Unbind: 'skland.unbind',
  Accounts: 'skland.accounts',
  Refresh: 'skland.refresh',
  Status: 'skland.status',
} as const

const BasicPerms = [Perm.Sign, Perm.Bind, Perm.Toggle, Perm.Unbind, Perm.Accounts, Perm.Refresh, Perm.Status]

const PERMISSION_TREE: Record<string, string[]> = {
  [Perm.Admin]: [Perm.ManageUsers, Perm.SignAll, Perm.Basic],
  [Perm.Basic]: BasicPerms,
}

type DB = Context['database']

function flattenTree(): string[] {
  const all = new Set<string>()
  function walk(node: string) {
    if (all.has(node))
      return
    all.add(node)
    const children = PERMISSION_TREE[node]
    if (children)
      children.forEach(walk)
  }
  for (const key of Object.keys(PERMISSION_TREE))
    walk(key)
  return [...all]
}

export const ALL_PERMISSIONS = flattenTree()

export { BasicPerms }

export async function checkAny(
  db: DB,
  userId: string,
  permissions: string[],
): Promise<boolean> {
  for (const perm of permissions) {
    if (await checkPermission(db, userId, perm))
      return true
  }
  return false
}

export async function checkPermission(
  db: DB,
  userId: string,
  permission: string,
): Promise<boolean> {
  if (!permission)
    return true

  const rows = await db.get('skland_permission', { user_id: userId, permission })
  if (rows.length > 0)
    return true

  for (const [parent, children] of Object.entries(PERMISSION_TREE)) {
    if (children.includes(permission)) {
      if (await checkPermission(db, userId, parent))
        return true
    }
  }

  return false
}

export async function grantPermission(
  db: DB,
  userId: string,
  permission: string,
  grantedBy: string,
): Promise<void> {
  const existing = await db.get('skland_permission', { user_id: userId, permission })
  if (existing.length > 0)
    return

  await db.create('skland_permission', {
    user_id: userId,
    permission,
    granted_by: grantedBy,
    created_at: Math.floor(Date.now() / 1000),
  })
}

export async function revokePermission(
  db: DB,
  userId: string,
  permission: string,
): Promise<void> {
  await db.remove('skland_permission', { user_id: userId, permission })
}

export async function getUserPermissions(
  db: DB,
  userId: string,
): Promise<string[]> {
  const rows = await db.get('skland_permission', { user_id: userId })
  return rows.map((r: any) => r.permission)
}

export async function seedAdminPermissions(
  ctx: Context,
  adminUsers: string[],
): Promise<void> {
  for (const raw of adminUsers) {
    const userId = raw.replace(/^milky:/, '').replace(/^onebot:/, '')
    if (!await checkPermission(ctx.database, userId, Perm.Admin)) {
      await grantPermission(ctx.database, userId, Perm.Admin, 'system')
      await ctx.database.set('user', userId, { authority: 4 })
      ctx.logger('skland').info(`已授予管理员权限: ${userId}`)
    }
  }

  // 清理旧格式的权限数据（带 milky: 前缀的残留）
  const all = await ctx.database.get('skland_permission', {})
  for (const row of all) {
    if (row.user_id.includes(':')) {
      const cleanId = row.user_id.replace(/^milky:/, '').replace(/^onebot:/, '')
      if (cleanId !== row.user_id) {
        await grantPermission(ctx.database, cleanId, row.permission, 'system')
        await ctx.database.remove('skland_permission', { id: row.id })
      }
    }
  }
}
