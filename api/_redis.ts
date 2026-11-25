// Minimal Upstash Redis REST client. Works with a Vercel Marketplace Upstash/KV store.
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

export type Cmd = (string | number)[];

export async function pipeline(cmds: Cmd[]): Promise<unknown[]> {
  if (!URL_ || !TOKEN) throw new Error('Redis not configured');
  const res = await fetch(`${URL_}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds)
  });
  if (!res.ok) throw new Error(`Redis HTTP ${res.status}`);
  const out = (await res.json()) as { result?: unknown; error?: string }[];
  return out.map(o => {
    if (o.error) throw new Error(o.error);
    return o.result;
  });
}

export function hashToObject(flat: unknown): Record<string, string> {
  const arr = Array.isArray(flat) ? (flat as string[]) : [];
  const obj: Record<string, string> = {};
  for (let i = 0; i < arr.length; i += 2) obj[arr[i]] = arr[i + 1];
  return obj;
}

export const ID_RE = /^[0-9a-f-]{36}$/i;
export const certIdFor = (doctorId: string) => `MTM-${doctorId.replace(/-/g, '').slice(0, 10).toUpperCase()}`;