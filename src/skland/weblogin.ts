import type { ApiResponse, CredResponseData, GenScanLoginResponse, GrantResponseData, ScanStatusResponse, SendPhoneCodeResponse, TokenByPhoneCodeResponse } from './types'

const AS_BASE = 'https://as.hypergryph.com'
const SK_BASE = 'https://zonai.skland.com'
const APP_CODE = '4ca99fa6b56cc2ba'

function deviceHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json;charset=UTF-8',
    'X-DeviceId': crypto.randomUUID().replace(/-/g, ''),
    'X-DeviceModel': 'Chrome',
    'X-DeviceType': '7',
    'X-OSVer': 'Linux',
  }
}

function authHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'User-Agent': 'Skland/1.5.1 (com.hypergryph.skland; build:100501001; Android 34; ) Okhttp/4.11.0',
  }
}

export async function sendPhoneCode(phone: string): Promise<SendPhoneCodeResponse> {
  const r = await fetch(`${AS_BASE}/general/v1/send_phone_code`, {
    method: 'POST',
    headers: deviceHeaders(),
    body: JSON.stringify({ phone, type: 2 }),
  })
  return r.json() as Promise<SendPhoneCodeResponse>
}

export async function tokenByPhoneCode(phone: string, code: string): Promise<TokenByPhoneCodeResponse> {
  const r = await fetch(`${AS_BASE}/user/auth/v2/token_by_phone_code`, {
    method: 'POST',
    headers: deviceHeaders(),
    body: JSON.stringify({ phone, code, appCode: APP_CODE }),
  })
  return r.json() as Promise<TokenByPhoneCodeResponse>
}

export async function exchangeTokenForCred(token: string): Promise<{ cred: string, signToken: string } | null> {
  const r1 = await fetch(`${AS_BASE}/user/oauth2/v2/grant`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ token, appCode: APP_CODE, type: 0 }),
  }).then(r => r.json() as Promise<ApiResponse<GrantResponseData>>)

  if (r1.status === 0 && r1.data?.code) {
    const r2 = await fetch(`${SK_BASE}/web/v1/user/auth/generate_cred_by_code`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ kind: 1, code: r1.data.code }),
    }).then(r => r.json() as Promise<ApiResponse<CredResponseData>>)

    if (r2.code === 0 && r2.data?.cred && r2.data?.token) {
      return { cred: r2.data.cred, signToken: r2.data.token }
    }
  }

  return null
}

export async function genScanLogin(): Promise<GenScanLoginResponse> {
  const r = await fetch(`${AS_BASE}/general/v1/gen_scan/login`, {
    method: 'POST',
    headers: deviceHeaders(),
    body: JSON.stringify({ appCode: APP_CODE }),
  })
  return r.json() as Promise<GenScanLoginResponse>
}

export async function getScanStatus(scanId: string): Promise<ScanStatusResponse> {
  const r = await fetch(`${AS_BASE}/general/v1/scan_status?scanId=${encodeURIComponent(scanId)}`)
  return r.json() as Promise<ScanStatusResponse>
}

export async function tokenByScanCode(scanCode: string): Promise<TokenByPhoneCodeResponse> {
  const r = await fetch(`${AS_BASE}/user/auth/v1/token_by_scan_code`, {
    method: 'POST',
    headers: deviceHeaders(),
    body: JSON.stringify({ scanCode, appCode: APP_CODE }),
  })
  return r.json() as Promise<TokenByPhoneCodeResponse>
}
