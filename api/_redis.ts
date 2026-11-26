import Redis from 'ioredis';

// Supports standard REDIS_URL (Redis Cloud / Marketplace Redis) OR Upstash REST API.
const REDIS_URL = process.env.REDIS_URL;
const REST_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const REST_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

export type Cmd = (string | number)[];

let redisInstance: Redis | null = null;
function getRedis(): Redis {
  if (!redisInstance) {
    redisInstance = new Redis(REDIS_URL!, {
      maxRetriesPerRequest: 3,
      connectTimeout: 7000,
      lazyConnect: false
    });
  }
  return redisInstance;
}

export async function pipeline(cmds: Cmd[]): Promise<unknown[]> {
  if (REDIS_URL) {
    const client = getRedis();
    const pipe = client.pipeline();
    for (const [cmd, ...args] of cmds) {
      pipe.call(String(cmd).toLowerCase(), ...args.map(String));
    }
    const results = await pipe.exec();
    if (!results) throw new Error('Redis pipeline failed');
    return results.map(([err, res]) => {
      if (err) throw err;
      return res;
    });
  }

  if (REST_URL && REST_TOKEN) {
    const res = await fetch(`${REST_URL}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${REST_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(cmds)
    });
    if (!res.ok) throw new Error(`Redis HTTP ${res.status}`);
    const out = (await res.json()) as { result?: unknown; error?: string }[];
    return out.map(o => {
      if (o.error) throw new Error(o.error);
      return o.result;
    });
  }

  throw new Error('Redis not configured');
}

export function hashToObject(flat: unknown): Record<string, string> {
  if (flat && typeof flat === 'object' && !Array.isArray(flat)) {
    return flat as Record<string, string>;
  }
  const arr = Array.isArray(flat) ? (flat as string[]) : [];
  const obj: Record<string, string> = {};
  for (let i = 0; i < arr.length; i += 2) obj[arr[i]] = arr[i + 1];
  return obj;
}

export const ID_RE = /^[0-9a-f-]{36}$/i;
export const certIdFor = (doctorId: string) => `MTM-${doctorId.replace(/-/g, '').slice(0, 10).toUpperCase()}`;
