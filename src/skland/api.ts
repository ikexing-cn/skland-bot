import { signedRequest } from './sign'

const SK_BASE = 'https://zonai.skland.com'

export const CHECKIN_MAP: Record<string, string> = {
  arknights: '1',
  endfield: '3',
}

export function getBindings(
  cred: string,
  signToken: string,
): Promise<any> {
  return signedRequest(cred, signToken, `${SK_BASE}/api/v1/game/player/binding`, 'GET')
}

export function signAttendance(
  cred: string,
  signToken: string,
  uid: string,
  gameId: string,
): Promise<any> {
  return signedRequest(
    cred,
    signToken,
    `${SK_BASE}/api/v1/game/attendance`,
    'POST',
    { uid, gameId },
  )
}

export function signEndfield(
  cred: string,
  signToken: string,
  roleId: string,
  serverId: string,
): Promise<any> {
  return signedRequest(
    cred,
    signToken,
    `${SK_BASE}/api/v1/game/endfield/attendance`,
    'POST',
    undefined,
    'endfield',
    { 'sk-game-role': `3_${roleId}_${serverId}` },
  )
}

export function signCheckin(
  cred: string,
  signToken: string,
  gameId: string,
): Promise<any> {
  return signedRequest(
    cred,
    signToken,
    `${SK_BASE}/api/v1/score/checkin`,
    'POST',
    { gameId },
  )
}
