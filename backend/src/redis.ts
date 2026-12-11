import * as IORedis from 'ioredis'

const Redis = (IORedis as any).default || IORedis

let redis: any = null

export function getRedis(): any {
  if (!redis) {
    redis = new Redis(process.env.REDIS_URL ?? 'redis://127.0.0.1:6380', {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    })
  }
  return redis
}

export async function checkRedis(): Promise<boolean> {
  try {
    const r = getRedis()
    const pong = await r.ping()
    return pong === 'PONG'
  } catch {
    return false
  }
}

export async function rateLimit(key: string, windowSeconds: number, maxRequests: number): Promise<{ allowed: boolean; remaining: number }> {
  const r = getRedis()
  const current = await r.incr(key)
  if (current === 1) await r.expire(key, windowSeconds)
  const remaining = Math.max(0, maxRequests - current)
  return { allowed: current <= maxRequests, remaining }
}

export async function cacheGet(key: string): Promise<string | null> {
  return getRedis().get(key)
}

export async function cacheSet(key: string, value: string, ttlSeconds: number): Promise<void> {
  await getRedis().setex(key, ttlSeconds, value)
}

export async function cacheDel(key: string): Promise<void> {
  await getRedis().del(key)
}
