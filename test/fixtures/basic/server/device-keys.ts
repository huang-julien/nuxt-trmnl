import { isSameTrmnlApiKey } from '#trmnl/server'
import type { TrmnlVerifyKeyCallback } from '#trmnl/server'

export const keys = new Map<string, string>()

export const verifyKey: TrmnlVerifyKeyCallback = (_event, device, key) => {
  if (key === 'throws') throw new Error('KEY_STORE_DOWN')
  if (key === 'truthy') return 1 as never
  if (key === 'rejects') return Promise.reject(new Error('KEY_STORE_DOWN'))
  return Promise.resolve(isSameTrmnlApiKey(key, keys.get(device.id) ?? ''))
}
