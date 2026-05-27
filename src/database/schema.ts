import type { Context } from 'koishi'

export interface SklandUserFields {
  skland_token: string
  skland_disabled: string[]
  skland_created_at: number
}

export interface SklandPermission {
  id: number
  user_id: string
  permission: string
  granted_by: string
  created_at: number
}

export interface SklandAccount {
  id: number
  user_id: string
  account_key: string
  app_code: string
  app_name: string
  nick: string
  channel: string
  type: string
  enabled: boolean
  sort_order: number
  created_at: number
  updated_at: number
}

export interface SklandAccountAttendance {
  account_id: number
  uid: string
  channel_master_id: string
}

export interface SklandAccountEndfield {
  account_id: number
  role_id: string
  server_id: string
}

export function defineSchema(ctx: Context) {
  // 扩展内置 user 表
  ctx.model.extend('user', {
    skland_token: { type: 'text', initial: '' },
    skland_disabled: { type: 'json', initial: [] },
    skland_created_at: { type: 'integer', initial: 0 },
  })

  // 权限表
  ctx.model.extend('skland_permission', {
    id: { type: 'unsigned', nullable: false },
    user_id: 'string',
    permission: 'string',
    granted_by: 'string',
    created_at: 'integer',
  }, {
    autoInc: true,
    primary: 'id',
  })

  // 子账号基表
  ctx.model.extend('skland_account', {
    id: { type: 'unsigned', nullable: false },
    user_id: 'string',
    account_key: 'string',
    app_code: 'string',
    app_name: 'string',
    nick: 'string',
    channel: 'string',
    type: 'string',
    enabled: { type: 'boolean', initial: true },
    sort_order: { type: 'integer', initial: 0 },
    created_at: 'integer',
    updated_at: 'integer',
  }, {
    autoInc: true,
    primary: 'id',
  })

  // 明日方舟签到专用子表
  ctx.model.extend('skland_account_attendance', {
    account_id: 'unsigned',
    uid: 'string',
    channel_master_id: 'string',
  }, {
    primary: 'account_id',
  })

  // 终末地签到专用子表
  ctx.model.extend('skland_account_endfield', {
    account_id: 'unsigned',
    role_id: 'string',
    server_id: 'string',
  }, {
    primary: 'account_id',
  })

  // 群组白名单表
  ctx.model.extend('skland_group', {
    id: { type: 'unsigned', nullable: false },
    group_id: 'string',
    group_name: 'string',
    added_by: 'string',
    created_at: 'integer',
  }, {
    autoInc: true,
    primary: 'id',
  })
}

export interface SklandGroup {
  id: number
  group_id: string
  group_name: string
  added_by: string
  created_at: number
}
