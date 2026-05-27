import type { ApiResponse, BindingResponse, CredResponseData, GrantResponseData, ParsedAccount } from './types'
import { getBindings } from './api'
import { parseBindings } from './parser'

const AS_BASE = 'https://as.hypergryph.com'
const SK_BASE = 'https://zonai.skland.com'
const APP_CODE = '4ca99fa6b56cc2ba'
const UA = 'Skland/1.5.1 (com.hypergryph.skland; build:100501001; Android 34; ) Okhttp/4.11.0'

export interface AuthResult {
  cred: string
  signToken: string
}

export interface AuthPipelineResult {
  auth: AuthResult
  bindings: BindingResponse
  accounts: ParsedAccount[]
}

export async function getCredAndSignToken(input: string): Promise<AuthResult | null> {
  const authHeaders = { 'Content-Type': 'application/json', 'User-Agent': UA }

  // 格式1: cred:signToken
  const colonIdx = input.indexOf(':')
  if (colonIdx > 0) {
    const cred = input.slice(0, colonIdx)
    const signToken = input.slice(colonIdx + 1)
    if (cred && signToken)
      return { cred, signToken }
  }

  // 格式2: 标准鹰角通行证 Token → 两步兑换
  const r1 = await fetch(`${AS_BASE}/user/oauth2/v2/grant`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ token: input, appCode: APP_CODE, type: 0 }),
  }).then(r => r.json() as Promise<ApiResponse<GrantResponseData>>)

  if (r1.status === 0 && r1.data?.code) {
    const r2 = await fetch(`${SK_BASE}/web/v1/user/auth/generate_cred_by_code`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ kind: 1, code: r1.data.code }),
    }).then(r => r.json() as Promise<ApiResponse<CredResponseData>>)

    if (r2.code === 0 && r2.data?.cred && r2.data?.token) {
      return { cred: r2.data.cred, signToken: r2.data.token }
    }
  }

  // 格式3: 尝试 base64 解码（新格式长 token）
  try {
    const decoded = Buffer.from(input, 'base64').toString('utf-8')
    const parsed = JSON.parse(decoded.startsWith('dt-') ? decoded.slice(3) : decoded)
    if (parsed.userId && parsed.appkey)
      return { cred: input, signToken: parsed.signature || '' }
  }
  catch {}

  return null
}

export async function resolveAuthAndBindings(rawToken: string): Promise<AuthPipelineResult | null> {
  const auth = await getCredAndSignToken(rawToken)
  if (!auth)
    return null

  const bindings = await getBindings(auth.cred, auth.signToken)
  return { auth, bindings, accounts: parseBindings(bindings) }
}
