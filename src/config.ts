import type { Context } from 'koishi'
import { Schema } from 'koishi'

export interface BackendConfig {
  encryptionKey: string
  adminUsers: string[]
  signTime: string
}

export const BACKEND_CONFIG: Schema<BackendConfig> = Schema.intersect([
  Schema.object({
    encryptionKey: Schema.string()
      .description('AES-256-GCM 加密密钥（64 位 hex）')
      .required(),
    adminUsers: Schema.array(Schema.string())
      .description('管理员用户 ID 列表')
      .default([]),
    signTime: Schema.string()
      .description('定时签到时间 (HH:MM)')
      .default('04:00'),
  }),
])

export function validateConfig(config: BackendConfig, ctx: Context): boolean {
  if (!config.encryptionKey || config.encryptionKey.length < 64) {
    ctx.logger('skland').error('encryptionKey 未配置或不足 64 位 hex')
    return false
  }
  return true
}

export function getEncryptionKey(ctx: Context): string {
  return (ctx.config as any)?.encryptionKey ?? process.env.SKLAND_ENCRYPTION_KEY ?? ''
}

export function getSignTime(ctx: Context): string {
  return (ctx.config as any)?.signTime ?? '04:00'
}
