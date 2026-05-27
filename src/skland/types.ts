import type { Award } from '../types'

// ─── 登录 API 响应类型 ──────────────────

export interface SendPhoneCodeResponse {
  msg: string
  status: number
  type: string
}

export interface TokenByPhoneCodeResponse {
  data?: { token: string }
  msg: string
  status: number
  type: string
}

export interface GenScanLoginResponse {
  data?: {
    scanId: string
    scanUrl: string
    enableScanAppList: { appCode: string, name: string, iconUrl: string }[]
  }
  msg: string
  status: number
  type: string
}

export interface ScanStatusResponse {
  data?: { token?: string, code?: string, scanCode?: string }
  msg: string
  status: number
  type: string
}

// ─── API 响应类型 ───────────────────────

export interface ApiResponse<T = unknown> {
  code?: number
  status?: number
  msg?: string
  message?: string
  data?: T
}

export interface GrantResponseData {
  code: string
  uid: string
  token: string
}

export interface CredResponseData {
  cred: string
  token: string
  userId: string
}

export interface BindingItem {
  uid: string
  channelMasterId: string
  nickName: string
  channelName: string
  roles?: RoleItem[]
  defaultRole?: RoleItem
}

export interface RoleItem {
  roleId: string
  serverId: string
  nickname?: string
}

export interface GameItem {
  appCode: string
  appName: string
  bindingList: BindingItem[]
}

export interface SignResponseData {
  awards?: Award[]
}

export interface BindingResponse {
  code: number
  message?: string
  data?: {
    list?: GameItem[]
  }
}

export interface AttendanceResponse {
  code: number
  message?: string
  data?: SignResponseData
}

// ─── 签名配置 ───────────────────────────

export interface HeaderCA {
  platform: string
  timestamp: string
  dId: string
  vName: string
}

export type SignProfile = 'default' | 'endfield'

export interface SignResult {
  sign: string
  headerCA: HeaderCA
}

// ─── 解析结果 ───────────────────────────

export interface ParsedAccount {
  account_key: string
  app_code: string
  app_name: string
  nick: string
  channel: string
  type: string
  uid?: string
  channel_master_id?: string
  role_id?: string
  server_id?: string
}

// ─── ID 生成函数 ────────────────────────

export function makeAttendanceId(appCode: string, uid: string, channelMasterId: string): string {
  return `${appCode}_attendance_${uid}_${channelMasterId}`
}

export function makeEndfieldRoleId(appCode: string, roleId: string, serverId: string): string {
  return `${appCode}_role_${roleId}_${serverId}`
}

export function makeCheckinId(appCode: string): string {
  return `${appCode}_checkin`
}

const _CHECKIN_MAP: Record<string, string> = {
  arknights: '1',
  endfield: '3',
}

export { _CHECKIN_MAP as CHECKIN_MAP }
export type { Award }
