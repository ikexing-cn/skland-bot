import type { HeaderCA, SignProfile, SignResult } from './types'
import crypto from 'node:crypto'

const UA = 'Skland/1.5.1 (com.hypergryph.skland; build:100501001; Android 34; ) Okhttp/4.11.0'

const SIGN_PROFILES = {
  default: { platform: '1', vName: '1.5.1', dId: null as string | null },
  endfield: { platform: '3', vName: '1.0.0', dId: '' },
} as const

function uuidBase64(): string {
  const hex = crypto.randomUUID().replace(/-/g, '')
  return Buffer.from(hex, 'hex').toString('base64url')
}

export function computeSign(
  signToken: string,
  path: string,
  bodyStr: string,
  profile: SignProfile = 'default',
): SignResult {
  const ts = String(Math.floor(Date.now() / 1000) - 2)
  const p = SIGN_PROFILES[profile]
  const did = p.dId ?? uuidBase64()

  const headerCA: HeaderCA = { platform: p.platform, timestamp: ts, dId: did, vName: p.vName }
  const caStr = JSON.stringify(headerCA)
  const message = path + bodyStr + ts + caStr

  const hmacHex = crypto.createHmac('sha256', signToken).update(message).digest('hex')
  const sign = crypto.createHash('md5').update(hmacHex).digest('hex')

  return { sign, headerCA }
}

export async function signedRequest(
  cred: string,
  signToken: string,
  url: string,
  method: 'GET' | 'POST' = 'POST',
  body?: Record<string, unknown>,
  profile: SignProfile = 'default',
  extraHeaders?: Record<string, string>,
): Promise<any> {
  const { pathname } = new URL(url)
  const bodyStr = body ? JSON.stringify(body) : ''
  const { sign, headerCA } = computeSign(signToken, pathname, bodyStr, profile)

  const headers: Record<string, string> = {
    cred,
    'User-Agent': UA,
    'Accept-Encoding': 'gzip',
    'Connection': 'close',
    'platform': headerCA.platform,
    'timestamp': headerCA.timestamp,
    'dId': headerCA.dId,
    'vName': headerCA.vName,
    sign,
  }
  if (method === 'POST')
    headers['Content-Type'] = 'application/json'
  if (extraHeaders)
    Object.assign(headers, extraHeaders)

  const res = await fetch(url, {
    method,
    headers,
    body: method === 'POST' ? bodyStr || undefined : undefined,
  })
  return res.json()
}
