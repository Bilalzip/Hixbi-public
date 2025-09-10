
let _cachedToken: { accessToken: string; expiresAt: number } | null = null;

function requireEnv(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}

async function fetchToken() {
  const PAYPAL_CLIENT_ID = requireEnv('PAYPAL_CLIENT_ID');
  const PAYPAL_CLIENT_SECRET = requireEnv('PAYPAL_CLIENT_SECRET');
  const PAYPAL_BASE = requireEnv('PAYPAL_BASE');

  const resp = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${PAYPAL_CLIENT_ID}:${PAYPAL_CLIENT_SECRET}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: 'grant_type=client_credentials',
    cache: 'no-store',
  });

  if (!resp.ok) {
    const body = await resp.text();
    throw new Error(`PayPal token error ${resp.status}: ${body}`);
  }
  const json = (await resp.json()) as { access_token: string; token_type: string; expires_in: number };
  if (!json?.access_token) throw new Error('PayPal token error: missing access_token in response');

  // cache ~90% of lifetime to be safe
  const ttlMs = Math.max(30, Math.floor(json.expires_in * 0.9)) * 1000;
  _cachedToken = { accessToken: json.access_token, expiresAt: Date.now() + ttlMs };
  return _cachedToken;
}

export async function paypalToken() {
  if (_cachedToken && Date.now() < _cachedToken.expiresAt) return { access_token: _cachedToken.accessToken };
  const t = await fetchToken();
  return { access_token: t.accessToken };
}

async function withRetries<T>(fn: () => Promise<T>, tries = 3, baseDelayMs = 150): Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let lastErr: any;
  for (let i = 0; i < tries; i++) {
    try { return await fn(); } catch (e) {
      lastErr = e;
      await new Promise(r => setTimeout(r, baseDelayMs * Math.pow(2, i)));
    }
  }
  throw lastErr;
}

export async function paypalFetch(path: string, init?: RequestInit) {
  const base = requireEnv('PAYPAL_BASE');
  const { access_token } = await paypalToken();

  return withRetries(async () => {
    const resp = await fetch(`${base}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${access_token}`,
        ...(init?.headers || {}),
      },
      cache: 'no-store',
    });

    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      throw new Error(`PayPal API ${resp.status}: ${text}`);
    }

    if (resp.status === 204) return { ok: true, status: 204 };

    const ct = resp.headers.get('content-type') || '';
    const text = await resp.text();
    if (!text) return { ok: true, status: resp.status };
    if (ct.includes('application/json')) {
      try { return JSON.parse(text); } catch { /* fallthrough */ }
    }
    return { ok: true, status: resp.status, body: text };
  });
}
