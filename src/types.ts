import type { SklandAccount, SklandGroup, SklandPermission } from './database/schema'

declare module 'koishi' {
  interface User {
    skland_token: string
    skland_disabled: string[]
    skland_created_at: number
  }

  interface Tables {
    skland_permission: SklandPermission
    skland_account: SklandAccount
    skland_account_attendance: SklandAccountAttendance
    skland_account_endfield: SklandAccountEndfield
    skland_group: SklandGroup
  }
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

export type GameCode = 'arknights' | 'endfield'

export type SignStatus = 'success' | 'already' | 'failed'

export interface SignOutcome {
  app_name: string
  nick: string
  channel: string
  type: string
  status: SignStatus
  awards: string
  message: string
}

export interface Award {
  resource?: { name: string }
  count: number
}
