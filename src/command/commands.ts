import type { Context } from 'koishi'
import { accountsHandler } from '../handlers/accounts'
import {
  adminAddHandler,
  adminDelHandler,
  adminGrantHandler,
  adminHealthHandler,
  adminListHandler,
  adminPermsHandler,
  adminRevokeHandler,
  adminSignallHandler,
} from '../handlers/admin'
import { bindHandler } from '../handlers/bind'
import {
  groupAcceptHandler,
  groupAddHandler,
  groupDelHandler,
  groupListHandler,
} from '../handlers/group'
import { phoneLoginHandler, qrLoginHandler } from '../handlers/login'
import { refreshHandler } from '../handlers/refresh'
import { signHandler } from '../handlers/sign'
import { statusHandler } from '../handlers/status'
import { toggleHandler } from '../handlers/toggle'
import { unbindHandler } from '../handlers/unbind'
import { createCommand } from './factory'
import { registerMeta } from './registry'

export function registerAllCommands(ctx: Context) {
  // 注册父命令以便 help skland
  ctx.command('skland', '森空岛签到工具').alias('森空岛').usage('快速上手：\n  1. /skland bind <token>         绑定鹰角通行证\n  2. /skland login-phone <手机号>  手机号登录\n  3. /skland login-qr             扫码登录\n  4. /skland refresh              同步角色列表\n  5. /skland sign                 执行签到')

  // ─── 用户命令 ───────

  createCommand(ctx, {
    name: 'skland.sign',
    aliases: ['签到', '森空岛签到', '明日方舟签到', '终末地签到'],
    description: '执行已启用游戏的每日签到',
    permission: 'skland.sign',
    scope: 'both',
    args: '[game]',
    usage: [
      '不指定 game 则签到所有已启用的子账号',
      'game 可选: arknights / endfield',
    ],
    example: [
      '/skland sign',
      '/skland sign arknights  仅签明日方舟',
    ],
    handler: (session, [game]) => signHandler(ctx, session.userId!, game),
  })

  createCommand(ctx, {
    name: 'skland.bind',
    aliases: ['绑定'],
    description: '绑定森空岛鹰角通行证 Token',
    permission: 'skland.bind',
    scope: 'private',
    args: '<token:text> [game]',
    usage: [
      'game 可选: arknights / endfield（默认绑定全部游戏）',
    ],
    example: [
      '/skland bind eyJhbGci...',
      '/skland bind eyJhbGci... arknights  仅绑明日方舟',
    ],
    handler: async (session, [token, game]) => {
      if (!token)
        return '请提供 Token'
      return await bindHandler(ctx, session.userId!, token, game)
    },
  })

  createCommand(ctx, {
    name: 'skland.login-phone',
    aliases: ['手机登录'],
    description: '使用手机号 + 短信验证码登录并绑定',
    permission: 'skland.bind',
    scope: 'both',
    args: '<input:text>',
    usage: [
      '首次调用：发送手机号，如 /skland login-phone 13800138000',
      '收到验证码后：直接发验证码，如 /skland login-phone 123456',
    ],
    example: [
      '/skland login-phone 13800138000',
      '/skland login-phone 123456',
    ],
    handler: (session, [input]) => phoneLoginHandler(
      ctx,
      session.userId!,
      input ?? '',
      session.channelId,
      session.guildId,
    ),
  })

  createCommand(ctx, {
    name: 'skland.login-qr',
    aliases: ['扫码登录'],
    description: '生成登录二维码，用森空岛 App 扫码登录',
    permission: 'skland.bind',
    scope: 'both',
    usage: [
      'Bot 会发送一张二维码图片，用森空岛 App 扫描即可完成登录',
      '扫码成功后自动绑定，无需手动操作',
    ],
    example: [
      '/skland login-qr',
    ],
    handler: session => qrLoginHandler(
      ctx,
      session.userId!,
      session.channelId,
      session.guildId,
    ),
  })

  createCommand(ctx, {
    name: 'skland.unbind',
    aliases: ['解绑'],
    description: '解绑 Token（可选指定游戏）',
    permission: 'skland.unbind',
    scope: 'both',
    args: '[game]',
    usage: [
      '不指定 game 则全部解绑',
      'game 可选: arknights / endfield',
    ],
    example: [
      '/skland unbind',
      '/skland unbind arknights',
    ],
    handler: (session, [game]) => unbindHandler(ctx, session.userId!, game),
  })

  createCommand(ctx, {
    name: 'skland.accounts',
    aliases: ['子账号'],
    description: '列出所有子账号及启用状态',
    permission: 'skland.accounts',
    scope: 'both',
    handler: session => accountsHandler(ctx, session.userId!),
  })

  createCommand(ctx, {
    name: 'skland.toggle',
    description: '开关指定子账号',
    permission: 'skland.toggle',
    scope: 'both',
    args: '<index:number>',
    usage: [
      '编号通过 /skland accounts 查看',
    ],
    example: [
      '/skland toggle 3',
    ],
    handler: (session, [index]) => toggleHandler(ctx, session.userId!, Number(index)),
  })

  createCommand(ctx, {
    name: 'skland.refresh',
    aliases: ['刷新'],
    description: '从森空岛同步最新的绑定角色列表',
    permission: 'skland.refresh',
    scope: 'both',
    handler: session => refreshHandler(ctx, session.userId!),
  })

  createCommand(ctx, {
    name: 'skland.status',
    aliases: ['签到状态'],
    description: '查看绑定概况',
    permission: 'skland.status',
    scope: 'both',
    handler: session => statusHandler(ctx, session.userId!),
  })

  // ─── 群组管理命令 ───────

  createCommand(ctx, {
    name: 'skland.group.accept',
    aliases: ['群授权'],
    description: '将当前群加入白名单',
    permission: 'manage_users',
    scope: 'both',
    handler: session => groupAcceptHandler(ctx, session),
  })

  createCommand(ctx, {
    name: 'skland.group.add',
    description: '将指定群号加入白名单',
    permission: 'manage_users',
    scope: 'private',
    args: '<group_id:text>',
    handler: (session, [groupId]) => groupAddHandler(ctx, session.userId!, groupId!),
  })

  createCommand(ctx, {
    name: 'skland.group.list',
    aliases: ['群列表'],
    description: '列出所有已授权的群',
    permission: 'manage_users',
    scope: 'both',
    handler: _session => groupListHandler(ctx),
  })

  createCommand(ctx, {
    name: 'skland.group.del',
    description: '从白名单移除指定群',
    permission: 'manage_users',
    scope: 'both',
    args: '<group_id:text>',
    handler: (_session, [groupId]) => groupDelHandler(ctx, groupId!),
  })

  // ─── 管理员命令 ───────

  ctx.command('skland.admin', '管理员操作')
  registerMeta({ name: 'skland.admin', aliases: [], scope: 'both' })

  createCommand(ctx, {
    name: 'skland.admin.list',
    aliases: ['管理列表'],
    description: '列出所有已绑定用户',
    permission: 'manage_users',
    scope: 'both',
    handler: session => adminListHandler(ctx, session.userId!),
  })

  createCommand(ctx, {
    name: 'skland.admin.add',
    description: '帮他人绑定 Token',
    permission: 'manage_users',
    scope: 'private',
    args: '<qq:number> <token:text>',
    handler: (session, args) => adminAddHandler(ctx, session.userId!, args),
  })

  createCommand(ctx, {
    name: 'skland.admin.del',
    description: '删除用户数据',
    permission: 'manage_users',
    scope: 'both',
    args: '<qq:number>',
    handler: (session, [qq]) => adminDelHandler(ctx, session.userId!, [qq!]),
  })

  createCommand(ctx, {
    name: 'skland.admin.signall',
    aliases: ['全体签到'],
    description: '为所有已绑定的用户手动签到',
    permission: 'signall',
    scope: 'both',
    handler: session => adminSignallHandler(ctx, session.userId!),
  })

  createCommand(ctx, {
    name: 'skland.admin.grant',
    description: '授予用户权限',
    permission: 'manage_users',
    scope: 'private',
    args: '<qq:number> <perm:text>',
    handler: (session, args) => adminGrantHandler(ctx, session.userId!, args),
  })

  createCommand(ctx, {
    name: 'skland.admin.revoke',
    description: '撤销用户权限',
    permission: 'manage_users',
    scope: 'private',
    args: '<qq:number> <perm:text>',
    handler: (session, args) => adminRevokeHandler(ctx, session.userId!, args),
  })

  createCommand(ctx, {
    name: 'skland.admin.perms',
    description: '查看指定用户的所有权限',
    permission: 'manage_users',
    scope: 'both',
    args: '<qq:number>',
    handler: (session, [qq]) => adminPermsHandler(ctx, session.userId!, [qq!]),
  })

  createCommand(ctx, {
    name: 'skland.admin.health',
    aliases: ['健康检查'],
    description: '检查系统运行状态',
    permission: 'manage_users',
    scope: 'both',
    handler: session => adminHealthHandler(ctx, session.userId!),
  })
}
