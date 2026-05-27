import type { ParsedAccount } from './types'
import { CHECKIN_MAP } from './api'
import { makeAttendanceId, makeCheckinId, makeEndfieldRoleId } from './types'

export function parseBindings(data: any): ParsedAccount[] {
  const accounts: ParsedAccount[] = []
  const games: any[] = data?.data?.list ?? []

  for (const game of games) {
    const appCode: string = game.appCode ?? ''
    const appName: string = game.appName ?? ''

    for (const binding of game.bindingList ?? []) {
      const uid: string = binding.uid ?? ''
      const gid: string = binding.channelMasterId ?? ''
      const nick: string = binding.nickName ?? uid
      const channel: string = binding.channelName ?? ''

      if (appCode === 'endfield') {
        const list = (binding.roles?.length ? binding.roles : [binding.defaultRole]).filter(Boolean)
        for (const role of list) {
          const roleId: string = role.roleId ?? ''
          const serverId: string = role.serverId ?? ''
          const name: string = role.nickname ?? nick
          if (roleId && serverId) {
            accounts.push({
              account_key: makeEndfieldRoleId(appCode, roleId, serverId),
              app_code: appCode,
              app_name: appName,
              nick: name,
              channel,
              type: 'endfield_attendance',
              role_id: roleId,
              server_id: serverId,
            })
          }
        }
      }
      else {
        accounts.push({
          account_key: makeAttendanceId(appCode, uid, gid),
          app_code: appCode,
          app_name: appName,
          nick,
          channel,
          type: 'attendance',
          uid,
          channel_master_id: gid,
        })
      }
    }

    if (appCode in CHECKIN_MAP) {
      accounts.push({
        account_key: makeCheckinId(appCode),
        app_code: appCode,
        app_name: appName,
        nick: '登岛检票',
        channel: '',
        type: 'checkin',
      })
    }
  }

  return accounts
}
