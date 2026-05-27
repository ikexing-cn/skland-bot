import type { Context } from 'koishi'

/**
 * 权限继承树。
 * 父权限包含所有子权限。
 * 例如：'admin' 包含 'manage_users', 'signall', 'basic'
 */
const PERMISSION_TREE: Record<string, string[]> = {
  admin: ['manage_users', 'signall', 'basic'],
  basic: [
    'skland.sign',
    'skland.bind',
    'skland.toggle',
    'skland.unbind',
    'skland.accounts',
    'skland.refresh',
    'skland.status',
  ],
}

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
  for (const key of Object.keys(PERMISSION_TREE)) {
    walk(key)
  }
  return [...all]
}

export const ALL_PERMISSIONS = flattenTree()

export async function checkAny(
  db: any,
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
  db: any,
  userId: string,
  permission: string,
): Promise<boolean> {
  if (!permission)
    return true

  const rows = await db.get('skland_permission', {
    user_id: userId,
    permission,
  })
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
  db: any,
  userId: string,
  permission: string,
  grantedBy: string,
): Promise<void> {
  const existing = await db.get('skland_permission', {
    user_id: userId,
    permission,
  })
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
  db: any,
  userId: string,
  permission: string,
): Promise<void> {
  await db.remove('skland_permission', {
    user_id: userId,
    permission,
  })
}

export async function getUserPermissions(
  db: any,
  userId: string,
): Promise<string[]> {
  const rows = await db.get('skland_permission', {
    user_id: userId,
  })
  return rows.map((r: any) => r.permission)
}

export async function seedAdminPermissions(
  ctx: Context,
  adminUsers: string[],
): Promise<void> {
  for (const raw of adminUsers) {
    // 去掉平台前缀，session.userId 返回裸 QQ 号
    const userId = raw.replace(/^milky:/, '').replace(/^onebot:/, '')
    if (!await checkPermission(ctx.database, userId, 'admin')) {
      await grantPermission(ctx.database, userId, 'admin', 'system')
      // 同时设置 Koishi 内置 authority 级别，供 help 同步检查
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
